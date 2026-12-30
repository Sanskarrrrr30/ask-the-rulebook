import { drive } from "./road.js";
import { parentIds } from "./search.js";
import { deadEnd, shortName, signFor } from "./signs.js";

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

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

const picture = (svg, className) => {
  const box = make("div", { class: className, "aria-hidden": "true" });
  box.innerHTML = svg; // only ever our own drawings from signs.js
  return box;
};

// ---- the rulebook ----

let regulations = [], clauses = new Map();
const rulebook = getJson("rules.json").then((loaded) => {
  regulations = loaded;
  clauses = new Map(loaded.flatMap((r) => r.clauses.map((c) => [c.id, { ...c, reg: r }])));
  $("#signs").append(...loaded.map((r) => {
    const button = make("button", { type: "button", "aria-label": `${r.number}. ${r.title}` },
      make("span", {}, make("b", {}, `${r.number} `), shortName(r.number)));
    button.insertAdjacentHTML("afterbegin", signFor(r.number));
    button.addEventListener("click", () => read(r));
    return make("li", {}, button);
  }));
});
rulebook.catch(() => $("#signs").before(
  make("p", {}, "The rulebook didn't load. Check your connection and refresh the page.")));

const reader = $("#reader");
reader.addEventListener("click", (event) => { if (event.target === reader) reader.close(); }); // the dark area

function read(regulation, id) {
  const move = (label, number) => {
    const button = make("button", { type: "button" }, label);
    button.disabled = !regulations[number - 1];
    button.addEventListener("click", () => read(regulations[number - 1]));
    return button;
  };
  const close = make("button", { type: "button", class: "close" }, "Close");
  close.addEventListener("click", () => reader.close());
  const heading = make("h2", { id: "reader-title", tabindex: "-1" }, `${regulation.number}. ${regulation.title}`);
  reader.replaceChildren(
    make("div", { class: "bar" }, move("Previous", regulation.number - 1), move("Next", regulation.number + 1), close),
    make("div", { class: "title" }, picture(signFor(regulation.number), "sign"), heading),
    ...regulation.clauses.map((c) =>
      make("div", { class: c.id === id ? "clause here" : "clause", id: `rule-${c.id}` },
        make("p", { class: "n" }, c.id),
        c.plain ? make("p", { class: "p" }, c.plain) : null,
        make("p", { class: "law" }, c.text),
        changed(c))));
  if (!reader.open) reader.showModal();
  reader.scrollTop = 0;
  heading.focus();
  reader.querySelector(".here")?.scrollIntoView({ block: "center", behavior: "instant" });
}

// ---- answers ----

function parts({ id }, heading) {
  const clause = clauses.get(id);
  const opening = parentIds(id).map((p) => clauses.get(p)?.text).filter(Boolean).join(" ");
  const open = make("button", { type: "button", class: "open" }, "Read the whole rule");
  open.addEventListener("click", () => read(clause.reg, id));
  return { number: clause.reg.number, words: make("div", {},
    make("p", { class: "where" }, `Regulation ${id}, ${clause.reg.title}`),
    make(heading, {}, clause.plain || clause.text),
    make("p", { class: "law" }, opening ? `${opening} ` : "", make("mark", {}, clause.text)),
    changed(clause), open) };
}

function bestRule(match) {
  const { number, words } = parts(match, "h2");
  return make("div", { class: "rule best" }, picture(signFor(number), "post"), words);
}

const otherRules = (matches) => make("ol", {}, ...matches.map((match) => {
  const { number, words } = parts(match, "h3");
  return make("li", { class: "rule" }, picture(signFor(number), "sign"), words);
}));

function askAgain() {
  const button = make("button", { type: "button", class: "again" }, "Ask another question");
  button.addEventListener("click", () => {
    scrollTo({ top: 0 });
    input.focus({ preventScroll: true });
    input.select();
  });
  return button;
}

function show({ best, found, note, error }) {
  if (error) {
    answer.replaceChildren(make("div", { class: "none" }, picture(deadEnd, "post"),
      make("div", {}, make("h2", {}, "The search didn't load"), make("p", {}, "Check your connection and ask again."))));
  } else if (found) {
    answer.replaceChildren(bestRule(best[0]),
      make("div", { class: "also" }, make("p", {}, "Not your situation? These two came close."), otherRules(best.slice(1, 3))),
      askAgain());
  } else {
    answer.replaceChildren(
      make("div", { class: "none" }, picture(deadEnd, "post"),
        make("div", {}, make("h2", {}, "The rulebook doesn't answer this"),
          make("p", {}, note || "None of the 40 driving regulations seems to cover your question. Try other words, or look through the signs below."),
          askAgain())),
      make("details", { class: "near" }, make("summary", {}, "Show the closest rules anyway"),
        make("div", { class: "also" }, otherRules(best.slice(0, 3)))));
  }
  answer.setAttribute("aria-busy", "false");
}

const worker = new Worker("worker.js?v=3", { type: "module" });
let latest = 0, loaded = false;

const MEGABYTES = 20; // the files are sent compressed
let part = 0;
function showWaiting() {
  const left = part < 1 ? `${Math.ceil(MEGABYTES * (1 - part))} MB` : "a moment";
  const bar = answer.querySelector("progress");
  if (bar) {
    bar.value = part;
    answer.querySelector(".board b").textContent = left;
    return;
  }
  answer.replaceChildren(make("div", { class: "waiting" },
    make("div", { class: "panel board" }, make("span", {}, "Search ready in"), make("b", { "aria-hidden": "true" }, left),
      make("progress", { max: "1", value: String(part), "aria-label": "Download" })),
    make("p", {}, "Only the first question needs this download. After that, answers are quick.")));
}

worker.onmessage = async ({ data }) => {
  if (data.id !== undefined) await rulebook.catch(() => { data = { id: data.id, error: true }; });
  if (data.progress !== undefined) {
    part = data.progress;
    if (answer.getAttribute("aria-busy") === "true") showWaiting();
  } else if (data.id === latest) {
    loaded ||= !data.error;
    drive(false);
    show(data);
    answer.scrollIntoView({ block: "start" });
  }
};
worker.onerror = () => { drive(false); show({ error: true }); };

function ask(question) {
  question = question.trim();
  if (!question) return;
  input.value = question;
  history.replaceState(null, "", `#q=${encodeURIComponent(question)}`);
  answer.hidden = false;
  answer.setAttribute("aria-busy", "true");
  if (!loaded) {
    answer.replaceChildren();
    showWaiting();
    drive(true);
    answer.scrollIntoView({ block: "nearest" }); // on a phone the progress bar would be off screen
  }
  worker.postMessage({ id: ++latest, question });
}

// Start the download as soon as someone goes to type.
input.addEventListener("focus", () => worker.postMessage({}), { once: true });
$("#ask").addEventListener("submit", (event) => { event.preventDefault(); ask(input.value); });
for (const button of document.querySelectorAll(".exits button")) {
  button.addEventListener("click", () => ask(button.textContent));
}

async function openFromAddress() {
  try {
    const address = decodeURIComponent(location.hash);
    if (address.startsWith("#q=")) return ask(address.slice(3));
    await rulebook;
    if (address.startsWith("#rule-") && clauses.has(address.slice(6))) read(clauses.get(address.slice(6)).reg, address.slice(6));
  } catch { /* a broken link or no connection: just show the page */ }
}
// Pressing Ask before this script has loaded reloads the page with ?q=...
const early = new URLSearchParams(location.search).get("q");
if (early) {
  history.replaceState(null, "", location.pathname);
  ask(early);
} else openFromAddress();
addEventListener("hashchange", openFromAddress);

// ---- score ----

const outcome = (q) => {
  if (!q.expected.length) return q.found ? ["miss", "Should have said no"] : ["", "Said no, correctly"];
  if (!q.found) return ["miss", "Wrongly said no"];
  const place = q.got.findIndex((id) => q.expected.includes(id));
  return place < 0 ? ["miss", "Missed"] : ["", ["Right, first", "Right, second", "Right, third"][place]];
};
function showScore(score) {
  const shown = score.questions.filter((q) => q.expected.length && q.found && q.got.some((id) => q.expected.includes(id))).length;
  $("#score").append(
    make("p", {}, `It was tested on ${score.questions.length} questions from Maharashtra's official learner's licence question bank that it had never seen. ` +
      `The rulebook answers ${score.answerable} of them. The right rule was among the three shown for ${shown}.`),
    make("p", {}, `The other ${score.unanswerable} aren't in the rulebook. It correctly said so for ${score.refused} and offered an unrelated rule for ${score.unanswerable - score.refused}.`),
    make("div", { class: "panel" }, make("table", {},
      make("thead", {}, make("tr", {}, make("th", {}, "Way of searching"), make("th", {}, "Right rule first"), make("th", {}, "In the top three"))),
      make("tbody", {}, ...score.methods.map((m, i) => make("tr", i === score.methods.length - 1 ? { class: "live" } : {},
        make("th", { scope: "row" }, m.name), make("td", {}, `${m.first} of ${score.answerable}`), make("td", {}, `${m.firstThree} of ${score.answerable}`)))))),
    make("details", { class: "all" }, make("summary", {}, `See all ${score.questions.length} questions and results`),
      make("ul", {}, ...score.questions.map((q) => {
        const [kind, text] = outcome(q);
        return make("li", {}, make("span", { class: kind }, text), make("span", {}, q.q));
      }))));
}
getJson("score.json").then(showScore)
  .catch(() => $("#score").append(make("p", {}, "The score didn't load. It is also in the README on GitHub.")));
