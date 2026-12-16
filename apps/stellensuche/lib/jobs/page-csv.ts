import type { JobsPageResult } from "@/lib/types/jobs";


export function createPageCsv(items: JobsPageResult["items"]) {
  const rows = items.map(({ url }) => '"' + url.replaceAll('"', '""') + '"');
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}
