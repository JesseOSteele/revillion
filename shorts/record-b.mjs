// Clip B, a quiz. Ten formats take turns (see FORMATS). Usage: node shorts/record-b.mjs <siteUrl> <outDir>    FORMAT=name overrides the day's format
import { readFileSync } from "node:fs";
import { start, pick, day } from "./common.mjs";
const [site = "http://localhost:8765/", out = "shorts/out-b"] = process.argv.slice(2);
const ORDER = ["ladder", "pick", "mystery", "beat", "higher", "vowels", "letter", "rapid", "anagram", "rank"];
if (readFileSync("index.html", "utf8").includes("function arenaOn")) { ORDER.splice(3, 0, "party"); ORDER.splice(8, 0, "partyturn"); }   // only once Fish frenzy is on the live site
ORDER.splice(5, 0, "race");
let format = process.env.FORMAT || pick(ORDER);
if (format === "race") { await import("./record-r.mjs"); process.exit(0); }
if (format.startsWith("party")) { await import("./record-p.mjs"); process.exit(0); }
const { pg, overlay, clear, hook, sfx, openDive, finish, small } = await start(site, out, 3);

const NAMES = { 20: ["PLANKTON", "#d3d8e0"], 40: ["SCHOOLER", "#8fd6ff"], 60: ["RARE CATCH", "#ff6b78"], 80: ["DEEP CUT", "#b58cf7"], 100: ["ONE IN A REVILLION", "#f3c24f"] };
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const up = (s) => s.toUpperCase();
const plain = (a) => /^[A-Za-z][A-Za-z ]+$/.test(a.name);                       // safe for word puzzles
const vowelless = (w) => up(w).replace(/[AEIOU]/g, "_");
const scramble = (w) => up(w).split(" ").map((p) => { let s = p; for (let i = 0; i < 12 && s === p; i++) s = shuffle([...p]).join(""); return s; }).join(" ");

// which formats can this question support?
const HOOKS = {
  ladder: [["GCSE QUIZ:", "5 SECONDS TO THINK"], ["CAN YOU NAME", "ONE IN 5 SECONDS?"], ["QUICK QUIZ", "NO GOOGLING"], ["TRY THIS", "BEFORE YOU SCROLL"]],
  pick: [["WHICH ANSWER", "IS THE RAREST?"], ["A, B OR C?", "PICK THE RAREST"], ["ONE OF THESE IS", "ONE IN A REVILLION"]],
  mystery: [["GUESS THE", "HIDDEN ANSWER"], ["CAN YOU SOLVE IT", "BEFORE THE END?"], ["LETTERS APPEAR.", "SHOUT WHEN YOU KNOW"]],
  beat: [["EVERYONE SAYS THE", "SAME ANSWER..."], ["DON'T BE", "BASIC 🌊"], ["TOO OBVIOUS.", "GO RARER"]],
  higher: [["WHICH IS", "RARER?"], ["TOP OR BOTTOM?", "YOU CHOOSE"], ["ONE IS WAY", "RARER. WHICH?"]],
  vowels: [["WHO STOLE", "THE VOWELS? 🕵️"], ["NO VOWELS.", "CAN YOU READ IT?"], ["FILL IN", "THE GAPS"]],
  letter: [["ONE LETTER.", "ONE ANSWER."], ["THINK FAST:", "FIRST LETTER GIVEN"], ["YOU GET", "ONE CLUE"]],
  rapid: [["ALL OF THESE", "COUNT. REALLY."], ["HOW MANY OF THESE", "DID YOU KNOW?"], ["REVISION", "SPEEDRUN ⚡"]],
  anagram: [["UNSCRAMBLE", "THIS ANSWER"], ["ANAGRAM TIME", "5 SECONDS"], ["THE LETTERS ARE", "ALL MIXED UP"]],
  rank: [["HOW RARE IS", "THIS ANSWER?"], ["GUESS THE", "RANK"], ["PLANKTON OR", "ONE IN A REVILLION?"]],
};

// the question is chosen before the hook text, so formats that don't suit it can fall back
const [h1, h2] = pick(HOOKS[format]);
await hook(h1, h2, 2400);
await pg.waitForFunction(() => document.getElementById("in") && document.getElementById("cdn"), null, { timeout: 20000 });
const q = await pg.evaluate(() => { const q = G.qs[G.ids[G.n]]; return { p: q.p, t: q.t, a: q.a.filter((x) => !x.tc && x.name.length <= 30 && !/^[\d\s.\-+]+$/.test(x.name)).map((x) => ({ name: x.name, pts: x.pts })) }; });
await pg.waitForFunction(() => { const c = document.getElementById("cdn"); return !c || !c.offsetParent; }, null, { timeout: 20000 });
const top = await pg.evaluate(() => Math.round(document.querySelector(".qcard").getBoundingClientRect().bottom) + 14);

const tier = (p, list = q.a) => shuffle(list.filter((a) => a.pts === p))[0];
const tiers = [20, 40, 60, 80, 100].map((p) => tier(p)).filter(Boolean);
const words = shuffle(q.a.filter((a) => plain(a) && a.name.length >= 5 && a.name.length <= 16 && a.pts >= 40 && a.pts <= 80));
const byLetter = {}; for (const a of q.a) (byLetter[up(a.name[0])] ||= []).push(a);
const letters = shuffle(Object.entries(byLetter).filter(([, l]) => l.length >= 3));
const can = { pick: tiers.length >= 3, beat: tiers.length >= 3, higher: tiers.length >= 2, mystery: words.length > 0, vowels: words.length >= 2, anagram: words.length > 0, letter: letters.length > 0, rapid: q.a.length >= 10, rank: tiers.length >= 3, ladder: true };
if (!can[format]) { console.log(format, "doesn't suit this question, using ladder"); format = "ladder"; }
console.log("q", format, q.t, "|", q.p);

// everything sits in one box under the question card; it shrinks itself if it would run into the answer bar
await overlay("rev", "", `top:${top}px;padding:0 26px;`);
const fit = () => pg.evaluate(() => { const r = document.getElementById("rev"); r.style.zoom = 1; const room = 860 - r.getBoundingClientRect().top, h = r.scrollHeight; if (h > room) r.style.zoom = Math.max(0.6, room / h); });
const set = async (html) => { await pg.evaluate((h) => { document.getElementById("rev").innerHTML = h; }, html); await fit(); };
const add = async (html) => { await pg.evaluate((h) => document.getElementById("rev").insertAdjacentHTML("beforeend", h), html); await fit(); };
const wait = (ms) => pg.waitForTimeout(ms);
const card = (inner, colour = "#ffffff44", cls = "clipIn") => `<div class="${cls}" style="margin:8px 0;padding:9px 12px;background:#050d1cee;border:2px solid ${colour};text-shadow:none">${inner}</div>`;
const row = (a, { label = true, big = false, text } = {}) => { const [n, c] = NAMES[a.pts]; return card(`${label ? `<span style="font-size:.8rem;letter-spacing:.2em;color:${c}">${n} · ${a.pts}</span><br>` : ""}<span style="font-size:${big ? "1.8rem" : "1.35rem"};color:${label ? c : "#fff"}">${text || up(a.name)}</span>`, label ? c : "#ffffff44"); };
const heading = (t) => `<div style="margin:6px 0;padding:4px;background:#050d1cd8;font-size:.95rem;${small}">${t}</div>`;
const think = async (label, secs = 5, tick) => {
  await add(`<div id="think" style="margin-top:8px;padding:6px 0 14px;background:#050d1cd8">${heading(label)}<div id="num" style="font-size:4.4rem;line-height:1"></div><div style="margin:6px 40px 0;height:8px"><div id="bar" style="height:8px;background:#ffd166;margin:0 auto;animation:clipBar ${secs * 0.9}s linear both"></div></div></div>`);
  for (let n = secs; n >= 1; n--) {
    sfx("tick");
    await pg.evaluate((n) => { const e = document.getElementById("num"); e.textContent = n; e.classList.remove("clipPop"); void e.offsetWidth; e.classList.add("clipPop"); }, n);
    if (tick) await tick(secs - n);
    await wait(900);
  }
  await clear("think");
};
const reveal = async (list, gap = 900) => {
  for (const [i, a] of list.entries()) { const last = i === list.length - 1; await add(row(a, { big: last })); sfx(last ? "rare" : "pop"); await wait(last ? 2000 : gap); }
};

let ending, intro, titles;
const subject = q.t.replace(/\s*\(.*\)/, "");
if (format === "pick") {
  const three = [tiers[0], tiers[Math.floor(tiers.length / 2)], tiers[tiers.length - 1]], order = shuffle(three);
  const tag = (a) => `${"ABC"[order.indexOf(a)]}. ${up(a.name)}`;
  for (const a of order) { await add(row(a, { label: false, text: tag(a) })); sfx("pop"); await wait(500); }
  await think("WHICH IS RAREST?");
  await set("");
  for (const [i, a] of three.entries()) { await add(row(a, { big: i === 2, text: tag(a) })); sfx(i === 2 ? "rare" : "pop"); await wait(i === 2 ? 2000 : 900); }
  ending = ["DID YOU PICK<br>THE RIGHT ONE?", "COMMENT<br>A, B OR C"];
  intro = "Which of the three is the rarest? Comment A, B or C."; titles = [`Which is rarest? ${subject}`, `A, B or C? GCSE ${subject}`];
} else if (format === "beat") {
  await add(row(tiers[0], { big: true, text: `“${up(tiers[0].name)}”` })); sfx("pop"); await wait(800);
  await think("NAME SOMETHING RARER");
  await reveal(tiers.slice(1).slice(-3));
  ending = ["DID YOU BEAT<br>THE OBVIOUS?", "COMMENT YOUR<br>RAREST ONE"];
  intro = "Beat the obvious answer and comment yours."; titles = [`Beat the obvious answer: ${subject}`, `Everyone says this. You?`];
} else if (format === "higher") {
  const low = tiers[0], high = tiers[tiers.length - 1], two = shuffle([low, high]);
  await add(row(two[0], { label: false, big: true })); sfx("pop"); await wait(500);
  await add(heading("OR")); await add(row(two[1], { label: false, big: true })); sfx("pop"); await wait(500);
  await think("WHICH IS RARER?");
  await set("");
  for (const a of two) await add(card(`<span style="font-size:.8rem;letter-spacing:.2em;color:${NAMES[a.pts][1]}">${NAMES[a.pts][0]} · ${a.pts}</span><br><span style="font-size:1.6rem;color:${NAMES[a.pts][1]}">${up(a.name)}</span>${a === high ? '<br><span class="clipPop" style="display:inline-block;margin-top:6px;font-size:1.1rem;color:#7dffb0">✔ THE RARER ONE</span>' : ""}`, NAMES[a.pts][1], "clipPop"));
  sfx("rare"); await wait(2400);
  ending = ["DID YOU GET IT?", "TOP OR BOTTOM?<br>BE HONEST"];
  intro = "Which answer is rarer?"; titles = [`Which is rarer? ${subject}`, `Top or bottom? GCSE ${subject}`];
} else if (format === "mystery") {
  const a = words[0], w = up(a.name), hide = shuffle([...w].map((c, i) => (c === " " ? -1 : i)).filter((i) => i >= 0));
  const open = new Set(), show = () => [...w].map((c, i) => (c === " " ? "&nbsp;&nbsp;" : open.has(i) ? c : "_")).join(" ");
  await add(card(`<div id="word" style="font-size:1.7rem;line-height:1.6;letter-spacing:.04em">${show()}</div>`)); sfx("pop");
  await think("GUESS THE ANSWER", 6, async (k) => { const n = Math.round((w.replace(/ /g, "").length - 2) * (k / 6)); while (open.size < n) open.add(hide[open.size]); await pg.evaluate((h) => { document.getElementById("word").innerHTML = h; }, show()); await fit(); });
  await set(""); await add(row(a, { big: true })); sfx("rare"); await wait(2400);
  ending = ["DID YOU GET IT<br>BEFORE THE END?", "HOW FAST<br>WERE YOU?"];
  intro = "Guess the hidden answer before the letters fill in."; titles = [`Guess the hidden answer: ${subject}`, `Can you solve it? ${subject}`];
} else if (format === "vowels" || format === "anagram") {
  const list = (format === "vowels" ? words.slice(0, 3) : words.slice(0, 1)).sort((x, y) => x.pts - y.pts), hidden = format === "vowels" ? list.map((a) => vowelless(a.name).split("").join(" ").replace(/   /g, " &nbsp; ")) : list.map((a) => scramble(a.name));
  for (const [i] of list.entries()) { await add(card(`<span style="font-size:${format === "vowels" ? "1.25rem" : "1.9rem"};letter-spacing:.08em">${hidden[i]}</span>`)); sfx("pop"); await wait(400); }
  await think(format === "vowels" ? "WHAT ARE THEY?" : "UNSCRAMBLE IT", format === "vowels" ? 6 : 5);
  await set(""); await reveal(list, 800);
  ending = format === "vowels" ? ["HOW MANY<br>DID YOU GET?", "FULL MARKS?"] : ["DID YOU<br>UNSCRAMBLE IT?", "COMMENT<br>IF YOU GOT IT"];
  intro = format === "vowels" ? "The vowels are missing. How many can you work out?" : "Unscramble the answer."; titles = format === "vowels" ? [`Missing vowels: ${subject}`, `Where did the vowels go? 🕵️`] : [`Anagram: GCSE ${subject}`, `Unscramble this ${subject} answer`];
} else if (format === "letter") {
  const [L, l] = letters[0], list = shuffle(l).slice(0, 4).sort((a, b) => a.pts - b.pts);
  await add(card(`<div style="font-size:.9rem;${small}">STARTS WITH</div><div class="clipPop" style="font-size:5rem;line-height:1.1;color:#ffd166">${L}</div>`, "#ffd166", "clipPop")); sfx("pop"); await wait(600);
  await think("NAME ONE", 5);
  await set(heading(`ANSWERS STARTING WITH ${L}`)); await reveal(list);
  ending = ["DID YOU GET<br>ONE?", "COMMENT YOURS"];
  intro = `Name one starting with ${L}.`; titles = [`Name one starting with ${L}: ${subject}`, `One letter clue: ${subject}`];
} else if (format === "rapid") {
  const list = [20, 40, 60, 80, 100].flatMap((p) => shuffle(q.a.filter((a) => a.pts === p && a.name.length <= 18)).slice(0, p === 100 ? 2 : 3)).slice(0, 14);
  await add(`<div id="grid" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center"></div>`);
  for (const a of list) { const c = NAMES[a.pts][1]; await pg.evaluate((h) => document.getElementById("grid").insertAdjacentHTML("beforeend", h), `<span class="clipPop" style="padding:8px 11px;background:#050d1cee;border:2px solid ${c};color:${c};text-shadow:none;font-size:${a.pts === 100 ? "1.45rem" : "1.1rem"}">${up(a.name)}</span>`); await fit(); sfx(a.pts === 100 ? "rare" : "pop"); await wait(a.pts >= 80 ? 850 : 480); }
  await add(heading("THE BRIGHTER THE COLOUR, THE RARER")); await wait(2200);
  ending = ["WHICH ONES<br>WERE NEW TO YOU?", "SAVE THIS FOR<br>REVISION 📌"];
  intro = "All of these count. Save it for revision."; titles = [`${list.length} answers in 10 seconds: ${subject}`, `All of these count: ${subject}`];
} else if (format === "rank") {
  const a = tiers[1 + Math.floor(Math.random() * (tiers.length - 1))];
  await add(card(`<span style="font-size:1.8rem">“${up(a.name)}”</span>`, "#ffffff88", "clipPop")); sfx("pop");
  const ranks = [20, 40, 60, 80, 100];
  for (const p of ranks) await add(`<div id="r${p}" class="clipIn" style="margin:5px 40px;padding:5px;border:2px solid ${NAMES[p][1]}66;color:${NAMES[p][1]};background:#050d1cdd;text-shadow:none;font-size:1rem">${NAMES[p][0]}</div>`);
  await think("HOW RARE IS IT?", 4);
  await pg.evaluate((pts) => { for (const p of [20, 40, 60, 80, 100]) { const e = document.getElementById("r" + p); if (p === pts) { e.style.background = e.style.color; e.style.borderColor = "#fff"; e.innerHTML = `<b style="color:#050d1c">${e.textContent} · ${p}</b>`; e.className = "clipPop"; } else e.style.opacity = 0.25; } }, a.pts);
  sfx("rare"); await wait(2400);
  ending = ["DID YOU<br>GUESS RIGHT?", "WHAT WOULD<br>YOU HAVE SAID?"];
  intro = `How rare is “${a.name}”?`; titles = [`How rare is this answer? ${subject}`, `Guess the rank: ${subject}`];
} else {
  await think("THINK OF AN ANSWER");
  await reveal(tiers);
  ending = ["HOW MANY DID<br>YOU GET?", "DID YOU NAME<br>THE RAREST?", "COMMENT YOUR<br>ANSWER"];
  intro = "Think of an answer, then see how rare yours is."; titles = [`Can you name one? ${subject} quiz`, `GCSE ${subject} quiz: 5 seconds`, `Think fast: ${subject}`];
}
await wait(400);
await clear("rev");
await overlay("end", `<div style="background:#050d1ce8;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:28vh"><div class="clipPop" style="font-size:1.8rem;line-height:1.2">${pick(ending, 1)}</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div><div style="margin-top:10px;font-size:.9rem;${small}">NEW DIVE EVERY DAY</div></div>`, "inset:0;");
await wait(2600);

const OUTROS = [`Play the daily dive free: https://revillion.uk`, `New questions every day, free: https://revillion.uk`, `Try the full dive at https://revillion.uk (free, no sign-up)`];
const TAGS = [["#GCSE", "#quiz", "#revision", "#shorts"], ["#GCSE", "#gcserevision", "#examprep", "#shorts"], ["#GCSE", "#studytok", "#quiztime", "#shorts"]];
await finish({ format, title: pick(titles, 1).slice(0, 60), description: `${q.p}\n${intro}\n\n${pick(OUTROS, 1)}\n\n${pick(TAGS, 2).join(" ")}` });
