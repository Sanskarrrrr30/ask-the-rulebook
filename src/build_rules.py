"""Turn the Gazette PDF into numbered clauses, then apply the later amendments.

Input   data/source/gazette-2017-06-23-gsr-634e.pdf   (English text is on pages 15-29)
        data/amendments.json                          (G.S.R. 586(E) of 2020, G.S.R. 38(E) of 2024)
        data/plain-words.txt                          (our own plain sentence for each clause)
Output  docs/rules.json

    python src/build_rules.py
"""
import json
import re
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "data/source/gazette-2017-06-23-gsr-634e.pdf"
FIRST_PAGE = 15

HEADING = re.compile(r"^(\d{1,2})\.\s+([A-Z].*)$")
MARKER = re.compile(r"^(?:\((\d{1,2}|[a-z]{1,5})\)|([ivx]{1,5})\.)\s*(?=\S)")
ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x",
         "xi", "xii", "xiii", "xiv", "xv", "xvi"]


def read_lines():
    """Yield (gazette page, line) for the English text, without page headers."""
    with pdfplumber.open(PDF) as pdf:
        started = False
        for page in pdf.pages[FIRST_PAGE - 1:]:
            for line in (page.extract_text(x_tolerance=1.5) or "").splitlines():
                line = line.strip()
                if "GAZETTE OF INDIA" in line or "jkti=k" in line:
                    continue
                if not started:
                    started = line.startswith("1.") and "Short title" in line
                if line.startswith("[F.") or line.startswith("[No."):
                    return
                if started and line:
                    yield page.page_number, line


# Words the PDF prints with no space between them.
GLUED = {"rightof": "right of", "crossingafter": "crossing after", "whenthe": "when the",
         "durationat": "duration at", "and133": "and 133", "‘U’turns": "‘U’ turns"}


def tidy(text):
    text = re.sub(r"\s+", " ", text)
    for wrong, right in GLUED.items():
        text = text.replace(wrong, right)
    text = re.sub(r"\s+([,;:.])", r"\1", text)
    text = re.sub(r"([,:;])\s*[-–—]+$", r"\1", text.strip())
    return re.sub(r"\s*[-–—]+$", ":", text).strip()


def level_of(label, was_dotted, path):
    """Decide whether a marker is (1), (a) or (i). '(i)' after '(h)' is a letter."""
    if label.isdigit():
        return 1
    letter = next((l for lv, l in path if lv == 2), None)
    if not was_dotted and len(label) == 1:
        follows_letter = letter and ord(label) == ord(letter) + 1
        inside_roman = any(lv == 3 for lv, _ in path)
        if label == "a" or (follows_letter and not (inside_roman and label in ROMAN)):
            return 2
        if label not in ROMAN:
            return 2
    return 3


def parse(lines):
    regs, reg, node, path = [], None, None, []

    def open_node(label, level, page, text):
        nonlocal node, path
        path = [(lv, l) for lv, l in path if lv < level] + [(level, label)]
        node = {"id": str(reg["number"]) + "".join(f"({l})" for _, l in path),
                "page": page, "text": text}
        reg["clauses"].append(node)

    def add(page, line):
        """Add a line to the current clause, or open the clause its marker names."""
        nonlocal node
        m = MARKER.match(line)
        label = m and (m[1] or m[2])
        if label and label.isdigit():
            last = max((int(l) for lv, l in path if lv == 1), default=0)
            if reg["number"] == 2 and last == 1:
                label = "2"  # the Gazette prints (1) twice here; the second one is (2)
            if int(label) != last + 1:
                label = None  # a wrapped line such as "... of regulation (6) for taking"
        if label:
            open_node(label, level_of(label, bool(m[2]), path), page, line[m.end():])
        elif node is None:
            node = {"id": str(reg["number"]), "page": page, "text": line}
            reg["clauses"].append(node)
        else:
            node["text"] += " " + line

    pending = None  # a heading can wrap onto a second line before its ".-"
    for page, line in lines:
        m = HEADING.match(line)
        if m and int(m[1]) == len(regs) + 1:
            reg = {"number": int(m[1]), "title": "", "page": page, "clauses": []}
            regs.append(reg)
            node, path, pending = None, [], m[2]
        elif pending is not None:
            pending += " " + line
        else:
            add(page, line)
            continue
        cut = re.search(r"\.\s*[-–—]\s*", pending)
        if cut:
            reg["title"] = tidy(pending[:cut.start()])
            rest, pending = pending[cut.end():], None
            if rest:
                add(page, rest)
    for r in regs:
        for c in r["clauses"]:
            c["text"] = tidy(c["text"])
    return regs


def amend(regs):
    clauses = {c["id"]: (r, c) for r in regs for c in r["clauses"]}
    for notice in json.loads((ROOT / "data/amendments.json").read_text("utf8")):
        note = {k: notice[k] for k in ("notification", "date")}
        for change in notice["changes"]:
            if "insert_after" in change:
                r, anchor = clauses[change["insert_after"]]
                last = max(i for i, c in enumerate(r["clauses"])
                           if c["id"].startswith(anchor["id"]))
                r["clauses"].insert(last + 1, {"id": change["clause"], "page": None,
                                               "text": change["text"], "amended": note})
                continue
            clause = clauses[change["clause"]][1]
            if clause["text"].count(change["find"]) != 1:
                raise ValueError(f"{change['clause']}: expected to find {change['find']!r} once")
            clause["text"] = clause["text"].replace(change["find"], change["replace"])
            clause["amended"] = note
    return regs


def add_plain_words(regs):
    """Attach the hand-written plain sentence for each clause."""
    clauses = {c["id"]: c for r in regs for c in r["clauses"]}
    for line in (ROOT / "data/plain-words.txt").read_text("utf8").splitlines():
        clause, sentence = line.split(" ", 1)
        clauses[clause]["plain"] = sentence
    return regs


if __name__ == "__main__":
    regs = add_plain_words(amend(parse(read_lines())))
    out = ROOT / "docs/rules.json"
    out.write_text(json.dumps(regs, ensure_ascii=False, indent=1) + "\n", "utf8")
    print(f"{len(regs)} regulations, {sum(len(r['clauses']) for r in regs)} clauses -> {out.relative_to(ROOT)}")
