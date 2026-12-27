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
await overlay("hook", `<div style="font-size:2.3rem;line-height:1.1">CAN YOU NAME THE<br>RAREST ANSWER?</div><div style="margin-top:12px;font-size:1rem;letter-spacing:.3em;color:#2fd8ff;text-shadow:none">FREE GCSE REVISION</div>`, "top:0;bottom:0;padding-top:30vh;background:#050d1cd0;");
await pg.waitForTimeout(2600); await clear("hook");
await overlay("url", "revillion.uk", "top:10px;font-size:1.05rem;letter-spacing:.14em;opacity:.9;");
await pg.click("#day");
const targets = [3, 5, 6];   // Schooler, Deep cut, One in a Revillion: the dive gets deeper every question
let first = "";
for (const target of targets) {
  await pg.waitForFunction(() => { const i = document.getElementById("in"), c = document.getElementById("cdn"); return i && c && !c.offsetParent; }, null, { timeout: 20000 });
  await pg.waitForTimeout(400);
  const info = await pg.evaluate((target) => { const q = G.qs[G.ids[G.n]]; const all = q.a.filter(x => !x.tc), nice = all.filter(x => x.name.length >= 5 && !/^[\d\s.\-+]+$/.test(x.name)), pool = nice.length ? nice : all; const a = [...pool].sort((x, y) => Math.abs(rankIdx(x.pts) - target) - Math.abs(rankIdx(y.pts) - target))[0]; return { name: a.name, p: q.p, t: q.t }; }, target);
  console.log("q", info.t, info.name); if (!first) first = info.p;
  await pg.type("#in", info.name, { delay: 85 });
  await pg.waitForTimeout(500);
  await pg.press("#in", "Enter");
  await pg.waitForFunction(() => document.getElementById("sinkans"), null, { timeout: 8000 }).catch(() => {});
  await pg.waitForFunction(() => !document.getElementById("sinkans"), null, { timeout: 15000 });
  await pg.waitForTimeout(1400);
  await pg.keyboard.press("Enter");
}
const depth = await pg.evaluate(() => depthNow());
await overlay("end", `<div style="background:#050d1ce8;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:26vh"><div style="font-size:1.2rem;letter-spacing:.3em;color:#2fd8ff;text-shadow:none">I DIVED</div><div style="font-size:4.4rem;line-height:1.1">${depth}m</div><div style="margin-top:26px;font-size:1.7rem">CAN YOU GO DEEPER?</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div></div>`, "inset:0;");
await pg.waitForTimeout(3800);
const secs = (Date.now() - t0) / 1000;
const video = pg.video();
await ctx.close(); await b.close();
const path = await video.path();
const title = (first.replace(/\.$/, "") + " (GCSE revision game) #shorts").slice(0, 100);
writeFileSync(`${out}/meta.json`, JSON.stringify({ video: path, secs, depth, title, description: `${first}\n\nA free daily GCSE revision game: name any... in 25 seconds, and the rarer your answer, the deeper you dive. Play today's dive at https://revillion.uk\n\n#GCSE #revision #gcserevision #studywithme #shorts` }, null, 1));
console.log("saved", path, secs.toFixed(1) + "s", depth + "m");
