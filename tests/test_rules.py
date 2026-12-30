"""Checks on the extracted text. Run with:  python -m unittest discover tests"""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RULES = json.loads((ROOT / "docs/rules.json").read_text("utf8"))
CLAUSES = {c["id"]: c for r in RULES for c in r["clauses"]}


class Structure(unittest.TestCase):
    def test_all_forty_regulations_are_there_in_order(self):
        self.assertEqual([r["number"] for r in RULES], list(range(1, 41)))

    def test_no_clause_number_is_used_twice(self):
        self.assertEqual(len(CLAUSES), sum(len(r["clauses"]) for r in RULES))

    def test_numbered_clauses_have_no_gaps(self):
        for r in RULES:
            top = [int(m[1]) for c in r["clauses"] if (m := re.fullmatch(r"\d+\((\d+)\)", c["id"]))]
            self.assertEqual(top, list(range(1, len(top) + 1)), f"regulation {r['number']}")

    def test_no_page_headers_or_empty_text(self):
        for c in CLAUSES.values():
            self.assertGreater(len(c["text"]), 10, c["id"])
            self.assertNotIn("GAZETTE", c["text"], c["id"])


class Amendments(unittest.TestCase):
    def test_phone_rule_allows_navigation_since_2020(self):
        self.assertIn("solely for route navigation", CLAUSES["37(1)"]["text"])

    def test_documents_may_be_electronic_since_2020(self):
        for clause in ("38(1)", "38(3)", "38(5)"):
            self.assertIn("electronic form", CLAUSES[clause]["text"])
        self.assertNotIn("in original,", CLAUSES["38(1)"]["text"])

    def test_mirror_wording_changed_in_2024(self):
        for clause in ("8(1)(g)", "8(3)(b)", "15(4)"):
            self.assertIn("devices for indirect vision", CLAUSES[clause]["text"])
            self.assertEqual(CLAUSES[clause]["amended"]["date"], "2024-01-15")


class Questions(unittest.TestCase):
    def test_every_expected_answer_is_a_real_clause(self):
        for name in ("tuning", "first-test", "official", "final"):
            for item in json.loads((ROOT / f"questions/{name}.json").read_text("utf8")):
                for clause in item["a"]:
                    self.assertIn(clause, CLAUSES, item["q"])

    def test_no_question_is_in_two_sets(self):
        sets = [{i["q"].lower() for i in json.loads((ROOT / f"questions/{n}.json").read_text("utf8"))}
                for n in ("tuning", "first-test", "official", "final")]
        self.assertEqual(len(set().union(*sets)), sum(map(len, sets)))


if __name__ == "__main__":
    unittest.main()
