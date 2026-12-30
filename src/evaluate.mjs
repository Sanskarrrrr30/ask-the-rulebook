// Scores the live search on a question set.
//   npm run evaluate              the 60 test questions (writes docs/score.json)
//   npm run evaluate -- tuning    the 54 questions used to choose settings
import { readFileSync, writeFileSync } from "node:fs";
import { createRulebook, keywordIndex, rank } from "../docs/search.js";
import { json, loadEmbedder, loadVectors } from "./load.mjs";

const set = process.argv[2] || "test";
const questions = JSON.parse(readFileSync(new URL(`../questions/${set}.json`, import.meta.url)));
const embed = await loadEmbedder();
const regulations = json("rules.json");
const base = { regulations, vectors: loadVectors(), embed };
const full = createRulebook({ ...base, glossary: json("glossary.json"), topics: json("topics.json") });
const noTopics = createRulebook({ ...base, glossary: json("glossary.json"), topics: [] });
const noGlossary = createRulebook({ ...base, glossary: { "(?!)": "" }, topics: [] });
const byKeyword = keywordIndex(full.passages);

const answerable = questions.filter((q) => q.a.length);
const unanswerable = questions.filter((q) => !q.a.length);
const place = (q, ids) => ids.findIndex((id) => q.a.includes(id));

async function score(name, ask) {
  const rows = [];
  for (const q of questions) rows.push({ ...q, ...(await ask(q.q)) });
  const yes = rows.filter((r) => r.a.length), no = rows.filter((r) => !r.a.length);
  const within = (n) => yes.filter((r) => { const p = place(r, r.ids); return p >= 0 && p < n; }).length;
  return { name, first: within(1), firstThree: within(3),
    answered: yes.filter((r) => r.found).length, refused: no.filter((r) => !r.found).length, rows };
}
const using = (book) => async (q) => {
  const { best, found } = await book.ask(q);
  return { ids: best.map((b) => b.id), found, top: best[0].score };
};
const keywords = async (q) => ({ ids: rank(byKeyword(q)).slice(0, 10).map((i) => full.passages[i].id), found: true });

const results = [
  await score("Keyword search", keywords),
  await score("Meaning only", using(noGlossary)),
  await score("Meaning + glossary", using(noTopics)),
  await score("Meaning + glossary + topic list (live)", using(full)),
];
console.log(`${set}: ${answerable.length} questions the rulebook answers, ${unanswerable.length} it doesn't\n`);
console.table(Object.fromEntries(results.map(({ name, rows, ...n }) => [name, n])));

const live = results.at(-1);
const wrong = live.rows.filter((r) => (r.a.length ? place(r, r.ids) !== 0 || !r.found : r.found));
console.log("\nNot perfect:");
for (const r of wrong) {
  const p = place(r, r.ids);
  const what = !r.a.length ? "answered, should refuse" : !r.found ? "refused, should answer"
    : p > 0 && p < 3 ? `right clause was number ${p + 1}` : "wrong clause";
  console.log(`  ${what.padEnd(26)} ${r.top.toFixed(3)}  ${r.q}  -> ${r.ids[0]}${r.a.length ? `, expected ${r.a[0]}` : ""}`);
}

if (set === "test") {
  writeFileSync(new URL("../docs/score.json", import.meta.url), JSON.stringify({
    answerable: answerable.length, unanswerable: unanswerable.length,
    results: results.map(({ rows, ...n }) => n),
    questions: live.rows.map((r) => ({ q: r.q, expected: r.a, got: r.ids.slice(0, 3), found: r.found })),
  }, null, 1) + "\n");
}
