import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scalePcs } from "../core/scales.mjs";

const rows = JSON.parse(readFileSync(new URL("../progressions.json", import.meta.url)));

test("Library IDs, filter metadata and length survive both modes", () => {
  assert.deepEqual(rows.map(r => r.id), Array.from({length:120}, (_,i) => i+4));
  assert.equal(new Set(rows.map(r => r.group)).size, 26);
  for (const row of rows) {
    assert.ok(row.mood && row.name && row.group);
    assert.equal(row.major.steps.length, row.minor.steps.length);
    assert.ok(row.major.steps.length >= 1 && row.major.steps.length <= 8);
    for (const {steps,complexity} of [row.major,row.minor]) {
      const size = Math.max(...steps.map(c => new Set(c.intervals.map(n => n%12)).size));
      assert.equal(complexity, size <= 3 ? "Up to 3 tones" : size === 4 ? "4 tones" : "5+ tones");
    }
  }
});

test("Borrowed notes and extensions in 120 progressions across 24 keys", () => {
  for (const mode of ["major","minor"]) for (let t=0;t<12;t++) {
    const key = scalePcs(t,mode === "minor" ? "natural-minor" : "major");
    for (const row of rows) for (const c of row[mode].steps) {
      assert.ok(c.root >= 0 && c.root < 12 && !c.sym.includes("?"));
      assert.equal(c.intervals[0],0);
      assert.ok(c.intervals.every((n,i) => Number.isInteger(n) && (!i || n > c.intervals[i-1])));
      assert.equal(c.outside,c.intervals.some(n => !key.includes((t+c.root+n)%12)),row.name);
    }
  }
});
