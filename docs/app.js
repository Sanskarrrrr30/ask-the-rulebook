import { parentIds } from "./search.js";

const $ = (selector) => document.querySelector(selector);
const answer = $("#answer"), input = $("#question");

/** make("p", { class: "x" }, "text", otherElement) */
function make(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children.filter((c) => c != null));
  return element;
}

const date = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
const changed = (clause) => clause.amended &&
  make("p", { class: "changed" }, `Wording as changed by ${clause.amended.notification}, ${date(clause.amended.date)}`);

const regulations = await fetch("rules.json").then((r) => r.json());
const clauses = new Map(regulations.flatMap((r) => r.clauses.map((c) => [c.id, { ...c, reg: r }])));

// ---- the rulebook ----

$("#regulations").append(...regulations.map((r) =>
  make("details", { class: "reg", id: `reg-${r.number}` },
    make("summary", {}, make("b", {}, String(r.number)), make("span", {}, r.title)),
    make("div", { class: "clauses" }, ...r.clauses.map((c) =>
      make("div", { class: "clause", id: `rule-${c.id}` },
        make("p", { class: "n" }, c.id),
        c.plain ? make("p", { class: "p" }, c.plain) : null,
        make("p", { class: "law" }, c.text),
        changed(c)))))));

function openInRulebook(id) {
  document.querySelector(".clause.here")?.classList.remove("here");
  const clause = document.getElementById(`rule-${id}`);
  clause.closest("details").open = true;
  clause.classList.add("here");
  clause.scrollIntoView({ block: "center" });
}

// ---- answers ----

function ruleCard({ id }) {
  const clause = clauses.get(id);
  const opening = parentIds(id).map((p) => clauses.get(p)?.text).filter(Boolean).join(" ");
  const link = make("a", { href: `#rule-${id}` }, "Read it in the rulebook");
  link.addEventListener("click", (event) => { event.preventDefault(); openInRulebook(id); });
  return make("li", { class: "rule" },
    make("div", { class: "stone", "aria-hidden": "true" }, make("span", {}, "RULE"), make("b", {}, String(clause.reg.number))),
    make("div", {},
      make("p", { class: "where" }, `Regulation ${id}, ${clause.reg.title}`),
      make("h3", {}, clause.plain || clause.text),
      make("p", { class: "law" }, ...(opening ? [`${opening} `, make("mark", {}, clause.text)] : [clause.text])),
      changed(clause),
      link));
}

const cards = (best) => make("ol", { class: "found" }, ...best.slice(0, 3).map(ruleCard));

function warningSign() {
  const box = make("div", { "aria-hidden": "true" });
  box.innerHTML = `<svg viewBox="0 0 100 90"><path d="M50 7 94 83H6z" fill="#fff" stroke="#c8202b" stroke-width="11" stroke-linejoin="round"/>
    <path d="M50 34v24" stroke="#1c2321" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="70" r="4.6" fill="#1c2321"/></svg>`;
  return box;
}

function show({ best, found, note, error }) {
  if (error) {
    answer.replaceChildren(make("div", { class: "waiting" }, make("h2", {}, "The search didn't load"),
      make("p", {}, "Check your connection and ask again. You can still read every rule below.")));
  } else if (found) {
    answer.replaceChildren(make("h2", {}, "What the rulebook says"),
      make("p", {}, "The three closest rules, best match first. Check that one fits your situation."), cards(best));
  } else {
    answer.replaceChildren(
      make("div", { class: "none" }, warningSign(),
        make("div", {}, make("h2", {}, "The rulebook doesn't answer this"),
          make("p", {}, note || "None of the 40 driving regulations seems to cover your question. Try other words, or look through the rulebook below."))),
      make("details", { class: "near" }, make("summary", {}, "Show the closest rules anyway"), cards(best)));
  }
  answer.setAttribute("aria-busy", "false");
}

const worker = new Worker("worker.js", { type: "module" });
let latest = 0, loaded = false;

function showWaiting(part = 0) {
  const bar = answer.querySelector("progress");
  if (bar) { bar.value = part; return; }
  answer.replaceChildren(make("div", { class: "waiting" },
    make("p", {}, "Getting the search ready. The first question needs a 34 MB download; after that it is quick."),
    make("progress", { max: "1", value: String(part), "aria-label": "Download" })));
}

worker.onmessage = ({ data }) => {
  if (data.progress !== undefined) {
    if (answer.getAttribute("aria-busy") === "true") showWaiting(data.progress);
  } else if (data.id === latest) {
    loaded ||= !data.error;
    show(data);
    answer.scrollIntoView({ block: "start" });
  }
};
worker.onerror = () => show({ error: true });

function ask(question) {
  question = question.trim();
  if (!question) return;
  input.value = question;
  history.replaceState(null, "", `#q=${encodeURIComponent(question)}`);
  answer.hidden = false;
  answer.setAttribute("aria-busy", "true");
  if (!loaded) { answer.replaceChildren(); showWaiting(); }
  worker.postMessage({ id: ++latest, question });
}

$("#ask").addEventListener("submit", (event) => { event.preventDefault(); ask(input.value); });
for (const button of document.querySelectorAll(".examples button")) {
  button.addEventListener("click", () => ask(button.textContent));
}

function openFromAddress() {
  const address = location.hash;
  try {
    if (address.startsWith("#q=")) ask(decodeURIComponent(address.slice(3)));
    else if (clauses.has(decodeURIComponent(address.slice(6)))) openInRulebook(decodeURIComponent(address.slice(6)));
  } catch { /* a broken link: just show the page */ }
}
openFromAddress();
addEventListener("hashchange", openFromAddress);

// ---- score ----

const score = await fetch("score.json").then((r) => r.json());
const outcome = (q) => {
  if (!q.expected.length) return q.found ? ["miss", "Should have said no"] : ["", "Said no, correctly"];
  if (!q.found) return ["miss", "Wrongly said no"];
  const place = q.got.findIndex((id) => q.expected.includes(id));
  return place < 0 ? ["miss", "Missed"] : ["", ["Right, first", "Right, second", "Right, third"][place]];
};
const shown = score.questions.filter((q) => q.expected.length && q.found && q.got.some((id) => q.expected.includes(id))).length;
$("#score").append(
  make("p", {}, `It was tested on ${score.questions.length} questions from Maharashtra's official learner's licence question bank that it had never seen. ` +
    `The rulebook answers ${score.answerable} of them. The right rule was among the three shown for ${shown}.`),
  make("p", {}, `The other ${score.unanswerable} aren't in the rulebook. It correctly said so for ${score.refused} and offered an unrelated rule for ${score.unanswerable - score.refused}.`),
  make("div", { class: "tablebox" }, make("table", {},
    make("thead", {}, make("tr", {}, make("th", {}, "Way of searching"), make("th", {}, "Right rule first"), make("th", {}, "In the top three"))),
    make("tbody", {}, ...score.methods.map((m, i) => make("tr", i === score.methods.length - 1 ? { class: "live" } : {},
      make("th", { scope: "row" }, m.name), make("td", {}, `${m.first} of ${score.answerable}`), make("td", {}, `${m.firstThree} of ${score.answerable}`)))))),
  make("details", { class: "all" }, make("summary", {}, `See all ${score.questions.length} questions and results`),
    make("ul", {}, ...score.questions.map((q) => {
      const [kind, text] = outcome(q);
      return make("li", {}, make("span", { class: kind }, text), make("span", {}, q.q));
    }))));
