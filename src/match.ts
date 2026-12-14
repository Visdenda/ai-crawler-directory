import { CRAWLER_DIRECTORY } from "./directory.js";
import type { CrawlerDirectoryEntry } from "./types.js";

interface CrawlerMatch {
  entry: CrawlerDirectoryEntry;
  /** Length of the user-agent string that matched, used for longest-match precedence. */
  matchedLength: number;
}

const findCrawlerMatch = (
  userAgent: string,
  entries: ReadonlyArray<CrawlerDirectoryEntry>,
): CrawlerMatch | null => {
  const haystack = userAgent.trim().toLowerCase();
  if (haystack.length === 0) return null;

  let best: CrawlerMatch | null = null;
  for (const entry of entries) {
    if (entry.kind !== "http-ua") continue;
    for (const userAgentPattern of entry.userAgents) {
      const needle = userAgentPattern.toLowerCase();
      if (needle.length === 0 || !haystack.includes(needle)) continue;
      const winsOnLength = best === null || needle.length > best.matchedLength;
      const winsOnAgent =
        best !== null &&
        needle.length === best.matchedLength &&
        entry.agent.localeCompare(best.entry.agent) < 0;
      if (winsOnLength || winsOnAgent) best = { entry, matchedLength: needle.length };
    }
  }
  return best;
};

/**
 * Finds the directory entry whose documented user-agent string best matches a UA.
 * Only `http-ua` entries are candidates; the longest matched string wins, with ties
 * broken by the canonical agent token.
 */
export const matchCrawlerEntry = (
  userAgent: string,
  entries: ReadonlyArray<CrawlerDirectoryEntry> = CRAWLER_DIRECTORY,
): CrawlerDirectoryEntry | null => findCrawlerMatch(userAgent, entries)?.entry ?? null;

/** Canonical agent token for the best matching entry, or `null` when nothing matches. */
export const matchCrawlerToken = (
  userAgent: string,
  entries: ReadonlyArray<CrawlerDirectoryEntry> = CRAWLER_DIRECTORY,
): string | null => matchCrawlerEntry(userAgent, entries)?.agent ?? null;
