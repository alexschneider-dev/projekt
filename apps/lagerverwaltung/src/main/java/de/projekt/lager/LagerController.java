package de.projekt.lager;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;


@RestController
@RequestMapping("/api/v1")
@SecurityRequirement(name = "Lagerzugang")
class LagerController {
    private final Lager lager;

    LagerController(Lager lager) {
        this.lager = lager;
    }

    enum Richtung { ZUGANG, ENTNAHME }

    record Eingabe(
        @NotNull @Pattern(regexp = "[A-Za-z0-9_-]{1,80}") String artikel,
        @NotNull Richtung richtung,
        @Min(1) @Max(1000000) int menge
    ) {}

    @PostMapping(value = "/buchungen", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    Buchung buchen(@Valid @RequestBody Eingabe eingabe) {
        int delta = eingabe.richtung() == Richtung.ZUGANG ? eingabe.menge() : -eingabe.menge();

        return lager.buchen(eingabe.artikel(), delta);
    }

    @GetMapping("/bestand")
    List<Buchungen.Bestand> bestaende() {
        return lager.bestaende();
    }

    @GetMapping("/buchungen")
    List<Buchung> historie() {
        return lager.historie();
    }

    @GetMapping("/buchungen/{id}")
    Buchung lesen(@PathVariable UUID id) {
        return lager.lesen(id);
    }

    @GetMapping("/bestand/{artikel}")
    long bestand(@PathVariable String artikel) {
        return lager.bestand(artikel);
    }
}
