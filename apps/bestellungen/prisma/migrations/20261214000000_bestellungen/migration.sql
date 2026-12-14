CREATE TABLE "Bestellung" (
    "id" UUID NOT NULL,
    "artikel" TEXT NOT NULL,
    "menge" INTEGER NOT NULL,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gesendetAm" TIMESTAMP(3),
    "verarbeitetAm" TIMESTAMP(3),

    CONSTRAINT "Bestellung_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Bestellung_gesendetAm_erstelltAm_idx" ON "Bestellung"("gesendetAm", "erstelltAm");

