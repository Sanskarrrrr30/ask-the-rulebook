// Reads a question next to a rule and scores how well the rule answers it. The model is
// MiniLM trained on real search questions (ms-marco-MiniLM-L6-v2, Apache 2.0 licence),
// running on the visitor's own device.

/** WordPiece tokenizer: splits text into the word pieces the model was trained on. */
export function tokenizer(vocabText) {
  const ids = new Map(vocabText.split("\n").map((piece, i) => [piece, i]));
  const unknown = ids.get("[UNK]");

  function pieces(word) {
    const found = [];
    for (let start = 0; start < word.length;) {
      let end = word.length;
      while (end > start && !ids.has((start ? "##" : "") + word.slice(start, end))) end--;
      if (end === start) return [unknown];
      found.push(ids.get((start ? "##" : "") + word.slice(start, end)));
      start = end;
    }
    return found;
  }

  return (text) => {
    const plain = text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
    const split = plain.match(/[\p{P}\p{S}]|[^\s\p{P}\p{S}]+/gu) || [];
    return split.flatMap(pieces);
  };
}

const START = 101, END = 102; // the model's own markers around and between the two texts
const LONGEST = 200;

export async function createChecker(ort, model, vocabText) {
  const encode = tokenizer(vocabText);
  const session = await ort.InferenceSession.create(model);

  /** One score per rule. Higher means "this rule answers the question". */
  return async (question, rules) => {
    const asked = [START, ...encode(question).slice(0, LONGEST / 2), END];
    const pairs = rules.map((rule) => [...asked, ...encode(rule)].slice(0, LONGEST - 1).concat(END));
    const width = Math.max(...pairs.map((p) => p.length));
    const grid = (value) => new ort.Tensor("int64",
      BigInt64Array.from(pairs.flatMap((p) => Array.from({ length: width }, (_, i) => BigInt(value(p, i))))),
      [pairs.length, width]);
    const { logits } = await session.run({
      input_ids: grid((p, i) => p[i] ?? 0),
      attention_mask: grid((p, i) => (i < p.length ? 1 : 0)),
      token_type_ids: grid((p, i) => (i >= asked.length && i < p.length ? 1 : 0)),
    });
    return Array.from(logits.data);
  };
}
