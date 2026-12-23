#!/usr/bin/env node
// taban: Checks every IBAN column in a CSV file for wrong length, bad characters and failed mod-97 check digits.
// Usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]
// Exit status: 0 nothing found, 1 findings, 2 a file could not be read.
// Needs Node.js 22.18 or newer (runs TypeScript directly). MIT License. See LICENSE.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

export type Finding = { line: number; message: string };

const LENGTH: Record<string, number> = { AT: 20, BE: 16, CH: 21, DE: 22, ES: 24, FR: 27, GB: 22, IE: 22, IT: 27, NL: 18, PL: 28, PT: 25, SE: 24 };

function mod97(iban: string): number {
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const ch of moved) {
    const digits = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest;
}

export function check(text: string, base = "."): Finding[] {
  const rows = text.split(/\r?\n/);
  const header = (rows[0] ?? "").split(",");
  const cols = header.map((h, i) => [h, i] as const).filter(([h]) => /iban/i.test(h));
  const out: Finding[] = [];
  rows.slice(1).forEach((r, i) => {
    if (!r.trim()) return;
    const cells = r.split(",");
    for (const [h, c] of cols) {
      const raw = (cells[c] ?? "").trim();
      const iban = raw.replace(/\s+/g, "").toUpperCase();
      const line = i + 2;
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) out.push({ line, message: `${h} '${raw}' has invalid characters` });
      else if (LENGTH[iban.slice(0, 2)] && LENGTH[iban.slice(0, 2)] !== iban.length) {
        out.push({ line, message: `${iban.slice(0, 2)} IBAN must be ${LENGTH[iban.slice(0, 2)]} characters, got ${iban.length}` });
      } else if (mod97(iban) !== 1) out.push({ line, message: `${raw} fails the mod-97 check` });
    }
  });
  return out;
}

export function main(argv: string[]): number {
  const files: string[] = [];
  let json = false;
  let quiet = false;
  let max = 0;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") json = true;
    else if (a === "--quiet") quiet = true;
    else if (a === "--max") max = Number(argv[++i] ?? "0");
    else files.push(a);
  }
  if (files.length === 0 || Number.isNaN(max)) {
    console.error("usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]");
    return 2;
  }
  let total = 0;
  for (const f of files) {
    let text: string;
    try {
      text = readFileSync(f === "-" ? 0 : f, "utf8");
    } catch (e) {
      console.error(`taban: ${f}: ${(e as Error).message}`);
      return 2;
    }
    const found = check(text, f === "-" ? "." : dirname(f));
    found.sort((x, y) => x.line - y.line || (x.message < y.message ? -1 : x.message > y.message ? 1 : 0));
    for (const x of found) {
      total++;
      if (!quiet) console.log(json ? JSON.stringify({ file: f, line: x.line, message: x.message }) : `${f}:${x.line}: ${x.message}`);
      if (max && total >= max) return 1;
    }
  }
  return total ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
