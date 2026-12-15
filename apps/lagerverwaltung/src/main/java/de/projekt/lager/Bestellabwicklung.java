package de.projekt.lager;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


@Service
class Bestellabwicklung {
    private final JdbcTemplate db;
    private final Buchungen buchungen;

    Bestellabwicklung(JdbcTemplate db, Buchungen buchungen) {
        this.db = db;
        this.buchungen = buchungen;
    }

    @Transactional
    public void entnehmen(UUID id, String artikel, int menge) {
        // Auch bei Fehlbestand ist die Entscheidung für diese Bestellung endgültig.
        int neu = db.update("INSERT INTO bestellabwicklung (bestellung_id) VALUES (?) ON CONFLICT DO NOTHING", id);
        if (neu == 0 || buchungen.aendern(artikel, -menge) == 0) return;

        Buchung buchung = buchungen.saveAndFlush(new Buchung(artikel, -menge));
        db.update("UPDATE bestellabwicklung SET buchung_id = ? WHERE bestellung_id = ?", buchung.getId(), id);
    }

    List<UUID> offeneFreigaben() {
        return db.queryForList("""
            SELECT bestellung_id FROM bestellabwicklung
            WHERE buchung_id IS NOT NULL AND gesendet_am IS NULL
            ORDER BY erstellt_am LIMIT 50
            """, UUID.class);
    }

    void gesendet(UUID id) {
        db.update("UPDATE bestellabwicklung SET gesendet_am = now() WHERE bestellung_id = ?", id);
    }
}
