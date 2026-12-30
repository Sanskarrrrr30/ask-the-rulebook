// Scores the live search.
//   npm run evaluate              the 85 final questions (writes docs/score.json)
//   npm run evaluate -- tuning    the 187 questions used to choose settings
import { writeFileSync } from "node:fs";
import { keywordIndex, rank, THRESHOLD } from "../docs/search.js";
import { json, loadRulebook } from "./load.mjs";

const tuning = process.argv[2] === "tuning";
const sets = tuning ? ["tuning", "first-test", "official"] : ["final"];
const questions = sets.flatMap((name) => json(`questions/${name}.json`));

const book = await loadRulebook();
const { passages } = book;
const legalWords = keywordIndex(passages);
const plainWords = keywordIndex(passages.map((p) => ({ text: `${p.text} ${p.plain || ""}` })));
const top = (scores) => rank(scores).slice(0, 3).map((i) => passages[i].id);

const rows = [];
for (const q of questions) {
  const { best, found, note } = await book.ask(q.q);
  rows.push({ ...q, legal: top(legalWords(q.q)), plain: top(plainWords(q.q)),
    live: best.slice(0, 3).map((b) => b.id), score: best[0].score, found, note });
}

const yes = rows.filter((r) => r.a.length), no = rows.filter((r) => !r.a.length);
const within = (method, n) => yes.filter((r) => r[method].slice(0, n).some((id) => r.a.includes(id))).length;
const line = (name, method) => ({ name, first: within(method, 1), firstThree: within(method, 3) });
const results = {
  answerable: yes.length,
  unanswerable: no.length,
  methods: [line("Keyword search, legal text", "legal"), line("Keyword search, legal text + plain words", "plain"),
    line("Same, then checked by the model (live)", "live")],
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
  for (let t = -4; t < 1; t += 0.4) {
    console.log(`${t.toFixed(1).padStart(4)}     ${String(yes.filter((r) => r.note || r.score < t).length).padEnd(16)} ` +
      no.filter((r) => !r.note && r.score >= t).length);
  }
} else {
  writeFileSync(new URL("../docs/score.json", import.meta.url), JSON.stringify({ ...results,
    questions: rows.map((r) => ({ bank: r.bank, q: r.q, expected: r.a, got: r.live, found: r.found })) }, null, 1) + "\n");
}
