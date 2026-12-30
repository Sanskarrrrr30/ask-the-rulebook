// The search itself. The web page and src/evaluate.mjs both run this file,
// so the published score is the score of what visitors use.

/** Turn regulations into passages: each clause plus the opening words it depends on.
 *  "on a footpath" means nothing alone; "A vehicle shall not be parked: on a footpath" does. */
export function toPassages(regulations) {
  const passages = [];
  for (const reg of regulations) {
    const byId = new Map(reg.clauses.map((c) => [c.id, c]));
    for (const clause of reg.clauses) {
      const parents = parentIds(clause.id).map((id) => byId.get(id)).filter(Boolean);
      const isOnlyAnOpening = /[:,]$/.test(clause.text);
      if (isOnlyAnOpening) continue;
      const opening = parents.map((p) => p.text).join(" ");
      passages.push({ id: clause.id, reg: reg.number, title: reg.title,
        plain: clause.plain,
        text: `${reg.title}. ${opening} ${clause.text}`.replace(/\s+/g, " ") });
    }
  }
  return passages;
}

/** "14(5)(d)" -> ["14", "14(5)"] */
export function parentIds(id) {
  const parts = id.match(/^\d+|\([^)]+\)/g);
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join(""));
}

const STOP = new Set(("a an the and or of to in on at is are be am i my me you your it its this that do does did " +
  "can could may should would will shall have has had if for from with by as what which who when where how there " +
  "was were not no any so than then them they he she his her we us our").split(" "));

export function words(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w)).map(stem);
}

function stem(w) {
  if (w.length > 5) w = w.replace(/(ings?|edly|ed)$/, "");
  if (w.length > 3) w = w.replace(/(?<!s)s$/, "");
  return w.replace(/(.)\1$/, "$1").replace(/e$/, "");
}

/** Classic keyword ranking (BM25). */
export function keywordIndex(passages, k1 = 1.2, b = 0.75) {
  const docs = passages.map((p) => words(p.text));
  const average = docs.reduce((n, d) => n + d.length, 0) / docs.length;
  const counts = docs.map((d) => d.reduce((m, w) => m.set(w, (m.get(w) || 0) + 1), new Map()));
  const inDocs = new Map();
  for (const c of counts) for (const w of c.keys()) inDocs.set(w, (inDocs.get(w) || 0) + 1);
  return (question) => {
    const asked = [...new Set(words(question))];
    return counts.map((c, i) => asked.reduce((sum, w) => {
      const n = c.get(w);
      if (!n) return sum;
      const rarity = Math.log(1 + (docs.length - inDocs.get(w) + 0.5) / (inDocs.get(w) + 0.5));
      return sum + rarity * (n * (k1 + 1)) / (n + k1 * (1 - b + b * docs[i].length / average));
    }, 0));
  };
}

/** Passage positions, best score first. */
export function rank(scores) {
  return scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
}

// Keyword search picks this many rules; the checker then reads each one against the question.
const CANDIDATES = 10;

// Below this score the page says the rulebook has no answer. Chosen on the questions in
// tuning.json, first-test.json and official.json, never on final.json.
export const THRESHOLD = -1.4;

/** Everything needed to answer a question. `check` comes from checker.js. */
export function createRulebook({ regulations, topics, check }) {
  const passages = toPassages(regulations);
  const outside = topics.map((t) => ({ test: new RegExp(t.pattern, "i"), say: t.say }));
  const byKeyword = keywordIndex(passages.map((p) => ({ text: `${p.text} ${p.plain || ""}` })));

  return {
    passages,
    async ask(question) {
      const candidates = rank(byKeyword(question)).slice(0, CANDIDATES).map((i) => passages[i]);
      const scores = await check(question, candidates.map((p) => p.plain || p.text));
      const best = rank(scores).map((i) => ({ ...candidates[i], score: scores[i] }));
      const note = /[a-z]/i.test(question) ? outside.find((t) => t.test.test(question))?.say
        : "This page only understands questions in English.";
      return { best, found: !note && best[0].score >= THRESHOLD, note };
    },
  };
}
