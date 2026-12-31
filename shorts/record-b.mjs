// Clip B, a quiz. Three formats take turns: ladder (common to rarest), pick (which is rarest?), beat (beat the obvious answer).
// Usage: node shorts/record-b.mjs <siteUrl> <outDir>     FORMAT=ladder|pick|beat overrides the day's format
import { start, pick, day } from "./common.mjs";
const [site = "http://localhost:8765/", out = "shorts/out-b"] = process.argv.slice(2);
const format = process.env.FORMAT || pick(["ladder", "pick", "beat"]);
const { pg, overlay, clear, hook, sfx, openDive, skip, finish, small } = await start(site, out, 3);

const HOOKS = {
  ladder: [["GCSE QUIZ:", "5 SECONDS TO THINK"], ["CAN YOU NAME", "ONE IN 5 SECONDS?"], ["QUICK QUIZ", "NO GOOGLING"], ["TRY THIS", "BEFORE YOU SCROLL"]],
  pick: [["WHICH ANSWER", "IS THE RAREST?"], ["A, B OR C?", "PICK THE RAREST"], ["ONE OF THESE IS", "ONE IN A REVILLION"], ["GUESS THE", "RAREST ONE"]],
  beat: [["EVERYONE SAYS THE", "SAME ANSWER..."], ["DON'T BE", "BASIC 🌊"], ["CAN YOU BEAT THE", "OBVIOUS ANSWER?"], ["TOO OBVIOUS.", "GO RARER"]],
};
const [h1, h2] = pick(HOOKS[format]);
await hook(h1, h2, 1800);
await openDive();
await pg.waitForFunction(() => document.getElementById("in") && document.getElementById("cdn"), null, { timeout: 20000 });
const info = await pg.evaluate(() => {
  const q = G.qs[G.ids[G.n]], all = q.a.filter(x => !x.tc), nice = all.filter(x => x.name.length >= 4 && x.name.length <= 26 && !/^[\d\s.\-+]+$/.test(x.name)), pool = nice.length >= 5 ? nice : all;
  const tiers = [20, 40, 60, 80, 100].map(t => { let c = pool.filter(a => a.pts === t); if (!c.length) c = all.filter(a => a.pts === t && a.name.length <= 40); return c.length ? c[Math.floor(Math.random() * c.length)] : null; });
  return { p: q.p, t: q.t, tiers: tiers.map((a) => a && { name: a.name, pts: a.pts }) };
});
console.log("q", format, info.t, info.tiers.map(a => a && a.name).join(" | "));
await pg.waitForTimeout(900);
await skip();
await pg.waitForFunction(() => { const c = document.getElementById("cdn"); return !c || !c.offsetParent; }, null, { timeout: 20000 });

const NAMES = { 20: ["PLANKTON", "#d3d8e0"], 40: ["SCHOOLER", "#8fd6ff"], 60: ["RARE CATCH", "#ff6b78"], 80: ["DEEP CUT", "#b58cf7"], 100: ["ONE IN A REVILLION", "#f3c24f"] };
const have = info.tiers.filter(Boolean);
const row = (a, label, big) => `<div class="clipIn" style="margin:10px 0;padding:10px 12px;background:#050d1cee;border:2px solid ${label ? NAMES[a.pts][1] : "#ffffff44"};text-shadow:none">${label ? `<span style="font-size:.8rem;letter-spacing:.2em;color:${NAMES[a.pts][1]}">${NAMES[a.pts][0]} · ${a.pts}</span><br>` : ""}<span style="font-size:${big ? "1.8rem" : "1.35rem"};color:${label ? NAMES[a.pts][1] : "#fff"}">${a.text || a.name.toUpperCase()}</span></div>`;
const add = (html) => pg.evaluate((h) => document.getElementById("rev").insertAdjacentHTML("beforeend", h), html);
const think = async (label) => {
  for (let n = 5; n >= 1; n--) {
    sfx("tick");
    await overlay("think", `<div style="font-size:1rem;${small}">${label}</div><div class="clipPop" style="font-size:5rem;line-height:1;margin-top:6px">${n}</div><div style="margin:8px 80px 0;height:8px"><div style="height:8px;background:${"#ffd166"};width:${n * 20}%;margin:0 auto"></div></div>`, format === "pick" ? "bottom:120px;" : "top:52%;");
    await pg.waitForTimeout(900);
  }
  await clear("think");
};
const reveal = async (list) => {
  for (const [i, a] of list.entries()) {
    const top = i === list.length - 1;
    await add(row(a, true, top)); sfx(top ? "rare" : "pop");
    await pg.waitForTimeout(top ? 2000 : 900);
  }
};
let ending;
if (format === "pick" && have.length >= 3) {
  const three = [have[0], have[Math.floor(have.length / 2)], have[have.length - 1]];
  const order = [[1, 2, 0], [2, 0, 1], [0, 2, 1], [1, 0, 2]][day % 4].map((i) => three[i]);
  await overlay("rev", "", "top:34%;padding:0 30px;");
  for (const [i, a] of order.entries()) { await add(row({ ...a, text: `${"ABC"[i]}. ${a.name.toUpperCase()}` }, false)); sfx("pop"); await pg.waitForTimeout(550); }
  await think("WHICH IS RAREST?");
  await overlay("rev", "", "top:34%;padding:0 30px;");
  await reveal(three.map((a) => ({ ...a, text: `${"ABC"[order.indexOf(a)]}. ${a.name.toUpperCase()}` })));
  ending = ["DID YOU PICK<br>THE RIGHT ONE?", "COMMENT<br>A, B OR C"];
} else if (format === "beat" && have.length >= 3) {
  await overlay("rev", row({ ...have[0], text: `“${have[0].name.toUpperCase()}”` }, true), "top:34%;padding:0 30px;");
  sfx("pop"); await pg.waitForTimeout(900);
  await think("NAME SOMETHING RARER");
  await reveal(have.slice(1).slice(-3));
  ending = ["DID YOU BEAT<br>THE OBVIOUS?", "COMMENT YOUR<br>RAREST ONE"];
} else {
  await think("THINK OF AN ANSWER");
  await overlay("rev", "", "top:30%;padding:0 20px;");
  await reveal(have);
  ending = ["HOW MANY DID<br>YOU GET?", "DID YOU NAME<br>THE RAREST?", "COMMENT YOUR<br>ANSWER"];
}
await pg.waitForTimeout(400);
await clear("rev");
await overlay("end", `<div style="background:#050d1ce8;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:28vh"><div class="clipPop" style="font-size:1.8rem;line-height:1.2">${pick(ending, 1)}</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div><div style="margin-top:10px;font-size:.9rem;${small}">NEW DIVE EVERY DAY</div></div>`, "inset:0;");
await pg.waitForTimeout(2600);

const subject = info.t.replace(/\s*\(.*\)/, "");
const TITLES = {
  ladder: [`Can you name one? ${subject} quiz`, `GCSE ${subject} quiz: 5 seconds`, `Think fast: ${subject}`, `Pause and try this quiz`],
  pick: [`Which is rarest? ${subject}`, `A, B or C? GCSE ${subject}`, `Guess the rarest answer 🧠`],
  beat: [`Beat the obvious answer: ${subject}`, `Everyone says this. You?`, `Go rarer: GCSE ${subject}`],
};
const INTROS = {
  ladder: `${info.p}\nThink of an answer, then see how rare yours is.`,
  pick: `${info.p}\nWhich of the three is the rarest? Comment A, B or C.`,
  beat: `${info.p}\nBeat the obvious answer and comment yours.`,
};
const OUTROS = [`Play the daily dive free: https://revillion.uk`, `New questions every day, free: https://revillion.uk`, `Try the full dive at https://revillion.uk (free, no sign-up)`];
const TAGS = [["#GCSE", "#quiz", "#revision", "#shorts"], ["#GCSE", "#gcserevision", "#examprep", "#shorts"], ["#GCSE", "#studytok", "#quiztime", "#shorts"]];
await finish({ format, title: pick(TITLES[format], 1).slice(0, 60), description: `${INTROS[format]}\n\n${pick(OUTROS, 1)}\n\n${pick(TAGS, 2).join(" ")}` });
