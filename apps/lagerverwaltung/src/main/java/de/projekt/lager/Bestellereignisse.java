package de.projekt.lager;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import org.apache.kafka.clients.admin.NewTopic;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.util.backoff.FixedBackOff;


@Component
class Bestellereignisse {
    private static final Logger log = LoggerFactory.getLogger(Bestellereignisse.class);
    private static final String BESTELLUNG = "bestellungen.erstellt.v2";
    private static final String FREIGABE = "lager.freigegeben.v1";
    private final Bestellabwicklung abwicklung;
    private final KafkaTemplate<String, String> kafka;
    private final ObjectMapper json;

    Bestellereignisse(Bestellabwicklung abwicklung, KafkaTemplate<String, String> kafka, ObjectMapper json) {
        this.abwicklung = abwicklung;
        this.kafka = kafka;
        this.json = json;
    }

    @Bean
    NewTopic bestellungen() {
        return TopicBuilder.name(BESTELLUNG).partitions(1).replicas(1).build();
    }

    @Bean
    NewTopic freigaben() {
        return TopicBuilder.name(FREIGABE).partitions(1).replicas(1).build();
    }

    @Bean
    DefaultErrorHandler wiederholen() {
        return new DefaultErrorHandler(new FixedBackOff(2000, FixedBackOff.UNLIMITED_ATTEMPTS));
    }

    @KafkaListener(topics = BESTELLUNG, groupId = "lager-bestellungen-v2")
    void empfangen(String nachricht) {
        UUID id;
        String nummer;
        int anzahl;
        try {
            var daten = json.readTree(nachricht);
            var artikel = daten.path("artikel");
            var menge = daten.path("menge");
            if (!artikel.isTextual() || artikel.asText().isBlank() || artikel.asText().length() > 120
                    || !menge.isInt() || menge.intValue() < 1 || menge.intValue() > 1000) {
                log.warn(Fehler.BESTELLUNG);
                return;
            }

            id = UUID.fromString(daten.path("id").asText());
            nummer = artikel.asText();
            anzahl = menge.intValue();
        } catch (JsonProcessingException | IllegalArgumentException e) {
            log.warn(Fehler.BESTELLUNG);
            return;
        }

        abwicklung.entnehmen(id, nummer, anzahl);
    }

    @Scheduled(fixedDelay = 1000)
    void senden() throws InterruptedException {
        for (UUID id : abwicklung.offeneFreigaben()) {
            try {
                String daten = json.writeValueAsString(Map.of("bestellung_id", id));
                kafka.send(FREIGABE, id.toString(), daten).get();
                abwicklung.gesendet(id);
            } catch (JsonProcessingException | ExecutionException | RuntimeException e) {
                log.warn(Fehler.FREIGABE, e);
                return;
            }
        }
    }
}
