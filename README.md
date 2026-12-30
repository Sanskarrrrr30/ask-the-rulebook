# Ask the rulebook

India's driving rules are 40 regulations of legal English. Ask a question in your own words and this page shows the rule that answers it: a plain sentence first, then the exact clause. If the rulebook doesn't cover your question, it says so.

**[Try it](https://sanskarrrrr30.github.io/ask-the-rulebook/)**. The first question downloads about 20 MB, and after that each answer takes under a second on a laptop.

![The question box, on a highway sign over a night road](images/home.jpg)

![A question about parking near a junction, answered by regulation 22(2)(d)](images/answer.jpg)

It never writes an answer of its own. Every result is a clause from the [Motor Vehicles (Driving) Regulations, 2017](https://archive.org/details/in.gazette.central.e.2017-06-23.176975), with the changes made in 2020 and 2024.

![A question about fines, which the rulebook does not answer](images/refusal.jpg)

You can also read the whole rulebook. Each regulation has its own road sign, and picking one opens the rule in plain words and legal text.

![The 40 regulations as a wall of road signs](images/signs.jpg)

## How often is it right?

I tested it on 85 questions from Maharashtra's official [learner's licence question bank](https://transport.maharashtra.gov.in/Site/Upload/Pdf/Question-Bank-English.pdf). I marked the right clauses before the final version of the search existed, and scored it once.

The rulebook answers 41 of those questions:

| Way of searching | Right rule first | Right rule in the top three |
|---|---|---|
| Keywords, legal text only | 18 of 41 | 27 of 41 |
| Keywords, legal text and plain words | 20 of 41 | 31 of 41 |
| **The same, then checked by the model (live)** | **21 of 41** | **34 of 41** |

It wrongly refused 1 of the 41. The other 44 questions aren't in the rulebook. It correctly refused 34 and showed an unrelated rule for 10.

So it is good at finding the right part of the rulebook and only fair at putting the best clause first, which is why the page shows three. The page lists every test question with its result.

### What went wrong on the way

There were four sets of questions. Each new one was scored once, then used to improve the next version.

| Test | Version | Right in top three | Correctly refused |
|---|---|---|---|
| 60 questions I wrote | Search by meaning, with a list of everyday words and their legal equivalents | 31 of 40 | 15 of 20 |
| 73 from the question bank | Search by meaning, over plain sentences | 38 of 46 | 13 of 27 |
| 85 from the question bank | Keywords, then a model that checks each rule | 34 of 41 | 34 of 44 |

- **The word list only worked on questions I had already seen.** It got 30 of 36 right first time on my tuning questions and 25 of 40 on new ones. I replaced it with one plain sentence for every clause.
- **Search by meaning couldn't say no.** Every question about driving looks a little like some driving rule, so the closest one always scored well. The model used now reads the question and a rule together and scores whether one answers the other.

The sets differ in difficulty, so compare the rows loosely.

## How it works

1. `src/build_rules.py` reads the Gazette PDF, splits it into 340 numbered clauses and applies the seven changes made by the 2020 and 2024 amendments.
2. `data/plain-words.txt` holds one plain sentence for each rule.
3. When you ask, a keyword search picks ten clauses.
4. A small language model, [MiniLM trained on search questions](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2), scores how well each one answers you. If the best score is too low, the page says the rulebook has no answer.

Fines, licences, general speed limits and registration are common questions that other laws cover, so a short list in `docs/topics.json` catches those and says where to look.

All of this runs in your browser. There is no server or API key, and your question stays on your device.

## Run it yourself

You need Python 3 to serve the page:

```
git clone https://github.com/Sanskarrrrr30/ask-the-rulebook.git
cd ask-the-rulebook
python -m http.server 8000 -d docs
```

Then open http://localhost:8000.

With Node 22 you can run the search tests and repeat the score. Nothing needs installing.

```
npm test
npm run evaluate
npm run evaluate -- tuning
```

To rebuild the rulebook from the PDF:

```
pip install -r requirements.txt
python src/build_rules.py
python -m unittest discover tests
```

## Limits

- This is not legal advice. The plain sentences are my summary, and the legal text is what counts.
- I found no amendment after January 2024, but could not confirm that against the ministry's own list.
- I marked the right answers myself, from the regulations. The question bank gives driving answers, not clause numbers.
- English only.

## Sources and licences

The code is under the MIT licence. The regulations were published in the Gazette of India, which section 52(1)(q) of the Copyright Act, 1957 allows anyone to reproduce. The model is under Apache 2.0, ONNX Runtime under MIT, and the Overpass and Tinos fonts under the SIL Open Font License. The full texts are in [`licenses`](licenses).
