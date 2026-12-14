CREATE TABLE bestand (
    artikel varchar(80) PRIMARY KEY,
    menge bigint NOT NULL CHECK (menge >= 0)
);

CREATE TABLE buchung (
    id uuid PRIMARY KEY,
    artikel varchar(80) NOT NULL REFERENCES bestand(artikel),
    aenderung integer NOT NULL CHECK (aenderung <> 0),
    erstellt_am timestamptz NOT NULL,
    gesendet_am timestamptz,
    verarbeitet_am timestamptz
);

CREATE INDEX buchung_offen ON buchung (erstellt_am) WHERE gesendet_am IS NULL;
