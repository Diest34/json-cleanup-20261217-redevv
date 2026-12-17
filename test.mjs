// Tests for the judged entry text: build it with main.ts, then run the
// resulting program (entry.txt is plain JavaScript) against known cases.
// Run: node test.mjs
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = mkdtempSync(join(tmpdir(), "json-cleanup-"));
execFileSync("node", [join(here, "main.ts")], {
  env: { ...process.env, MAKEFUN_OUTPUT_DIR: out },
  stdio: "pipe",
});
const entryPath = join(out, "entry.txt");
const entryText = readFileSync(entryPath, "utf8");

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) {
    passed++;
    console.log(`ok - ${name}`);
  } else {
    failed++;
    console.log(`FAIL - ${name}`);
  }
}
function run(input) {
  const result = spawnSync("node", [entryPath], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(result.stderr || String(result.error));
  return result.stdout;
}
const eq = (name, input, expected) =>
  check(name, run(input) === JSON.stringify(expected));

check("entry text is 1..1000 characters", entryText.length >= 1 && entryText.length <= 1000);
check("entry text is not only whitespace", entryText.trim().length > 0);
eq("empty array stays empty", [], []);
eq("single record", [{ id: 7, name: "a" }], [{ id: 7, name: "a" }]);
eq("already sorted, no duplicates",
  [{ id: 1 }, { id: 2 }, { id: 3 }],
  [{ id: 1 }, { id: 2 }, { id: 3 }]);
eq("sorts ascending",
  [{ id: 3 }, { id: 1 }, { id: 2 }],
  [{ id: 1 }, { id: 2 }, { id: 3 }]);
eq("first duplicate wins, later data dropped",
  [{ id: 2, v: "first" }, { id: 1 }, { id: 2, v: "second" }],
  [{ id: 1 }, { id: 2, v: "first" }]);
eq("all same id keeps only the first",
  [{ id: 5, v: 1 }, { id: 5, v: 2 }, { id: 5, v: 3 }],
  [{ id: 5, v: 1 }]);
eq("negatives sort numerically, not as strings",
  [{ id: 10 }, { id: -2 }, { id: 0 }, { id: -10 }, { id: 2 }],
  [{ id: -10 }, { id: -2 }, { id: 0 }, { id: 2 }, { id: 10 }]);
eq("large safe integers sort exactly",
  [{ id: 9007199254740991 }, { id: -9007199254740991 }, { id: 9007199254740990 }],
  [{ id: -9007199254740991 }, { id: 9007199254740990 }, { id: 9007199254740991 }]);
eq("nested fields and field order preserved",
  [{ name: "x", id: 2, tags: ["a", { deep: [1, null, true] }], meta: { n: 1.5 } },
   { id: 1, ok: false }],
  [{ id: 1, ok: false },
   { name: "x", id: 2, tags: ["a", { deep: [1, null, true] }], meta: { n: 1.5 } }]);
eq("unicode and escapes preserved",
  [{ id: 1, s: "héllo \"world\"\n" }],
  [{ id: 1, s: "héllo \"world\"\n" }]);
eq("pretty-printed input with whitespace",
  '[\n  { "id": 2 },\n  { "id": 1 }\n]\n',
  [{ id: 1 }, { id: 2 }]);
check("output is exactly one JSON array, no extra noise",
  run([{ id: 1 }]) === '[{"id":1}]');

// Large input: 100k records, half duplicates, shuffled ids.
const big = [];
for (let i = 50000; i >= 1; i--) {
  big.push({ id: i - 25000, v: "first" });
  big.push({ id: i - 25000, v: "dup" });
}
const bigOut = JSON.parse(run(big));
check("100k records deduped to 50k", bigOut.length === 50000);
check("100k output sorted ascending",
  bigOut.every((r, i) => i === 0 || bigOut[i - 1].id < r.id));
check("100k first records kept", bigOut.every((r) => r.v === "first"));

console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed === 0 ? 0 : 1;
