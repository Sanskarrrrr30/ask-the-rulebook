// Runs the search away from the page, so typing and scrolling never freeze.
import * as ort from "./vendor/ort.wasm.min.mjs";
import { createChecker } from "./checker.js";
import { createRulebook } from "./search.js";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./vendor/", import.meta.url).href;

const MODEL = "model/ms-marco-minilm-l6-v2-int8.onnx";
const ENGINE = "vendor/ort-wasm-simd-threaded.wasm";
const TOTAL = 23143499 + 11210254; // bytes of both, once unpacked
let received = 0;

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

async function download(url) {
  const reader = (await get(url)).body.getReader();
  const chunks = [];
  for (let part; !(part = await reader.read()).done;) {
    chunks.push(part.value);
    received += part.value.length;
    postMessage({ progress: Math.min(1, received / TOTAL) });
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

let ready;
async function load() {
  received = 0;
  const [regulations, topics, vocab, model, engine] = await Promise.all([
    get("rules.json").then((r) => r.json()), get("topics.json").then((r) => r.json()),
    get("model/vocab.txt").then((r) => r.text()), download(MODEL), download(ENGINE)]);
  ort.env.wasm.wasmBinary = engine;
  return createRulebook({ regulations, topics, check: await createChecker(ort, model, vocab) });
}

// One question at a time: the model can't run twice at once.
let queue = Promise.resolve();
onmessage = ({ data }) => { queue = queue.then(() => answer(data)); };

async function answer({ id, question }) {
  try {
    ready ??= load();
    const book = await ready;
    if (question) postMessage({ id, ...(await book.ask(question)) });
  } catch (error) {
    ready = undefined; // so the next question tries again
    postMessage({ id, error: String(error) });
  }
}
