import { JOB_ERRORS } from "./errors/index.mjs";


function decodeEntities(value) {
  return value.replace(/&(?:quot|amp|apos|lt|gt|#\d+|#x[\da-f]+);/gi, (entity) => {
    const named = {
      "&quot;": '"',
      "&amp;": "&",
      "&apos;": "'",
      "&lt;": "<",
      "&gt;": ">",
    };
    const normalized = entity.toLowerCase();
    if (named[normalized]) return named[normalized];

    const hex = normalized.startsWith("&#x");
    const code = parseInt(normalized.slice(hex ? 3 : 2, -1), hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

export function normalizeJobUrl(value) {
  const url = new URL(decodeEntities(value), "https://www.stepstone.de");
  if (url.origin !== "https://www.stepstone.de" || !/^\/stellenangebote--.+\.html$/.test(url.pathname)) {
    return null;
  }

  url.search = "";
  url.hash = "";
  return url.href;
}

export class SearchPageError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.details = details;
  }
}

function pagination(html, expectedPage, linkCount) {
  const decoded = decodeEntities(html).replaceAll('\\"', '"');
  const number = (key) => {
    const match = decoded.match(new RegExp(`"${key}"\\s*:\\s*(?:"(\\d+)"|(\\d+)(?![\\d.eE]))`));
    return match ? Number(match[1] ?? match[2]) : undefined;
  };
  const page = number("searchResultsDisplayedPageNumber");
  const total = number("searchResultsTotalJobCount");
  const perPage = number("ssaResultsPerPage");
  const validPage = Number.isSafeInteger(page) && page > 0;
  const validTotal = Number.isSafeInteger(total) && total >= 0;
  const validSize = Number.isSafeInteger(perPage) && perPage > 0;
  if (validPage && page !== expectedPage) throw new SearchPageError(JOB_ERRORS.pagination);
  if (validPage && validTotal && validSize) {
    return { total, totalPages: Math.ceil(total / perPage) };
  }

  // Ohne vollständige Metadaten nur belegte Seitenzahlen verwenden.
  const count = html.match(/<[^<>]+\sdata-at=["']search-jobs-count["'][^>]*>\s*(\d{1,3}(?:\.\d{3})+|\d+)\s*</i);
  const status = html.match(/<[^<>]+\srole=["']status["'][^>]*>\s*(?:Page|Seite)\s+(\d+)\s+(?:of|von)\s+(\d+)\s*</i);
  const hits = count ? Number(count[1].replaceAll(".", "")) : total;
  const current = status ? Number(status[1]) : page;
  const pages = status ? Number(status[2]) : undefined;
  const knownHits = Number.isSafeInteger(hits) && hits >= 0;
  if ((validTotal && total !== hits) || (current !== undefined && current !== expectedPage)) {
    throw new SearchPageError(JOB_ERRORS.pagination);
  }

  if (knownHits && Number.isSafeInteger(pages) && pages >= expectedPage && pages <= Math.max(1, hits)) {
    return { total: hits, totalPages: pages };
  }
  if (!status && knownHits && expectedPage === 1 && hits === linkCount) {
    return { total: hits, totalPages: hits === 0 ? 0 : 1 };
  }

  throw new SearchPageError(JOB_ERRORS.metadata, {
    validPage,
    validTotal,
    validSize,
    visibleCount: Boolean(count),
    visiblePagination: Boolean(status),
    linkCount,
    htmlLength: html.length,
  });
}

export function parseSearchPage(html, expectedPage) {
  const urls = new Set();
  for (const match of html.matchAll(/<a\b[^>]*>/gi)) {
    const attributes = Object.fromEntries(
      [...match[0].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
        .map((attribute) => [
          attribute[1],
          attribute[2] ?? attribute[3],
        ])
    );
    if (attributes["data-at"] !== "job-item-title" || !attributes.href) continue;

    const url = normalizeJobUrl(attributes.href);
    if (url) urls.add(url);
  }

  const { total, totalPages } = pagination(html, expectedPage, urls.size);
  if (total > 0 && urls.size === 0) throw new SearchPageError(JOB_ERRORS.links);
  if (total === 0 && urls.size > 0) throw new SearchPageError(JOB_ERRORS.metadata);

  return {
    urls: [...urls],
    totalPages,
    total,
  };
}
