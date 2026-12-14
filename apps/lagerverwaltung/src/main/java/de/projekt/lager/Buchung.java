package de.projekt.lager;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;


@Entity
public class Buchung {
    @Id
    private UUID id;
    private String artikel;
    private int aenderung;
    private Instant erstelltAm;
    private Instant gesendetAm;
    private Instant verarbeitetAm;

    protected Buchung() {}

    Buchung(String artikel, int aenderung) {
        this.id = UUID.randomUUID();
        this.artikel = artikel;
        this.aenderung = aenderung;
        this.erstelltAm = Instant.now();
    }

    public UUID getId() { return id; }
    public String getArtikel() { return artikel; }
    public int getAenderung() { return aenderung; }
    public Instant getErstelltAm() { return erstelltAm; }
    public Instant getVerarbeitetAm() { return verarbeitetAm; }
}
