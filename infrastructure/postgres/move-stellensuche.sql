-- Einmaliger Bestandsumzug nach provision-app.sql; Anwendung und Import vorher stoppen.
-- Tabellen, Sequenzen, Typen und Prisma-Historie bleiben erhalten.
\set ON_ERROR_STOP on
\ir errors/messages.sql
BEGIN;
SELECT pg_advisory_xact_lock(752390184);
SELECT (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_admin
\gset
\if :is_admin
\else
  \set error_message :error_admin
  \ir errors/abort.sql
\endif

-- Nur bekannte Anwendungstabellen berücksichtigen, auch bei älteren Beständen.
SELECT ARRAY(
  SELECT tablename::text FROM pg_tables
  WHERE schemaname = 'public' AND tablename IN (
    'User', 'LoginAttempt', 'PendingRegistration', 'JobListing', 'JobImportState',
    'JobSearch', 'JobAvailability', 'JobGroup', 'JobCombinationResult', 'JobListingMatch', '_prisma_migrations'
  )
) AS app_tables
\gset
SELECT '_prisma_migrations' = ANY(:'app_tables'::text[]) AS has_legacy
\gset
\if :has_legacy
  WITH applied AS (
    SELECT migration_name FROM public._prisma_migrations
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
  )
  SELECT to_regnamespace('stellensuche') IS NOT NULL
    AND :'app_tables'::text[] @> ARRAY['User', 'LoginAttempt', 'PendingRegistration', 'JobListing', 'JobImportState']
    AND ('JobSearch' = ANY(:'app_tables'::text[])) =
      NOT EXISTS (SELECT FROM applied WHERE migration_name = '20261215170000_remove_single_searches')
    AND ('JobAvailability' = ANY(:'app_tables'::text[])) =
      EXISTS (SELECT FROM applied WHERE migration_name = '20261215120000_job_availability')
    AND ('JobGroup' = ANY(:'app_tables'::text[])) =
      EXISTS (SELECT FROM applied WHERE migration_name = '20261215150000_search_groups')
    AND ('JobCombinationResult' = ANY(:'app_tables'::text[])) =
      EXISTS (SELECT FROM applied WHERE migration_name = '20261215160000_combined_search_results')
    AND ('JobListingMatch' = ANY(:'app_tables'::text[])) =
      EXISTS (SELECT FROM applied WHERE migration_name = '20261216140000_listing_matches')
    AND NOT EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = to_regnamespace('stellensuche'))
    AND NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = to_regnamespace('stellensuche'))
    AND NOT EXISTS (SELECT 1 FROM public._prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL)
    AND EXISTS (SELECT FROM applied WHERE migration_name = '20261117110000_user_import_schedule')
    AS safe_legacy
  \gset
  \if :safe_legacy
  \else
    \set error_message :error_legacy
    \ir errors/abort.sql
  \endif

  ALTER TYPE public."InternalRole" SET SCHEMA stellensuche;
  ALTER TYPE public."JobStatus" SET SCHEMA stellensuche;
  ALTER TYPE stellensuche."InternalRole" OWNER TO stellensuche_app;
  ALTER TYPE stellensuche."JobStatus" OWNER TO stellensuche_app;
  REVOKE ALL ON TYPE stellensuche."InternalRole", stellensuche."JobStatus" FROM PUBLIC;

  -- Zugehörige Indizes, Constraints und eigene Sequenzen ziehen mit den Tabellen um.
  SELECT format('ALTER TABLE public.%I SET SCHEMA stellensuche', name)
  FROM unnest(:'app_tables'::text[]) AS names(name)
  \gexec
  SELECT format('ALTER TABLE stellensuche.%I OWNER TO stellensuche_app', name)
  FROM unnest(:'app_tables'::text[]) AS names(name)
  \gexec
  REVOKE ALL ON ALL TABLES IN SCHEMA stellensuche FROM PUBLIC;
  REVOKE ALL ON ALL SEQUENCES IN SCHEMA stellensuche FROM PUBLIC;
\else
  -- Leere Neuinstallation oder bereits abgeschlossener Umzug; kein Kopieren von Daten.
  SELECT cardinality(:'app_tables'::text[]) = 0 AS no_orphans
  \gset
  \if :no_orphans
  \else
    \set error_message :error_legacy
    \ir errors/abort.sql
  \endif
\endif
COMMIT;
