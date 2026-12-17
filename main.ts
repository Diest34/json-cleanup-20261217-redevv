// JSON Cleanup Sprint — make.fun entry program (Node.js 22, standard library only).
// The judged artifact is one text at /output/entry.txt: the source code of a
// JavaScript program that reads a JSON array of objects from stdin, keeps the
// first record for each id, sorts survivors by ascending numeric id, and
// writes the resulting JSON array to stdout with every field preserved.
// This program writes that source, unchanged, to the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally).
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Then try it:  echo '[{"id":2},{"id":-1},{"id":2,"x":9}]' | node out/entry.txt

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const entry = `// JSON cleanup: keep the first record per id, sort by numeric id.
const chunks = [];
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => chunks.push(chunk));
process.stdin.on("end", () => {
  const records = JSON.parse(chunks.join(""));
  // One pass: index the first record seen for each id; later
  // duplicates, whatever data they carry, are dropped.
  const firstById = new Map();
  for (const record of records) {
    if (!firstById.has(record.id)) {
      firstById.set(record.id, record);
    }
  }
  // Compare ids directly, not by subtraction, so negative and
  // large safe-integer ids order numerically and exactly.
  const cleaned = [...firstById.values()].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  // Records are untouched, so every field (nested included)
  // and its original order survive into the output array.
  process.stdout.write(JSON.stringify(cleaned));
});
`;

const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "entry.txt"), entry, "utf8");
console.log(`entry.txt written (${entry.length} characters)`);
