// A road sign for each of the 40 regulations. Shapes follow Indian signs: red ring for "don't",
// red triangle for "careful", blue disc for "you must", blue board for information.
// Many are real signs. Where none exists (documents, say) the picture is made to match.

const ring = (inner, slash) => `<circle cx="50" cy="50" r="47" class="w"/><circle cx="50" cy="50" r="41.5" class="ring"/>${inner}` +
  (slash ? '<path d="M21 21 79 79" class="slash"/>' : "");
const triangle = (inner) => `<path d="M50 6 96 88H4z" class="w tri"/><path d="M50 14.5 88 82.5H12z" class="tri-in"/>${inner}`;
const disc = (inner) => `<circle cx="50" cy="50" r="47" class="w"/><circle cx="50" cy="50" r="44" class="b"/>${inner}`;
const board = (inner) => `<rect x="4" y="4" width="92" height="92" rx="8" class="w"/><rect x="7" y="7" width="86" height="86" rx="6" class="b"/>${inner}`;

const at = (x, y, scale, inner) => `<g transform="translate(${x} ${y}) scale(${scale})">${inner}</g>`;
// Pictures, each drawn around 0,0
const car = (c = "k") => `<path class="${c}" d="M-15 14v-13l4-12c.7-2 1.8-3 4-3H7c2.2 0 3.3 1 4 3l4 12v13c0 1-.6 1.6-1.6 1.6H10c-1 0-1.6-.6-1.6-1.6v-2H-8.4v2c0 1-.6 1.6-1.6 1.6h-3.4c-1 0-1.6-.6-1.6-1.6z"/>`;
const windows = (c) => `<path class="${c}" d="M-10.5-.5h21L7.7-9.5H-7.7z"/><circle class="${c}" cx="-10" cy="5.5" r="2.1"/><circle class="${c}" cx="10" cy="5.5" r="2.1"/>`;
const side = (c = "k") => `<path class="${c}" d="M-20 6v-7c0-2 1-3 3-3.3l6-1 5-6c1-1 2-1.7 4-1.7h9c2 0 3 .6 4 2l4 6 3 1c1.6.5 2 1.6 2 3v7z"/><circle class="${c}" cx="-11" cy="7" r="4.6"/><circle class="${c}" cx="11" cy="7" r="4.6"/>`;
const truck = (c = "k") => `<path class="${c}" d="M-22-13H5V8h-27zM7-6h8l6 7v7H7z"/><circle class="${c}" cx="-13" cy="10" r="5"/><circle class="${c}" cx="13" cy="10" r="5"/>`;
const person = (c = "k") => `<circle class="${c}" cx="0" cy="-17" r="4.8"/><path class="${c}" d="M-5.5-10.5h11c2 0 3 1.2 3 3V5H5v15H.8V7H-.8v13H-5V5h-3.5V-7.5c0-1.8 1-3 3-3z"/>`;
const walker = (c = "k") => `<circle class="${c}" cx="2" cy="-18" r="4.6"/><path class="line ${c}l" stroke-width="5.2" d="M1-10-1 3l7 7 2 10M-1 3l-4 8-6 8M1-9l-8 5-2 8M2-9l5 7 7 2"/>`;
const arrow = (c, d, head) => `<path class="line ${c}l" stroke-width="8" stroke-linecap="butt" d="${d}"/><path class="${c}" d="${head}"/>`;
const text = (t, y, size, c = "k") => `<text x="50" y="${y}" font-size="${size}" text-anchor="middle" class="${c} t">${t}</text>`;

const list = {
  1: ["Name and start date", board('<path class="w" d="M20 27c11-4 21-3 29 3v46c-8-6-18-7-29-3zM80 27c-11-4-21-3-29 3v46c8-6 18-7 29-3z"/><path class="line bl" stroke-width="3" d="M26 38c6-1.5 11-1 17 2M26 49c6-1.5 11-1 17 2M74 38c-6-1.5-11-1-17 2M74 49c-6-1.5-11-1-17 2"/>')],
  2: ["What the words mean", board(text("Aa", 66, 48, "w"))],
  3: ["Care for others", disc(at(34, 53, 1.15, person("w")) + at(66, 53, 1.15, person("w")) + '<path class="line wl" stroke-width="5" d="M42 50h16"/>')],
  4: ["Keep left", disc(arrow("w", "M68 30 42 56", "M26 72V43l29 29z"))],
  5: ["Driver's duties", disc('<path class="w" d="M23 58c-2-21 10-35 28-35 17 0 28 13 27 30l-1 4H55c-4 0-6 2-6 6v10H33c-6 0-9.5-6-10-15z"/><path class="line wl" stroke-width="5" d="M56 66h19"/>')],
  6: ["Lanes", board('<path class="line wl" stroke-width="4" stroke-dasharray="11 8" stroke-linecap="butt" d="M50 16v70"/>' + arrow("w", "M29 80V42", "M29 22 42 44H16z") + arrow("w", "M71 80V42", "M71 22 84 44H58z"))],
  7: ["Right of way", '<path d="M50 94 96 12H4z" class="w tri"/><path d="M50 85.5 88 17.5H12z" class="tri-in"/>'],
  8: ["Turns", disc(arrow("w", "M34 78V44c0-20 30-20 30 0v10", "M64 73 50 51h28z"))],
  9: ["Junctions", triangle('<path class="line kl" stroke-width="9" stroke-linecap="butt" d="M50 37v41M31 61h38"/>')],
  10: ["Roundabouts", disc([0, 120, 240].map((a) => `<g transform="rotate(${a} 50 50)"><path class="line wl" stroke-width="7" stroke-linecap="butt" d="M30 38.5A23 23 0 0 1 58 28.5"/><path class="w" d="m70 34-15 5 5-19z"/></g>`).join(""))],
  11: ["Indicators", board('<path class="w" d="M12 50 34 30v12h12v16H34v12zM88 50 66 30v12H54v16h12v12z"/>')],
  12: ["Traffic lights", triangle('<rect class="k" x="40" y="33" width="20" height="46" rx="5"/><circle class="r" cx="50" cy="42" r="5.3"/><circle class="y" cx="50" cy="56" r="5.3"/><circle class="g" cx="50" cy="70" r="5.3"/>')],
  13: ["Police signals", board(at(48, 56, 1.45, '<path class="w" d="M-7-22h14l-1.5-5h-11z"/><circle class="w" cx="0" cy="-17" r="4.8"/><path class="w" d="M-5.5-10.5h11c2 0 3 1.2 3 3V5H5v15H.8V7H-.8v13H-5V5h-3.5V-7.5c0-1.8 1-3 3-3z"/><path class="line wl" stroke-width="4.2" d="M7-8.3h14v-13"/>'))],
  14: ["Overtaking", ring(at(33, 51, 0.95, car("r") + windows("w")) + at(67, 51, 0.95, car() + windows("w")), true)],
  15: ["Merging", triangle(arrow("k", "M54 80V52", "M54 34 65 53H43z") + '<path class="line kl" stroke-width="7" stroke-linecap="butt" d="M33 80c0-10 18-10 19-22"/>')],
  16: ["Speed", ring(text("50", 66, 45))],
  17: ["Safe distance", ring(at(50, 28, 0.75, car() + windows("w")) + at(50, 75, 0.75, car() + windows("w")) + '<path class="line kl" stroke-width="3.4" d="M50 44v14"/><path class="k" d="m50 39 6 8H44zM50 63l6-8H44z"/>')],
  18: ["Reversing", ring(at(50, 37, 0.95, car() + windows("w")) + arrow("k", "M50 55v10", "M50 82 38 64h24z"), true)],
  19: ["Rail crossings", triangle('<path class="line kl" stroke-width="5" stroke-linecap="butt" d="M27 56h46M27 70h46M32 48v30M44 48v30M56 48v30M68 48v30"/>')],
  20: ["Tunnels", triangle('<path class="k" d="M29 79V60a21 21 0 0 1 42 0v19H62V61a12 12 0 0 0-24 0v18z"/><path class="line kl" stroke-width="3.5" stroke-dasharray="5 4" stroke-linecap="butt" d="M50 57v22"/>')],
  21: ["Hills", triangle('<path class="k" d="M26 79h49V54z"/><g transform="translate(47 53) rotate(-27) scale(.72)">' + side() + "</g>")],
  22: ["Stopping and parking", '<circle cx="50" cy="50" r="47" class="w"/><circle cx="50" cy="50" r="41.5" class="b"/><circle cx="50" cy="50" r="41.5" class="ring"/><path d="M21 21 79 79" class="slash"/>'],
  23: ["Horns", ring('<path class="k" d="M24 45h12l25-14c3-1.5 5 0 5 3v32c0 3-2 4.5-5 3L36 55H24c-3 0-4-1.5-4-5s1-5 4-5z"/><path class="line kl" stroke-width="4" d="M73 42c3 5 3 11 0 16"/>', true)],
  24: ["Orders to stop", '<path class="w" d="M31 3h38l28 28v38L69 97H31L3 69V31z"/><path class="r" d="M32.5 7h35L93 32.5v35L67.5 93h-35L7 67.5v-35z"/>' + text("STOP", 61, 31, "w")],
  25: ["Marches and herds", triangle('<path class="k" d="M27 53c2-4 5-5 10-5h22l6-7 3 3 5 1 2 5-7 4-4 9v15h-5V66H41v12h-5V65c-3-1-4-3-4-7l-2 8h-3z"/>')],
  26: ["Blocking traffic", '<circle cx="50" cy="50" r="47" class="w"/><circle cx="50" cy="50" r="44" class="r"/><path class="w" d="M20 42h60v16H20z"/>'],
  27: ["Emergency vehicles", board('<path class="w" d="M16 32h42v38H16zM61 42h13l11 13v15H61z"/><circle class="w hub" cx="31" cy="72" r="8"/><circle class="w hub" cx="71" cy="72" r="8"/><path class="r" d="M33 37h8v8h8v8h-8v8h-8v-8h-8v-8h8z"/><path class="line wl" stroke-width="4" d="M38 25v-6M29 26l-4-5M47 26l4-5"/>')],
  28: ["Breakdowns", '<path class="r tri" d="M50 8 95 87H5z"/><path class="hole" d="M50 37 71 73H29z"/><path class="line wl" stroke-width="2.5" d="M50 15 88 82H12z"/>'],
  29: ["Accidents", triangle('<path class="k" d="M44.5 36h11L53 62h-6z"/><circle class="k" cx="50" cy="71.5" r="5.2"/>')],
  30: ["Towing", board(at(28, 57, 0.85, side("w")) + at(73, 57, 0.85, side("w")) + '<path class="line wl" stroke-width="3.5" d="M44 60h13"/>')],
  31: ["Lights", disc('<path class="w" d="M53 28c16 0 26 9 26 22S69 72 53 72c-4-6-6-13-6-22s2-16 6-22z"/><path class="line wl" stroke-width="5" d="M40 32H20M37 44H16M37 56H16M40 68H20"/>')],
  32: ["Tractors and goods", ring(at(50, 51, 1.25, truck()))],
  33: ["Lane splitting", ring('<path class="line kl" stroke-width="4" stroke-dasharray="10 7" stroke-linecap="butt" d="M25 30v44M75 30v44"/><circle class="k" cx="50" cy="28" r="8"/><path class="w" d="M43.5 27h13v4h-13z"/><path class="line kl" stroke-width="6" d="m42 43-7 11M58 43l7 11"/><path class="k" d="M41 38h18l-2 16H43z"/><path class="line kl" stroke-width="3.5" d="M31 56h38"/><circle class="k" cx="50" cy="59" r="6.5"/><circle class="y" cx="50" cy="59" r="3.6"/><rect class="k" x="46" y="67" width="8" height="18" rx="4"/>', true)],
  34: ["Dangerous goods", '<path class="w" d="M50 2 98 50 50 98 2 50z"/><path class="o" d="M50 7.5 92.5 50 50 92.5 7.5 50z"/><path class="k" d="M51 21c2 11 17 17 17 33 0 11-8 18-18 18s-18-7-18-17c0-8 5-12 8-18 1 5 2 7 5 8 3-8 1-15 6-24zM31 77h38v4.5H31z"/>'],
  35: ["Oversize loads", ring(at(50, 45, 1.05, '<path class="k" d="M-24-13H4V-7h-28z"/>' + truck()) + '<path class="line kl" stroke-width="3.6" d="M30 73h40"/><path class="k" d="m22 73 10-6.5v13zM78 73l-10-6.5v13z"/>')],
  36: ["Number plates", '<rect class="w" x="2" y="29" width="96" height="42" rx="6"/><rect class="plate" x="5" y="32" width="90" height="36" rx="4"/><rect class="b" x="5" y="32" width="12" height="36" rx="3"/><text x="56" y="58" font-size="22" text-anchor="middle" class="k t">CG 07</text>'],
  37: ["Phones", ring('<rect class="k" x="35" y="20" width="30" height="60" rx="6"/><rect class="w" x="39" y="28" width="22" height="40"/><circle class="w" cx="50" cy="74" r="2.6"/>', true)],
  38: ["Documents", board('<rect class="w" x="16" y="28" width="68" height="46" rx="5"/><circle class="b" cx="33" cy="45" r="6.5"/><path class="b" d="M22 65c0-8 4-11 11-11s11 3 11 11z"/><path class="line bl" stroke-width="4" d="M52 42h24M52 52h24M52 62h15"/>')],
  39: ["Walkers and cyclists", board('<path class="w" d="M50 13 90 84H10z"/>' + at(50, 57, 0.9, walker()) + '<path class="line kl" stroke-width="3.5" stroke-linecap="butt" d="M27 80h9M41 80h9M55 80h9M69 80h6"/>')],
  40: ["Knowing the signs", board('<circle class="w" cx="31" cy="32" r="15"/><circle class="line rl" stroke-width="5" cx="31" cy="32" r="11.5"/><path class="w" d="M69 16 86 46H52z"/><path class="line rl" stroke-width="4.5" d="M69 23 80 43H58z"/><path class="w" d="M23 56h16l11 11v8L39 86H23L12 75v-8z" transform="translate(0 -1)"/><path class="r" d="M24 59h14l9 9v6l-9 9H24l-9-9v-6z" transform="translate(0 -1)"/><rect class="w" x="55" y="56" width="28" height="28" rx="3"/><path class="b" d="M58 59h22v22H58z"/>')],
};

const svg = (inner) => `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${inner}</svg>`;

/** Short name for a regulation, for places where the legal title is too long. */
export const shortName = (number) => list[number][0];
export const signFor = (number) => svg(list[number][1]);
/** India's "no through road" board, for questions the rulebook doesn't answer. */
export const deadEnd = svg(board('<path class="w" d="M43 38h14v46H43z"/><path class="w" d="M20 17h60v22H20z"/><path class="r" d="M23 20h54v16H23z"/>'));
