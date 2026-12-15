CREATE TABLE bestellabwicklung (
    bestellung_id uuid PRIMARY KEY,
    buchung_id uuid UNIQUE REFERENCES buchung(id),
    erstellt_am timestamptz NOT NULL DEFAULT now(),
    gesendet_am timestamptz
);

CREATE INDEX freigabe_offen ON bestellabwicklung (erstellt_am)
    WHERE buchung_id IS NOT NULL AND gesendet_am IS NULL;
