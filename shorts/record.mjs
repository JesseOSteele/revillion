// Records a short vertical promo clip of the daily dive: node shorts/record.mjs <siteUrl> <outDir>
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [site = "http://localhost:8765/", out = "shorts/out"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const W = 540, H = 960;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: out, size: { width: W, height: H } } });
const pg = await ctx.newPage();
await pg.goto(site, { waitUntil: "domcontentloaded" });
await pg.waitForTimeout(2500);
const overlay = (id, html, css) => pg.evaluate(([id, html, css]) => { document.getElementById(id)?.remove(); const d = document.createElement("div"); d.id = id; d.innerHTML = html; d.style.cssText = "position:fixed;z-index:99999;left:0;right:0;text-align:center;pointer-events:none;font-family:'Pixelify Sans',ui-monospace,monospace;color:#fff;text-shadow:-3px 0 #ff4d5e,3px 0 #2fd8ff,0 4px 0 #0a1a33;" + css; document.body.appendChild(d); }, [id, html, css]);
const clear = (id) => pg.evaluate((id) => document.getElementById(id)?.remove(), id);
await pg.addStyleTag({ content: "#hb,#betatag{display:none!important}" });
const t0 = Date.now();                                                   // the clip starts here
const day = Math.floor(Date.now() / 864e5);
const HOOKS = [
  ["POV: YOU FOUND A GCSE", "REVISION GAME THAT SLAPS"],
  ["REVISION, BUT YOU'RE", "A SUBMARINE"],
  ["CAN YOU NAME THE", "RAREST ANSWER?"],
  ["REVISION YOU ACTUALLY", "WANT TO DO"],
  ["POV: REVISION THAT", "ISN'T BORING"],
  ["THE RAREST CORRECT", "ANSWER WINS"],
  ["NAME ANY... 25 SECONDS", "GO!"],
  ["OBVIOUS ANSWERS BARELY", "MOVE YOU. TRY THIS"],
];
const ENDS = ["CAN YOU GO DEEPER?", "BEAT MY DEPTH", "NEW DIVE EVERY DAY", "TRY TODAY'S DIVE"];
const [h1, h2] = HOOKS[day % HOOKS.length], endLine = ENDS[day % ENDS.length];
await overlay("hook", `<div style="font-size:2.1rem;line-height:1.15;padding:0 14px">${h1}<br>${h2}</div><div style="margin-top:14px;font-size:1rem;letter-spacing:.3em;color:#2fd8ff;text-shadow:none">FREE · GCSE · NEW DIVE DAILY</div>`, "top:0;bottom:0;padding-top:30vh;background:#050d1cd0;");
await pg.waitForTimeout(2600); await clear("hook");
await overlay("url", "revillion.uk", "top:10px;font-size:1.05rem;letter-spacing:.14em;opacity:.9;");
// Maths is never the first question: put a non-Maths question first (ask is a global function, so wrapping it works)
// One subject in the spotlight each week; Maths is never first (number answers make dull clips)
const FOCUS = ["Computer Science", "English Literature", "History", "Economics", "Science", "Spanish", "Geography", "English Language"][Math.floor(day / 7) % 8];
console.log("focus subject this week:", FOCUS);
await pg.evaluate((focus) => { const oa = ask; window.ask = function () { if (G && G.n === 0 && !G._clip) { G._clip = 1; const r = (i) => { const t = G.qs[i].t; return /Maths/.test(t) ? 2 : t.includes(focus) ? 0 : 1; }; G.ids = G.ids.map((i, k) => [i, k]).sort((a, b) => r(a[0]) - r(b[0]) || a[1] - b[1]).map((x) => x[0]); } return oa.apply(this, arguments); }; }, FOCUS);
await pg.click("#day");
const targets = [3, 5, 6];   // Schooler, Deep cut, One in a Revillion: the dive gets deeper every question
let first = "", firstSubject = "", firstCommon = "";
for (const target of targets) {
  await pg.waitForFunction(() => document.getElementById("in") && document.getElementById("cdn"), null, { timeout: 20000 });
  const info = await pg.evaluate((target) => { const q = G.qs[G.ids[G.n]]; const all = q.a.filter(x => !x.tc), nice = all.filter(x => x.name.length >= 5 && !/^[\d\s.\-+]+$/.test(x.name)), pool = nice.length ? nice : all; const a = [...pool].sort((x, y) => Math.abs(rankIdx(x.pts) - target) - Math.abs(rankIdx(y.pts) - target))[0]; return { name: a.name, p: q.p, t: q.t, common: [...all].sort((x, y) => x.pts - y.pts)[0].name }; }, target);
  console.log("q", info.t, info.name); if (!first) { first = info.p; firstSubject = info.t.replace(/\s*\(.*\)/, ""); firstCommon = info.common; }
  await overlay("cap", `<div style="font-size:1.05rem;letter-spacing:.08em">EVERYONE SAYS<br><span style="font-size:1.5rem;color:#ffd166">“${info.common.toUpperCase()}”</span></div>`, "bottom:150px;");
  await pg.waitForFunction(() => { const i = document.getElementById("in"), c = document.getElementById("cdn"); return i && c && !c.offsetParent; }, null, { timeout: 20000 });
  await pg.waitForTimeout(400);
  await pg.type("#in", info.name, { delay: 85 });
  await pg.waitForTimeout(500);
  await pg.press("#in", "Enter");
  await clear("cap");
  await pg.waitForFunction(() => document.getElementById("sinkans"), null, { timeout: 8000 }).catch(() => {});
  await pg.waitForFunction(() => !document.getElementById("sinkans"), null, { timeout: 15000 });
  await pg.waitForTimeout(1400);
  await pg.keyboard.press("Enter");
  await clear("cap");
}
const depth = await pg.evaluate(() => depthNow());
await overlay("end", `<div style="background:#050d1ce8;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:26vh"><div style="font-size:1.2rem;letter-spacing:.3em;color:#2fd8ff;text-shadow:none">I DIVED</div><div style="font-size:4.4rem;line-height:1.1">${depth}m</div><div style="margin-top:26px;font-size:1.7rem">${endLine}</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div></div>`, "inset:0;");
await pg.waitForTimeout(3800);
const secs = (Date.now() - t0) / 1000;
const video = pg.video();
await ctx.close(); await b.close();
const path = await video.path();
// short, varied titles and descriptions (picked by day, so no two days in a row match)
const pick = (arr, k = 0) => arr[(day + k) % arr.length];
const TITLES = [
  `How deep can you dive? 🤿`, `${firstSubject} revision, but it's a game`, `Name any ${firstSubject} thing. Go.`, `Everyone says "${firstCommon}". You?`,
  `This ${firstSubject} answer sank ${depth}m`, `I dived ${depth}m on ${firstSubject}`, `Revision, but you're a submarine`, `Can you beat ${depth}m?`,
  `GCSE ${firstSubject} in 25 seconds`, `The rarest answer wins`, `Bet you can't name this`, `Rarer answer = deeper dive`,
];
const INTROS = [
  `Today's question: ${first}`, `Can you name one? ${first}`, `${first}\nEveryone says "${firstCommon}". Be different.`, `Revision that feels like a game. ${first}`,
  `Name any... in 25 seconds. ${first}`, `${first}\nHow deep did I get? ${depth}m.`,
];
const OUTROS = [
  `The rarer your answer, the deeper you dive. Free, with a new dive every day: https://revillion.uk`, `Free GCSE revision game. Play today's dive at https://revillion.uk`,
  `New dive every day, free, no sign-up needed: https://revillion.uk`, `Try to beat ${depth}m at https://revillion.uk (free)`,
];
const TAGS = [["#GCSE", "#revision", "#shorts"], ["#GCSE", "#gcserevision", "#studytok", "#shorts"], ["#GCSE", "#studywithme", "#revisiontips", "#shorts"], ["#GCSE", "#examprep", "#quiz", "#shorts"], ["#GCSE", "#revision", "#ukstudents", "#shorts"]];
const title = pick(TITLES).slice(0, 60);
const tags = pick(TAGS, 2).join(" ");
const description = `${pick(INTROS, 1)}\n\n${pick(OUTROS, 3)}\n\n${tags}`;
writeFileSync(`${out}/meta.json`, JSON.stringify({ video: path, secs, depth, title, description, caption: description.replace(" #shorts", "") }, null, 1));
console.log("saved", path, secs.toFixed(1) + "s", depth + "m", "|", title);
