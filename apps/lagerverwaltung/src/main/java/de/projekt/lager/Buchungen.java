package de.projekt.lager;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;


interface Buchungen extends JpaRepository<Buchung, UUID> {
    @Modifying
    @Query(value = "INSERT INTO bestand VALUES (:artikel, 0) ON CONFLICT DO NOTHING", nativeQuery = true)
    void anlegen(String artikel);

    @Modifying
    @Query(value = """
        UPDATE bestand SET menge = menge + :delta
        WHERE artikel = :artikel AND menge + :delta >= 0
        """, nativeQuery = true)
    int aendern(String artikel, int delta);

    @Query(value = "SELECT menge FROM bestand WHERE artikel = :artikel", nativeQuery = true)
    Optional<Long> bestand(String artikel);

    interface Bestand {
        String getArtikel();
        long getMenge();
    }

    @Query(value = "SELECT artikel, menge FROM bestand ORDER BY artikel", nativeQuery = true)
    List<Bestand> alleBestaende();

    List<Buchung> findAllByOrderByErstelltAmDesc();

    List<Buchung> findTop50ByGesendetAmIsNullOrderByErstelltAm();

    @Transactional
    @Modifying
    @Query("UPDATE Buchung SET gesendetAm = instant WHERE id = :id")
    void gesendet(UUID id);

    @Transactional
    @Modifying
    @Query("UPDATE Buchung SET verarbeitetAm = instant WHERE id = :id AND verarbeitetAm IS NULL")
    int verarbeitet(UUID id);
}
