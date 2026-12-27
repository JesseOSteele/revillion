// Clip B, the quiz clip: shows a question, gives you 5 seconds to think, then reveals answers from common to rarest.
// Usage: node shorts/record-b.mjs <siteUrl> <outDir>
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [site = "http://localhost:8765/", out = "shorts/out-b"] = process.argv.slice(2);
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
const day = Math.floor(Date.now() / 864e5), pick = (arr, k = 0) => arr[(day + k) % arr.length];
const HOOKS = [["GCSE QUIZ:", "5 SECONDS TO THINK"], ["CAN YOU NAME", "ONE IN 5 SECONDS?"], ["QUICK QUIZ", "NO GOOGLING"], ["HOW MANY CAN YOU", "NAME? PAUSE AND TRY"], ["GCSE REVISION", "IN 20 SECONDS"], ["TRY THIS", "BEFORE YOU SCROLL"]];
const [h1, h2] = pick(HOOKS);
const t0 = Date.now();
await overlay("hook", `<div style="font-size:2.2rem;line-height:1.15;padding:0 14px">${h1}<br>${h2}</div><div style="margin-top:14px;font-size:1rem;letter-spacing:.3em;color:#2fd8ff;text-shadow:none">FREE · GCSE · NEW DIVE DAILY</div>`, "top:0;bottom:0;padding-top:30vh;background:#050d1cd0;");
await pg.waitForTimeout(2200); await clear("hook");
await overlay("url", "revillion.uk", "top:10px;font-size:1.05rem;letter-spacing:.14em;opacity:.9;");
// a non-Maths question first (ask is a global function, so wrapping it works)
// One subject in the spotlight each week; Maths is never first (number answers make dull clips)
const FOCUS = ["Computer Science", "English Literature", "History", "Economics", "Science", "Spanish", "Geography", "English Language"][Math.floor(day / 7) % 8];
console.log("focus subject this week:", FOCUS);
await pg.evaluate((focus) => { const oa = ask; window.ask = function () { if (G && G.n === 0 && !G._clip) { G._clip = 1; const r = (i) => { const t = G.qs[i].t; return /Maths/.test(t) ? 2 : t.includes(focus) ? 0 : 1; }; G.ids = G.ids.map((i, k) => [i, k]).sort((a, b) => r(a[0]) - r(b[0]) || a[1] - b[1]).map((x) => x[0]); } return oa.apply(this, arguments); }; }, FOCUS);
await pg.click("#day");
await pg.waitForFunction(() => document.getElementById("in") && document.getElementById("cdn"), null, { timeout: 20000 });
const info = await pg.evaluate(() => {
  const q = G.qs[G.ids[G.n]], all = q.a.filter(x => !x.tc), nice = all.filter(x => x.name.length >= 4 && x.name.length <= 26 && !/^[\d\s.\-+]+$/.test(x.name)), pool = nice.length >= 5 ? nice : all;
  const tiers = [20, 40, 60, 80, 100].map(t => { let c = pool.filter(a => a.pts === t); if (!c.length) c = all.filter(a => a.pts === t && a.name.length <= 40); return c.length ? c[Math.floor(Math.random() * c.length)] : null; });
  return { p: q.p, t: q.t, tiers: tiers.map((a, i) => a && { name: a.name, pts: a.pts }) };
});
console.log("q", info.t, info.tiers.map(a => a && a.name).join(" | "));
await pg.waitForFunction(() => { const c = document.getElementById("cdn"); return !c || !c.offsetParent; }, null, { timeout: 20000 });
// the think pause
for (let n = 5; n >= 1; n--) {
  await overlay("think", `<div style="font-size:1rem;letter-spacing:.2em;color:#2fd8ff;text-shadow:none">THINK OF AN ANSWER</div><div style="font-size:5.5rem;line-height:1;margin-top:6px">${n}</div>`, "top:46%;");
  await pg.waitForTimeout(1000);
}
await clear("think");
// the reveal: common to rarest
const NAMES = ["PLANKTON", "SCHOOLER", "RARE CATCH", "DEEP CUT", "ONE IN A REVILLION"], COL = ["#d3d8e0", "#8fd6ff", "#ff6b78", "#b58cf7", "#f3c24f"];
await overlay("rev", "", "top:36%;padding:0 20px;");
let rows = "";
for (let i = 0; i < 5; i++) {
  const a = info.tiers[i]; if (!a) continue;
  rows += `<div style="margin:10px 0;padding:10px 12px;background:#050d1cdd;border:1px solid ${COL[i]}55;text-shadow:none"><span style="font-size:.8rem;letter-spacing:.2em;color:${COL[i]}">${NAMES[i]} · ${a.pts}</span><br><span style="font-size:${i === 4 ? "1.8rem" : "1.35rem"};color:${COL[i]}">${a.name.toUpperCase()}</span></div>`;
  await pg.evaluate((h) => { document.getElementById("rev").innerHTML = h; }, rows);
  await pg.waitForTimeout(i === 4 ? 2200 : 1300);
}
await pg.waitForTimeout(400);
await clear("rev");
await overlay("end", `<div style="background:#050d1ce8;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:28vh"><div style="font-size:1.8rem;line-height:1.2">${pick(["HOW MANY DID<br>YOU GET?", "DID YOU NAME<br>THE RAREST?", "COMMENT YOUR<br>ANSWER"], 1)}</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div><div style="margin-top:10px;font-size:.9rem;letter-spacing:.2em;color:#2fd8ff;text-shadow:none">NEW DIVE EVERY DAY</div></div>`, "inset:0;");
await pg.waitForTimeout(3000);
const secs = (Date.now() - t0) / 1000;
const video = pg.video();
await ctx.close(); await b.close();
const path = await video.path();
const subject = info.t.replace(/\s*\(.*\)/, "");
const TITLES = [`Can you name one? ${subject} quiz`, `GCSE ${subject} quiz: 5 seconds`, `Think fast: ${subject}`, `Quick GCSE quiz 🧠`, `Name any... (${subject})`, `How many can you name?`, `Pause and try this quiz`];
const INTROS = [`${info.p}\nThink of an answer, then see how rare yours is.`, `Quiz time! ${info.p}`, `${info.p}\nCommon answers score low, rare ones score high. Where does yours land?`];
const OUTROS = [`Play the daily dive free: https://revillion.uk`, `New questions every day, free: https://revillion.uk`, `Try the full dive at https://revillion.uk (free, no sign-up)`];
const TAGS = [["#GCSE", "#quiz", "#revision", "#shorts"], ["#GCSE", "#gcserevision", "#examprep", "#shorts"], ["#GCSE", "#studytok", "#quiztime", "#shorts"]];
const title = pick(TITLES, 1).slice(0, 60), description = `${pick(INTROS, 2)}\n\n${pick(OUTROS, 1)}\n\n${pick(TAGS, 2).join(" ")}`;
writeFileSync(`${out}/meta.json`, JSON.stringify({ video: path, secs, title, description, caption: description.replace(" #shorts", "") }, null, 1));
console.log("saved", path, secs.toFixed(1) + "s |", title);
