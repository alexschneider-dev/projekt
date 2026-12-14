package de.projekt.lager;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


@Service
class Lager {
    private static final Logger log = LoggerFactory.getLogger(Lager.class);
    private final Buchungen buchungen;
    private final StringRedisTemplate cache;
    private final ObjectMapper json;

    Lager(Buchungen buchungen, StringRedisTemplate cache, ObjectMapper json) {
        this.buchungen = buchungen;
        this.cache = cache;
        this.json = json;
    }

    @Transactional
    public Buchung buchen(String artikel, int delta) {
        if (delta > 0) buchungen.anlegen(artikel);
        if (buchungen.aendern(artikel, delta) == 0) throw new Fehler.Fehlbestand();

        return buchungen.save(new Buchung(artikel, delta));
    }

    List<Buchungen.Bestand> bestaende() {
        return buchungen.alleBestaende();
    }

    List<Buchung> historie() {
        return buchungen.findAllByOrderByErstelltAmDesc();
    }

    long bestand(String artikel) {
        return buchungen.bestand(artikel).orElseThrow(Fehler.Unbekannt::new);
    }

    Buchung lesen(UUID id) {
        String key = "buchung:" + id;
        try {
            String wert = cache.opsForValue().get(key);
            if (wert != null) return json.readValue(wert, Buchung.class);
        } catch (DataAccessException | JsonProcessingException e) {
            log.warn(Fehler.CACHE);
        }

        Buchung buchung = buchungen.findById(id).orElseThrow(Fehler.Unbekannt::new);
        if (buchung.getVerarbeitetAm() != null) {
            try {
                cache.opsForValue().set(key, json.writeValueAsString(buchung), Duration.ofMinutes(1));
            } catch (DataAccessException | JsonProcessingException e) {
                log.warn(Fehler.CACHE);
            }
        }

        return buchung;
    }
}
