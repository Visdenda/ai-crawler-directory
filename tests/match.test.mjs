import assert from "node:assert/strict";
import test from "node:test";

import { CRAWLER_DIRECTORY, matchCrawlerEntry, matchCrawlerToken } from "../dist/index.js";

const entry = (agent, overrides = {}) => ({
  slug: agent.toLowerCase(),
  provider: "Test vendor",
  agent,
  kind: "http-ua",
  category: "unknown",
  description: "Test crawler.",
  userAgents: [agent],
  robotsToken: agent,
  rdnsSuffixes: [],
  ipRangeUrls: [],
  staticIpRanges: [],
  sources: [{ label: "Test vendor", href: "https://example.com/" }],
  reviewedAt: "2026-12-14",
  ...overrides,
});

test("matches a GPTBot user agent to its directory entry", () => {
  const userAgent =
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)";
  const matched = matchCrawlerEntry(userAgent);
  assert.equal(matched?.agent, "GPTBot");
  assert.equal(matched?.provider, "OpenAI");
  assert.equal(matchCrawlerToken(userAgent), "GPTBot");
});

test("the longest matched user-agent string wins", () => {
  assert.equal(matchCrawlerToken("Kimi-User/1.0"), "Kimi-User");
  assert.equal(matchCrawlerToken("KimiBot/1.0"), "KimiBot");
  // Both tokens appear: Kimi-User (9 chars) must beat KimiBot (7 chars).
  assert.equal(matchCrawlerToken("KimiBot/1.0 Kimi-User/1.0"), "Kimi-User");
  // Grok is a documented prefix of longer agents in the directory.
  assert.equal(matchCrawlerToken("Grok-DeepSearch/1.0"), "Grok-DeepSearch");
  assert.equal(matchCrawlerToken("xAI-Grok/1.0"), "xAI-Grok");
});

test("matching is case-insensitive and trims the user agent", () => {
  assert.equal(matchCrawlerToken("   mozilla/5.0 (compatible; gptbot/1.2)   "), "GPTBot");
  assert.equal(matchCrawlerToken("KIMIBOT/1.0"), "KimiBot");
});

test("empty and whitespace-only user agents match nothing", () => {
  assert.equal(matchCrawlerEntry(""), null);
  assert.equal(matchCrawlerEntry(" \t\n "), null);
  assert.equal(matchCrawlerToken("   "), null);
});

test("robots-token entries never match a user agent", () => {
  const robotsOnly = CRAWLER_DIRECTORY.find((candidate) => candidate.agent === "cohere-ai");
  assert.equal(robotsOnly?.kind, "robots-token");
  assert.equal(matchCrawlerEntry("cohere-ai/1.0"), null);
  assert.equal(matchCrawlerToken("cohere-ai/1.0"), null);
});

test("equal-length matches break ties on the canonical agent token", () => {
  const entries = [
    entry("ZetaBot", { userAgents: ["SharedBot"] }),
    entry("AlphaBot", { userAgents: ["SharedBot"] }),
  ];
  assert.equal(matchCrawlerToken("SharedBot/1.0", entries), "AlphaBot");
  assert.equal(matchCrawlerEntry("SharedBot/1.0", entries)?.agent, "AlphaBot");
  // Repeated calls stay stable.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    assert.equal(matchCrawlerToken("SharedBot/1.0", entries), "AlphaBot");
  }
});

test("matching does not mutate the directory", () => {
  const snapshot = structuredClone(CRAWLER_DIRECTORY);
  matchCrawlerEntry("Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)");
  assert.deepEqual(CRAWLER_DIRECTORY, snapshot);
});
