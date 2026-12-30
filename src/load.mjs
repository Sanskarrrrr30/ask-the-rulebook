// Loads the files the web page loads, from disk, for the scripts and tests.
import { readFileSync } from "node:fs";
import * as ort from "../docs/vendor/ort.wasm.min.mjs";
import { createChecker } from "../docs/checker.js";
import { createRulebook } from "../docs/search.js";

ort.env.wasm.numThreads = 1;
const root = new URL("../", import.meta.url);
const file = (name) => readFileSync(new URL(name, root));
export const json = (name) => JSON.parse(file(name));

export async function loadRulebook() {
  const check = await createChecker(ort, file("docs/model/ms-marco-minilm-l6-v2-int8.onnx"),
    file("docs/model/vocab.txt").toString());
  return createRulebook({ regulations: json("docs/rules.json"), topics: json("docs/topics.json"), check });
}
