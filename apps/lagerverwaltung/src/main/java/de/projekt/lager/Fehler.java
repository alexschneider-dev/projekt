package de.projekt.lager;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;


@RestControllerAdvice
class Fehler {
    static final String VERSAND = "Versand fehlgeschlagen. Die Buchung bleibt für den nächsten Versuch offen.";
    static final String CACHE = "Der Zwischenspeicher ist nicht verfügbar.";
    static final String BESTELLUNG = "Ungültige Bestellung im Kafka-Ereignis.";
    static final String FREIGABE = "Die Versandfreigabe bleibt für den nächsten Versuch offen.";
    static final String EREIGNIS = "Ungültige Buchungs-ID im Kafka-Ereignis.";

    record Meldung(String code, String message) {}

    static class Fehlbestand extends RuntimeException {}
    static class Unbekannt extends RuntimeException {}

    @ExceptionHandler(Fehlbestand.class)
    ResponseEntity<Meldung> fehlbestand() {
        return ResponseEntity.status(HttpStatus.CONFLICT)
            .body(new Meldung("FEHLBESTAND", "Der Bestand reicht für diese Entnahme nicht aus."));
    }

    @ExceptionHandler(Unbekannt.class)
    ResponseEntity<Meldung> unbekannt() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(new Meldung("UNBEKANNT", "Artikel oder Buchung nicht gefunden."));
    }

    @ExceptionHandler({
        MethodArgumentNotValidException.class,
        MethodArgumentTypeMismatchException.class,
        HttpMessageNotReadableException.class
    })
    ResponseEntity<Meldung> ungueltig() {
        return ResponseEntity.badRequest()
            .body(new Meldung("UNGUELTIG", "Bitte Artikelnummer, Menge oder Buchungs-ID prüfen."));
    }
}
