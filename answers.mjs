// Builds the public "yesterday's answers" pages (answers/YYYY-MM-DD.html and answers/index.html) and the sitemap.
// Today's and tomorrow's dives are archived but NOT published until the day is over, so nobody sees the answers early.
// Run: node answers.mjs   (the daily workflow does this after the questions are made)
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from "node:fs";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const today = process.env.TODAY || new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
mkdirSync("answers/data", { recursive: true });
for (const f of ["daily.json", "daily-next.json"]) {   // keep a copy of every day we have seen
  if (!existsSync(f)) continue;
  const d = JSON.parse(readFileSync(f, "utf8"));
  if (d.date && Array.isArray(d.questions) && d.questions.length && !existsSync(`answers/data/${d.date}.json`)) writeFileSync(`answers/data/${d.date}.json`, JSON.stringify({ date: d.date, questions: d.questions }));
}
const days = readdirSync("answers/data").map((f) => f.replace(".json", "")).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d) && d < today).sort().reverse();
const RANKS = { 20: ["Plankton", "#d3d8e0"], 30: ["Too clever", "#9be7c4"], 40: ["Schooler", "#8fd6ff"], 60: ["Rare catch", "#ff6b78"], 80: ["Deep cut", "#b58cf7"], 100: ["One in a Revillion", "#f3c24f"] };
const nice = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const css = `body{margin:0;background:#0a1424;color:#e4e6ff;font:16px/1.6 system-ui,sans-serif}main{max-width:700px;margin:0 auto;padding:28px 18px 60px}h1{font:700 1.6rem ui-monospace,monospace;color:#fff;text-shadow:-2px 0 #ff4d5e,2px 0 #2fd8ff;margin:0 0 .3em}h2{font:700 1rem ui-monospace,monospace;color:#fff;margin:1.8em 0 .2em}.m{color:#9fb0d0;font-size:.85rem}.s{font:700 .75rem ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#2fd8ff}a{color:#8fd6ff}.play{display:inline-block;margin:.8em 0;padding:12px 22px;background:#ff5c8a;color:#fff;font:700 1rem ui-monospace,monospace;text-decoration:none}.t{margin:.35em 0}.t b{font:700 .75rem ui-monospace,monospace;letter-spacing:.1em}`;
const head = (title, desc, url) => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="https://revillion.uk/${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="https://revillion.uk/og.png"><style>${css}</style><script>if(location.hostname==="revillion.uk"&&!location.pathname.startsWith("/beta")){const s=document.createElement("script");s.async=true;s.src="https://gc.zgo.at/count.js";s.dataset.goatcounter="https://revillion.goatcounter.com/count";document.head.appendChild(s);}</script></head><body><main>`;
const foot = `<p class="m" style="margin-top:2.5em">Questions and answers are AI-assisted and checked against the specification, but always check your own notes and spec. Revillion is an original game and is not affiliated with any exam board.</p><p><a href="/">Play today's dive</a> · <a href="/answers/">All answers</a> · <a href="/subjects.html">Topics covered</a> · <a href="/privacy.html">Privacy</a></p></main></body></html>`;
for (const f of readdirSync("answers")) if (/^\d{4}-\d\d-\d\d\.html$/.test(f) && !days.includes(f.slice(0, 10))) unlinkSync("answers/" + f);   // never leave a page for a day that is not over
for (const day of days) {
  const d = JSON.parse(readFileSync(`answers/data/${day}.json`, "utf8"));
  let h = head(`GCSE revision questions and answers: ${nice(day)} | Revillion`, `Every answer to the Revillion daily dive of ${nice(day)}, sorted from the most common to the rarest. Free GCSE revision.`, `answers/${day}.html`) +
    `<h1>Answers: ${esc(nice(day))}</h1><p class="m">Revillion's daily dive asks you to name any... in 25 seconds. The rarer your answer, the more it scores. Here is everything that counted that day, from the most common to the rarest.</p><a class="play" href="/">PLAY TODAY'S DIVE</a>`;
  d.questions.forEach((q, i) => {
    h += `<h2>${i + 1}. ${esc(q.p)}</h2><div class="s">${esc(q.t)}${q.tp ? " · " + esc(q.tp) : ""}</div>`;
    for (const pts of [20, 30, 40, 60, 80, 100]) {
      const row = (q.a || []).filter((a) => a.pts === pts);
      if (!row.length) continue;
      const [name, col] = RANKS[pts];
      h += `<div class="t"><b style="color:${col}">${name.toUpperCase()} · ${pts}</b> ${row.map((a) => esc((a.names || [a.name])[0])).join(", ")}</div>`;
    }
  });
  writeFileSync(`answers/${day}.html`, h + foot);
}
let idx = head("GCSE revision answers, every day | Revillion", "Yesterday's questions and answers from Revillion, the free daily GCSE revision game, sorted by how rare each answer is.", "answers/") + `<h1>Past answers</h1><p class="m">Answers to each day's Revillion dive are published once the day is over, so today's dive stays a surprise.</p><a class="play" href="/">PLAY TODAY'S DIVE</a><ul>`;
idx += days.map((d) => `<li><a href="/answers/${d}.html">${esc(nice(d))}</a></li>`).join("") || "<li>The first answers will appear tomorrow.</li>";
writeFileSync("answers/index.html", idx + "</ul>" + foot);
// sitemap
const urls = [["", "daily", "1.0"], ["subjects.html", "monthly", "0.7"], ["gcse-krillion.html", "monthly", "0.8"], ["answers/", "daily", "0.8"], ["privacy.html", "yearly", "0.2"], ...days.map((d) => [`answers/${d}.html`, "never", "0.5"])];
writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, c, p]) => `<url><loc>https://revillion.uk/${u}</loc><changefreq>${c}</changefreq><priority>${p}</priority></url>`).join("\n")}\n</urlset>\n`);
console.log(`answers: ${days.length} published day(s), today is ${today}`);
