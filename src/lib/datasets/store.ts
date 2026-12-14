import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { analyze } from "./analyze";
import { heuristicRoles, profileTable } from "./profile";
import type { Analysis, ColumnProfile, DatasetMeta, Roles, StoredVersion } from "./types";

// Uploaded institutional data stays on this server. It is git-ignored and never sent to Claude;
// only column summaries and aggregate statistics are.
const ROOT = path.join(process.cwd(), "data", "datasets");
const dir = (id: string) => {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("bad dataset id");
  return path.join(ROOT, id);
};

async function writeAtomic(file: string, data: string) {
  await fs.writeFile(`${file}.tmp`, data);
  await fs.rename(`${file}.tmp`, file);
}

export async function listDatasets(): Promise<DatasetMeta[]> {
  try {
    const ids = await fs.readdir(ROOT);
    const metas = await Promise.all(ids.map((id) => getMeta(id).catch(() => null)));
    return metas.filter((m): m is DatasetMeta => !!m).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function getMeta(id: string): Promise<DatasetMeta | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(dir(id), "meta.json"), "utf8"));
  } catch {
    return null;
  }
}

export async function saveMeta(meta: DatasetMeta) {
  meta.updatedAt = new Date().toISOString();
  await writeAtomic(path.join(dir(meta.id), "meta.json"), JSON.stringify(meta, null, 2));
}

const cache = new Map<string, StoredVersion>();
export async function getVersion(id: string, n: number): Promise<StoredVersion> {
  const key = `${id}:${n}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data = JSON.parse(await fs.readFile(path.join(dir(id), `v${n}.json`), "utf8")) as StoredVersion;
  if (cache.size > 8) cache.delete(cache.keys().next().value!);
  cache.set(key, data);
  return data;
}

export async function createDataset(
  info: { name: string; description?: string; organization?: string; stateCode?: string | null },
  fileName: string,
  table: StoredVersion,
): Promise<DatasetMeta> {
  const id = randomUUID();
  await fs.mkdir(dir(id), { recursive: true });
  await writeAtomic(path.join(dir(id), "v1.json"), JSON.stringify(table));
  const now = new Date().toISOString();
  const meta: DatasetMeta = {
    id,
    ...info,
    createdAt: now,
    updatedAt: now,
    versions: [{ n: 1, uploadedAt: now, fileName, rowCount: table.rows.length }],
    roles: heuristicRoles(profileTable(table)),
    rolesNote: "Suggested from column names. Review before relying on results.",
  };
  await saveMeta(meta);
  return meta;
}

export async function addVersion(meta: DatasetMeta, fileName: string, table: StoredVersion, note?: string) {
  const n = Math.max(...meta.versions.map((v) => v.n)) + 1;
  await writeAtomic(path.join(dir(meta.id), `v${n}.json`), JSON.stringify(table));
  meta.versions.push({ n, uploadedAt: new Date().toISOString(), fileName, rowCount: table.rows.length, note });
  await saveMeta(meta);
  return meta;
}

export async function deleteDataset(id: string) {
  await fs.rm(dir(id), { recursive: true, force: true });
}

/** Profile + analysis of the latest version (compared with the one before it). */
export async function loadWorkspace(
  id: string,
  roles?: Roles,
): Promise<{ meta: DatasetMeta; profile: ColumnProfile[]; analysis: Analysis } | null> {
  const meta = await getMeta(id);
  if (!meta) return null;
  const sorted = [...meta.versions].sort((a, b) => a.n - b.n);
  const latest = sorted[sorted.length - 1];
  const prev = sorted[sorted.length - 2];
  const cur = await getVersion(id, latest.n);
  const analysis = analyze(
    cur,
    roles ?? meta.roles,
    latest.n,
    prev ? { data: await getVersion(id, prev.n), n: prev.n } : undefined,
  );
  return { meta, profile: profileTable(cur), analysis };
}
