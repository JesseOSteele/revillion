// Shared by both clips: the browser, the captions, the sound cues and the day's look. DAY=12345 overrides the day for testing.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
export const day = Number(process.env.DAY) || Math.floor(Date.now() / 864e5);
export const pick = (arr, k = 0) => arr[(day + k) % arr.length];
export const ACCENT = pick(["#2fd8ff", "#ffd166", "#7dffb0", "#ff8ad8", "#ffa25c"]);
const TRACKS = ["surface", "sprint", "reef", "bubble", "sonar", "trench"];

export async function start(site, out, trackOffset) {
  mkdirSync(out, { recursive: true });
  const size = { width: 540, height: 960 };
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: out, size } });
  // previews where Google Fonts is blocked: LOCAL_FONTS=path/to/fonts.css
  if (process.env.LOCAL_FONTS) await ctx.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css", body: readFileSync(process.env.LOCAL_FONTS, "utf8") }));
  const pg = await ctx.newPage();
  const recStart = Date.now();                       // the recording starts with the page
  await pg.goto(site, { waitUntil: "domcontentloaded" });
  await pg.waitForTimeout(2500);
  await pg.addStyleTag({ content: `#hb,#betatag,#skip{display:none!important}
@keyframes clipPop{0%{transform:scale(.6);opacity:0}65%{transform:scale(1.07);opacity:1}100%{transform:scale(1)}}
@keyframes clipIn{from{transform:translateX(-110%)}to{transform:none}}
@keyframes clipBar{from{width:100%}to{width:0}}
.clipPop{animation:clipPop .32s ease-out both}.clipIn{animation:clipIn .3s cubic-bezier(.2,.9,.3,1.2) both}` });
  const overlay = (id, html, css) => pg.evaluate(([id, html, css]) => {
    document.getElementById(id)?.remove();
    const d = document.createElement("div"); d.id = id; d.innerHTML = html;
    d.style.cssText = "position:fixed;z-index:99999;left:0;right:0;text-align:center;pointer-events:none;font-family:'Pixelify Sans',ui-monospace,monospace;color:#fff;text-shadow:-3px 0 #ff4d5e,3px 0 #2fd8ff,0 4px 0 #0a1a33;" + css;
    document.body.appendChild(d);
  }, [id, html, css]);
  const clear = (id) => pg.evaluate((id) => document.getElementById(id)?.remove(), id);
  const t0 = Date.now();                              // the clip starts here
  const cues = [];
  const sfx = (name) => cues.push({ name, at: (Date.now() - t0) / 1000 });
  const small = `letter-spacing:.3em;color:${ACCENT};text-shadow:none`;
  const hook = async (a, b, ms, open) => {
    sfx("dive");
    await overlay("hook", `<div style="font-size:2.2rem;line-height:1.15;padding:0 14px">${a}<br><span class="clipPop" style="display:inline-block;color:${ACCENT}">${b}</span></div><div style="margin-top:16px;font-size:1rem;${small}">FREE · GCSE · NEW DIVE DAILY</div>`, "top:0;bottom:0;padding-top:30vh;background:#050d1cd0;");
    await (open || openDive)();   // the hook covers the game's 3 second countdown, so there is no dead air
    await pg.waitForTimeout(ms); await clear("hook");
    await overlay("url", "revillion.uk", "top:10px;font-size:1.05rem;letter-spacing:.14em;opacity:.9;");
  };
  // one subject in the spotlight each week; Maths is never first (number answers make dull clips)
  const FOCUS = ["Computer Science", "English Literature", "History", "Economics", "Science", "Spanish", "Geography", "English Language"][Math.floor(day / 7) % 8];
  console.log("focus subject this week:", FOCUS);
  const openDive = async () => {
    await pg.evaluate((focus) => { const oa = ask; window.ask = function () { if (G && G.n === 0 && !G._clip) { G._clip = 1; const r = (i) => { const t = G.qs[i].t; return /Maths/.test(t) ? 2 : t.includes(focus) ? 0 : 1; }; G.ids = G.ids.map((i, k) => [i, k]).sort((a, b) => r(a[0]) - r(b[0]) || a[1] - b[1]).map((x) => x[0]); } return oa.apply(this, arguments); }; }, FOCUS);
    await pg.click("#day");
  };
  const finish = async (meta) => {
    const secs = (Date.now() - t0) / 1000, video = pg.video();
    await ctx.close(); await browser.close();
    const path = await video.path();
    const track = TRACKS[(day + trackOffset) % TRACKS.length];
    writeFileSync(`${out}/meta.json`, JSON.stringify({ video: path, start: (t0 - recStart) / 1000, secs, track, cues, ...meta, caption: meta.description.replace(" #shorts", "") }, null, 1));
    console.log("saved", path, secs.toFixed(1) + "s", track, "|", meta.title);
  };
  return { pg, overlay, clear, hook, sfx, openDive, finish, small, focus: FOCUS };
}
