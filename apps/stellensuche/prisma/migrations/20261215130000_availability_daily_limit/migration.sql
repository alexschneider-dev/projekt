ALTER TABLE "JobAvailability" ADD COLUMN "nextAllowedAt" TIMESTAMP(3);

-- Für frühere Aufträge ist nur der letzte Fortschrittszeitpunkt bekannt.
UPDATE "JobAvailability"
SET "nextAllowedAt" = CASE WHEN "total" = 0 THEN "updatedAt" ELSE
    (date_trunc('day', "updatedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Berlin')
        + INTERVAL '1 day') AT TIME ZONE 'Europe/Berlin' AT TIME ZONE 'UTC'
END;

ALTER TABLE "JobAvailability" ALTER COLUMN "nextAllowedAt" SET NOT NULL;
