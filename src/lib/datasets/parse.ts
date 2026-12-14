import Papa from "papaparse";
import ExcelJS from "exceljs";
import type { StoredVersion } from "./types";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_ROWS = 500_000;

function clean(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (o.richText) return o.richText.map((r) => r.text).join("") || null;
    if (o.text !== undefined) return clean(o.text);
    if (o.result !== undefined) return clean(o.result);
    return null;
  }
  const s = String(v).trim();
  return s === "" ? null : s;
}

function dedupeHeaders(headers: string[]) {
  const seen = new Map<string, number>();
  return headers.map((h, i) => {
    const base = h.trim() || `column_${i + 1}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}_${n + 1}` : base;
  });
}

/** Reads a CSV/TSV or Excel file into columns + string rows. */
export async function parseTable(fileName: string, buf: Buffer): Promise<StoredVersion> {
  const name = fileName.toLowerCase();
  let table: unknown[][];
  if (name.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("The workbook has no sheets.");
    table = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = row.values as unknown[];
      table.push(vals.slice(1)); // ExcelJS rows are 1-indexed
    });
  } else if (/\.(csv|tsv|txt)$/.test(name)) {
    const res = Papa.parse<string[]>(buf.toString("utf8").replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
    if (res.errors.length && !res.data.length) throw new Error(res.errors[0].message);
    table = res.data;
  } else {
    throw new Error("Upload a CSV, TSV or Excel (.xlsx) file.");
  }
  if (table.length < 2) throw new Error("The file needs a header row and at least one data row.");
  if (table.length - 1 > MAX_ROWS) throw new Error(`Files are limited to ${MAX_ROWS.toLocaleString()} rows.`);

  const columns = dedupeHeaders(table[0].map((h) => clean(h) ?? ""));
  const rows = table.slice(1).map((r) => columns.map((_, i) => clean(r[i])));
  return { columns, rows };
}
