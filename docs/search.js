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
      const isOnlyAnOpening = clause.text.endsWith(":");
      if (isOnlyAnOpening) continue;
      const opening = parents.map((p) => p.text).join(" ");
      passages.push({ id: clause.id, reg: reg.number, title: reg.title,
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

/** Merge rankings by position (reciprocal rank fusion): scores on different scales never mix. */
export function fuse(rankings, k = 60) {
  const total = new Array(rankings[0].length).fill(0);
  for (const r of rankings) r.forEach((doc, place) => { total[doc] += 1 / (k + place + 1); });
  return total;
}

export const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);

/** Swap everyday words for the ones the rulebook uses: "bike" -> "motor cycle". */
export function glossaryRewriter(glossary) {
  const swaps = new Map();
  for (const [everyday, legal] of Object.entries(glossary)) {
    for (const phrase of everyday.split("|")) swaps.set(phrase, legal);
  }
  const longestFirst = [...swaps.keys()].sort((a, b) => b.length - a.length);
  const anyPhrase = new RegExp(`\\b(${longestFirst.join("|")})(s?)\\b`, "gi");
  return (question) => question.replace(anyPhrase, (_, phrase) => swaps.get(phrase.toLowerCase()));
}

// BGE models expect this in front of a question, but not in front of the passages.
const QUESTION_PREFIX = "Represent this sentence for searching relevant passages: ";

// Below this similarity the page says the rulebook has no answer.
// Chosen on questions/tuning.json, never on questions/test.json.
export const THRESHOLD = 0.695;

/** Everything needed to answer a question. `vectors` holds one 384-number row per passage. */
export function createRulebook({ regulations, glossary, topics, vectors, embed }) {
  const passages = toPassages(regulations);
  const inRulebookWords = glossaryRewriter(glossary);
  const outside = topics.map((t) => ({ test: new RegExp(t.pattern, "i"), say: t.say }));
  const size = vectors.length / passages.length;

  return {
    passages,
    async ask(question) {
      const asked = inRulebookWords(question);
      const vector = await embed(QUESTION_PREFIX + asked);
      const scores = passages.map((_, i) => dot(vector, vectors.subarray(i * size, (i + 1) * size)));
      const best = rank(scores).slice(0, 10).map((i) => ({ ...passages[i], score: scores[i] }));
      const topic = outside.find((t) => t.test.test(question));
      return { asked, best, found: !topic && best[0].score >= THRESHOLD, note: topic?.say };
    },
  };
}
