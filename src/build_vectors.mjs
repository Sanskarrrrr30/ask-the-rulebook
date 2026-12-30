// Embeds every passage twice (legal text, then our plain words), so the page only has to embed the question.
//   npm run vectors      (run again whenever docs/rules.json changes)
import { writeFileSync } from "node:fs";
import { toPassages } from "../docs/search.js";
import { json, loadEmbedder } from "./load.mjs";

const passages = toPassages(json("rules.json"));
const embed = await loadEmbedder();
const rows = [];
for (const p of passages) rows.push(...await embed(p.text), ...await embed(p.plain || p.text));
writeFileSync(new URL("../docs/vectors.bin", import.meta.url), Buffer.from(Float32Array.from(rows).buffer));
console.log(`${passages.length} passages -> docs/vectors.bin`);
