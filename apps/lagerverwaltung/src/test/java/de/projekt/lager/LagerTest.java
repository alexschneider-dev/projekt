package de.projekt.lager;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;


class LagerTest {
    @Test
    void fehlbestandErzeugtKeineBuchung() {
        Buchungen buchungen = mock(Buchungen.class);
        Lager lager = new Lager(buchungen, null, null);

        assertThrows(Fehler.Fehlbestand.class, () -> lager.buchen("TASSE", -2));
        verify(buchungen, never()).save(any());
    }
}
