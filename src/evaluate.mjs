// Scores the live search.
//   npm run evaluate              the 73 official questions (writes docs/score.json)
//   npm run evaluate -- tuning    the 114 questions used to choose settings
import { readFileSync, writeFileSync } from "node:fs";
import { createRulebook, dot, keywordIndex, rank, THRESHOLD } from "../docs/search.js";
import { json, loadEmbedder, loadVectors } from "./load.mjs";

const tuning = process.argv[2] === "tuning";
const questions = (tuning ? ["tuning", "first-test"] : ["official"]).flatMap((name) =>
  JSON.parse(readFileSync(new URL(`../questions/${name}.json`, import.meta.url))));

const embed = await loadEmbedder();
const vectors = loadVectors();
const book = createRulebook({ regulations: json("rules.json"), topics: json("topics.json"), vectors, embed });
const { passages } = book;
const byKeyword = keywordIndex(passages);
const top = (scores) => rank(scores).slice(0, 3).map((i) => passages[i].id);

const rows = [];
for (const q of questions) {
  const asked = await embed("Represent this sentence for searching relevant passages: " + q.q);
  const legalOnly = passages.map((_, i) => dot(asked, vectors.subarray(2 * i * 384, (2 * i + 1) * 384)));
  const { best, found, note } = await book.ask(q.q);
  rows.push({ ...q, keyword: top(byKeyword(q.q)), legalOnly: top(legalOnly),
    live: best.slice(0, 3).map((b) => b.id), score: best[0].score, found, note });
}

const yes = rows.filter((r) => r.a.length), no = rows.filter((r) => !r.a.length);
const within = (method, n) => yes.filter((r) => r[method].slice(0, n).some((id) => r.a.includes(id))).length;
const line = (name, method) => ({ name, first: within(method, 1), firstThree: within(method, 3) });
const results = {
  answerable: yes.length,
  unanswerable: no.length,
  methods: [line("Keyword search", "keyword"), line("Search by meaning, legal text only", "legalOnly"),
    line("Legal text + plain words + keywords (live)", "live")],
  answered: yes.filter((r) => r.found).length,
  refused: no.filter((r) => !r.found).length,
  refusedByScoreAlone: no.filter((r) => r.score < THRESHOLD).length,
};

console.log(`${yes.length} questions the rulebook answers, ${no.length} it doesn't\n`);
console.table(results.methods);
console.log(`Answered instead of refused:   ${results.answered} of ${yes.length}`);
console.log(`Refused when it should refuse: ${results.refused} of ${no.length} (${results.refusedByScoreAlone} without the topic list)\n`);
for (const r of rows) {
  const place = r.live.findIndex((id) => r.a.includes(id));
  const what = !r.a.length ? (r.found ? "answered, should refuse" : "") : !r.found ? "refused, should answer"
    : place > 0 ? `right clause was number ${place + 1}` : place < 0 ? "wrong clause" : "";
  if (what) console.log(`  ${what.padEnd(26)} ${r.score.toFixed(3)}  ${r.q}  -> ${r.live[0]}${r.a.length ? `, expected ${r.a[0]}` : ""}`);
}

if (tuning) {
  console.log("\nCut-off  wrongly refused  wrongly answered");
  for (let t = 0.64; t < 0.785; t += 0.01) {
    console.log(`${t.toFixed(2)}     ${String(yes.filter((r) => r.note || r.score < t).length).padEnd(16)} ` +
      no.filter((r) => !r.note && r.score >= t).length);
  }
} else {
  writeFileSync(new URL("../docs/score.json", import.meta.url), JSON.stringify({ ...results,
    questions: rows.map((r) => ({ bank: r.bank, q: r.q, expected: r.a, got: r.live, found: r.found })) }, null, 1) + "\n");
}
