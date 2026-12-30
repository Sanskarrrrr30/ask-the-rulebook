import assert from "node:assert/strict";
import { before, test } from "node:test";
import { parentIds, toPassages } from "../docs/search.js";
import { json, loadRulebook } from "../src/load.mjs";

let book;
before(async () => { book = await loadRulebook(); });

test("a clause knows the openings above it", () => {
  assert.deepEqual(parentIds("22(2)(d)"), ["22", "22(2)"]);
});

test("every searchable passage is a rule in the rulebook", () => {
  const regulations = json("docs/rules.json");
  const ids = new Set(regulations.flatMap((r) => r.clauses.map((c) => c.id)));
  assert.ok(toPassages(regulations).every((p) => ids.has(p.id)));
});

// The page offers these as examples, so they must work.
for (const [question, rule] of [
  ["Someone is overtaking me. Can I speed up?", "14(9)"],
  ["How far from a junction can I park?", "22(2)(d)"],
]) {
  test(question, async () => {
    const { best, found } = await book.ask(question);
    assert.ok(found);
    assert.equal(best[0].id, rule);
  });
}

test("DigiLocker question finds regulation 38", async () => {
  const { best, found } = await book.ask("Is DigiLocker enough if the police ask for my papers?");
  assert.ok(found);
  assert.equal(best[0].reg, 38);
});

test("says no when the rulebook has no answer", async () => {
  const fine = await book.ask("What is the fine for not wearing a helmet?");
  assert.equal(fine.found, false);
  assert.match(fine.note, /Motor Vehicles Act/);
  assert.equal((await book.ask("How do I bake a chocolate cake?")).found, false);
});

test("odd input doesn't break it", async () => {
  for (const question of ["???", "क्या मैं यहाँ पार्क कर सकता हूँ?", "a".repeat(5000)]) {
    assert.equal(typeof (await book.ask(question)).found, "boolean");
  }
});

test("a question in Hindi gets told to use English", async () => {
  const { found, note } = await book.ask("क्या हेलमेट ज़रूरी है?");
  assert.equal(found, false);
  assert.match(note, /English/);
});
