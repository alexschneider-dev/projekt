export function normalizeJobUrl(value: string): string | null;

export function parseSearchPage(html: string, expectedPage: number): {
  urls: string[];
  sections: Map<string, string | null>;
  counts: { main: number; regional: number; semantic: number } | null;
  targetCount: number | null;
  totalPages: number;
  total: number;
};
