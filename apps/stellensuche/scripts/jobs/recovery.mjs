export const LOCK_ID = 74195621;

// Dieselbe Sperre wie beim Import bis zum Ende der Transaktion halten.
// Damit kann zwischen Prüfung und Abschluss kein neuer Lauf starten.
export async function recoverImports(transaction, userId) {
  const [lock] = await transaction.$queryRaw`
    SELECT pg_try_advisory_xact_lock(${LOCK_ID}::bigint) AS locked
  `;
  if (!lock.locked) return 0;

  const finishedAt = new Date();
  let count = 0;
  for (const stopped of [
    false,
    true,
  ]) {
    const result = await transaction.jobImportState.updateMany({
      where: {
        ...(userId === undefined ? {} : { userId }),
        running: true,
        stopRequested: stopped,
      },
      data: {
        running: false,
        stopRequested: false,
        stopped,
        finishedAt,
        // Nach einem Abbruch ist die Anzahl neuer Stellen nicht zuverlässig bekannt.
        succeeded: stopped ? null : false,
        inserted: 0,
      },
    });
    count += result.count;
  }

  return count;
}
