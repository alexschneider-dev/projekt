package de.projekt.lager;

import io.micrometer.core.instrument.MeterRegistry;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import org.apache.kafka.clients.admin.NewTopic;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;


@Component
class Ereignisse {
    private static final Logger log = LoggerFactory.getLogger(Ereignisse.class);
    private static final String TOPIC = "lager.buchungen.v1";
    private final Buchungen buchungen;
    private final KafkaTemplate<String, String> kafka;
    private final MeterRegistry messwerte;

    Ereignisse(Buchungen buchungen, KafkaTemplate<String, String> kafka, MeterRegistry messwerte) {
        this.buchungen = buchungen;
        this.kafka = kafka;
        this.messwerte = messwerte;
    }

    @Bean
    NewTopic thema() {
        return TopicBuilder.name(TOPIC).partitions(1).replicas(1).build();
    }

    @Scheduled(fixedDelay = 1000)
    void senden() throws InterruptedException {
        for (Buchung buchung : buchungen.findTop50ByGesendetAmIsNullOrderByErstelltAm()) {
            try {
                kafka.send(TOPIC, buchung.getArtikel(), buchung.getId().toString()).get();
                buchungen.gesendet(buchung.getId());
            } catch (ExecutionException | RuntimeException e) {
                log.warn(Fehler.VERSAND, e);
                return;
            }
        }
    }

    @KafkaListener(topics = TOPIC)
    void verarbeiten(String nachricht) {
        UUID id;
        try {
            id = UUID.fromString(nachricht);
        } catch (IllegalArgumentException e) {
            log.warn(Fehler.EREIGNIS);
            return;
        }

        if (buchungen.verarbeitet(id) == 1) {
            messwerte.counter("lager.buchungen.verarbeitet").increment();
        }
    }
}
