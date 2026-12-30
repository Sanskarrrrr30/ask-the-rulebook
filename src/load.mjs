// Loads the files the web page loads, from disk, for the scripts and tests.
import { readFileSync } from "node:fs";
import * as ort from "../docs/vendor/ort.wasm.min.mjs";
import { createEmbedder } from "../docs/embedder.js";

ort.env.wasm.numThreads = 1;
const docs = new URL("../docs/", import.meta.url);

export const file = (name) => readFileSync(new URL(name, docs));
export const json = (name) => JSON.parse(file(name));
export const loadEmbedder = () =>
  createEmbedder(ort, file("model/bge-small-en-v1.5-int8.onnx"), file("model/vocab.txt").toString());
export const loadVectors = () => new Float32Array(new Uint8Array(file("vectors.bin")).buffer);
