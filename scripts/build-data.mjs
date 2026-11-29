import { mkdir, readFile, writeFile } from "node:fs/promises";

import { CRAWLER_DIRECTORY, CRAWLER_DIRECTORY_VERSION, toCsv } from "../dist/index.js";

const HOME = "https://visdenda.com/crawlers";
const origin = new URL(HOME).origin;
const generatedAt = CRAWLER_DIRECTORY.reduce(
  (latest, entry) => (entry.reviewedAt > latest ? entry.reviewedAt : latest),
  "",
);

const dataUrl = new URL("../data/crawlers.json", import.meta.url);
const packageUrl = new URL("../package.json", import.meta.url);

const readJson = async (url) => {
  try {
    return JSON.parse(await readFile(url, "utf8"));
  } catch {
    return null;
  }
};

/**
 * 数据变了就自动 bump patch：这是「只改数据也能发版」的唯一开关。
 * 镜像仓的 publish.yml 只认 tag，而 monorepo 的 mirror workflow 只在
 * package.json 版本变化时打 tag——如果改完 seed 不 bump，数据只会同步、不会发版。
 *
 * 只在**条目内容**变化时 bump：镜像校验会在 staged 副本里重跑本脚本，此时
 * 旧 data 与新 seed 已一致，不能因为 generatedAt/格式化差异再 bump 一次。
 * 单位是 patch（0.x 里 minor 按 breaking 语义留给接口变化）。
 */
const bumpPatch = async () => {
  const previous = await readJson(dataUrl);
  if (!previous || !Array.isArray(previous.entries)) return;
  if (JSON.stringify(previous.entries) === JSON.stringify(CRAWLER_DIRECTORY)) return;

  const pkg = await readJson(packageUrl);
  const version = typeof pkg?.version === "string" ? pkg.version : "";
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) {
    console.warn(`[build-data] cannot bump non-semver version ${JSON.stringify(version)}`);
    return;
  }
  const next = `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
  await writeFile(packageUrl, `${JSON.stringify({ ...pkg, version: next }, null, 2)}\n`);
  console.log(`[build-data] entries changed: bumped ${version} -> ${next}`);
};

const payload = {
  version: CRAWLER_DIRECTORY_VERSION,
  generatedAt,
  count: CRAWLER_DIRECTORY.length,
  license: "CC-BY-4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  homepage: HOME,
  csv: `${origin}/crawlers.csv`,
  entries: CRAWLER_DIRECTORY,
};

await bumpPatch();
await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(dataUrl, `${JSON.stringify(payload, null, 2)}\n`);
await writeFile(new URL("../data/crawlers.csv", import.meta.url), toCsv());

console.log(`wrote ${CRAWLER_DIRECTORY.length} entries (version ${CRAWLER_DIRECTORY_VERSION})`);
