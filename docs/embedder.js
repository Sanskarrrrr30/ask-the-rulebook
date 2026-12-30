// Turns a sentence into 384 numbers that capture its meaning, using BGE-small
// (an open model, MIT licence) on the visitor's own device.

const LIMIT = 512; // the model reads at most this many word pieces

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
    return [ids.get("[CLS]"), ...split.flatMap(pieces).slice(0, LIMIT - 2), ids.get("[SEP]")];
  };
}

export async function createEmbedder(ort, model, vocabText) {
  const encode = tokenizer(vocabText);
  const session = await ort.InferenceSession.create(model);
  return async (text) => {
    const ids = encode(text);
    const tensor = (values) => new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [1, ids.length]);
    const output = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
      token_type_ids: tensor(ids.map(() => 0)),
    });
    const first = output.last_hidden_state.data.slice(0, 384); // the [CLS] position stands for the sentence
    const length = Math.hypot(...first);
    return Float32Array.from(first, (x) => x / length);
  };
}
