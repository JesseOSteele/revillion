// Asks Gemini (Google AI Studio) for new questions and writes daily.json
import { writeFileSync, readFileSync, existsSync } from "node:fs";

// Questions already used (history file) or built into the game, so nothing repeats
const history = existsSync("daily-history.json") ? JSON.parse(readFileSync("daily-history.json", "utf8")) : [];
const builtin = existsSync("index.html") ? [...readFileSync("index.html", "utf8").matchAll(/"((?:Name|Give|State|List|Write)[^"\n]{5,140})"/g)].map((m) => m[1]) : [];
const canon = (p) => p.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
const used = new Set([...history.map((h) => canon(h.p)), ...builtin.map(canon)]);

const key = process.env.GEMINI_API_KEY;
const groqKey = process.env.GROQ_API_KEY;   // optional second provider, used when Gemini is out of quota
const ghToken = process.env.GITHUB_TOKEN;   // GitHub Models: free, uses the workflow's built-in token
if (!key && !groqKey && !ghToken) throw new Error("No AI key is set (GEMINI_API_KEY, GROQ_API_KEY or GITHUB_TOKEN)");
// Runs in the evening write TOMORROW'S dive (so a new one is ready at midnight London time); morning runs fill in today's if it is missing
const londonNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/London" }));
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const date = londonNow.getHours() >= 12 ? new Date(Date.parse(today + "T12:00:00Z") + 864e5).toISOString().slice(0, 10) : today;
const outFile = date === today ? "daily.json" : "daily-next.json";
const readJ = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
// after midnight the pre-made day (daily-next.json) becomes today's file
{ const nx = readJ("daily-next.json"), cur = readJ("daily.json"); if (nx && nx.date === today && (!cur || cur.date !== today)) { writeFileSync("daily.json", JSON.stringify(nx)); console.log(`Promoted daily-next.json to daily.json for ${today}`); } }
// Several scheduled attempts a day: if today's file is already complete, there is nothing to do (a manual run, FORCE=1, still redoes it)
if (!process.env.FORCE && existsSync(outFile)) {
  try { const d = JSON.parse(readFileSync(outFile, "utf8")); if (d.date === date && (d.questions || []).length >= 8) { console.log(`Today's questions (${d.questions.length}) are already saved, nothing to do`); process.exit(0); } } catch {}
}

const str = { type: "string" };
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties) });
const list = (items) => ({ type: "array", items });
const schema = obj({ questions: list(obj({
  t: str, tp: str, p: str,
  a: list(obj({ names: list(str), pts: { type: "integer" } })),
})) });

const subjects = ["Computer Science (OCR)", "English Literature (AQA)", "English Language (AQA)", "Combined Science Trilogy (AQA)", "Triple Science (AQA)", "History (Edexcel)", "Economics (OCR)", "Maths (Edexcel)", "Further Maths (AQA)", "Spanish (AQA)", "Geography"];
// Topics each subject's questions must stay inside (the same list the game's topic dives use). Anything else is thrown away.
const SPEC = {
 "Computer Science (OCR)": [
  "Hardware & devices",
  "Programming",
  "Networks & internet",
  "Security",
  "Software & files",
  "Ethics & law"
 ],
 "English Literature (AQA)": [
  "Macbeth",
  "Power and Conflict",
  "The Sign of the Four",
  "An Inspector Calls",
  "Unseen poetry",
  "Literary terms"
 ],
 "English Language (AQA)": [
  "Techniques & structure",
  "Grammar & punctuation",
  "Writing tasks"
 ],
 "History (Edexcel)": [
  "Cold War",
  "Medicine through time",
  "Elizabethan England",
  "Weimar & Nazi Germany"
 ],
 "Economics (OCR)": [
  "Demand & supply",
  "Macroeconomics",
  "Government & tax",
  "Markets & firms",
  "Trade & economists"
 ],
 "Maths (Edexcel)": [
  "Shapes & geometry",
  "Number",
  "Algebra & graphs",
  "Statistics & probability",
  "Trigonometry & measures"
 ],
 "Further Maths (AQA)": [
  "Calculus",
  "Matrices",
  "Geometry, vectors & trig",
  "Algebra & functions",
  "Sequences, proof & people"
 ],
 "Spanish (AQA)": [
  "School & jobs",
  "Food, clothes & home",
  "People & body",
  "Free time & town",
  "Nature & weather",
  "Verbs"
 ],
 "Geography": [
  "Countries & cities",
  "Physical geography"
 ],
 "Combined Science Trilogy (AQA)": [
  "Cells & tissues",
  "Human body",
  "Disease & health",
  "Plants & ecology",
  "Genetics",
  "Atoms, elements & bonding",
  "Reactions, acids & tests",
  "Organic chemistry & materials",
  "Lab methods & units",
  "Energy & electricity",
  "Forces & motion",
  "Waves, radiation & space"
 ],
 "Triple Science (AQA)": [
  "Cells & tissues",
  "Human body",
  "Disease & health",
  "Plants & ecology",
  "Genetics",
  "Atoms, elements & bonding",
  "Reactions, acids & tests",
  "Organic chemistry & materials",
  "Lab methods & units",
  "Energy & electricity",
  "Forces & motion",
  "Waves, radiation & space"
 ]
};
const PER = 1;   // new questions per subject, every night (11 subjects = 11 a day)
// One request covers several subjects at once, so a whole night needs about 3-6 AI requests instead of 11-22 (the free daily limits are small).
const BATCH = 4;
const promptMany = (subs, dups = []) => `Today is ${date}. For EACH of the ${subs.length} subjects below write ${PER} NEW revision question${PER > 1 ? "s" : ""} for UK GCSE students, following the named exam board specification.
Questions may go beyond the specification, but must never conflict with it: use the board's terminology and mark-scheme wording, and leave out any answer you are not sure is correct.
Each question must be VERY open-ended, in the style "Name any ...", with dozens of possible correct answers (for example "Name any organ in the human body"). Never ask something with fewer than 20 valid answers. Choose the topic students find hardest, and vary it from day to day.
For each question: t = the subject name exactly as written; tp = the chosen topic copied exactly from that subject's topic list; p = the question;
a = as many correct answers as you can, at least 20. names[0] is the display name, followed by
synonyms, abbreviations, plurals and British and American spellings. Only include answers that are definitely correct.
pts is 20, 40, 60, 80 or 100, higher for answers students are less likely to think of.
Optional "Too clever" answer: if (and only if) the question has an answer that students wrongly believe is obscure but that nearly everybody actually gives (a "too clever by half" answer that sounds like a rare, impressive pick), include it with pts 10. At most ONE answer per question may have pts 10; most questions should have none.
${subs.map((subject) => `
SUBJECT "${subject}"
 Topic list (pick ONE, stay strictly inside it, never any other topic of the subject): ${(SPEC[subject] || []).join(" | ")}
 Do NOT repeat or closely reword any of these existing questions: ${history.filter((h) => h.t === subject).slice(-25).map((h) => h.p).join(" | ") || "(none)"}${dups.length ? " | " + dups.join(" | ") : ""}`).join("\n")}
Reply with JSON only, in exactly this shape, with ${subs.length * PER} question${subs.length * PER > 1 ? "s" : ""} in total:
{"questions":[{"t":"Subject name","tp":"Topic from the list","p":"Name any ...","a":[{"names":["Display name","synonym"],"pts":20}]}]}`;

const models = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];   // the later one is a fallback (the 2.5 models are closed to new keys)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function askGemini(input) {
  let lastErr = "";
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: input }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        });
        if (res.ok) {
          const data = await res.json();
          return data.candidates[0].content.parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("");
        }
        lastErr = `${model} ${res.status}: ${(await res.text()).slice(0, 300)}`;
        // 429 / 5xx are temporary: wait and retry. Anything else (bad key, bad request) won't fix itself.
        if (res.status !== 429 && res.status < 500) break;
        if (/PerDay|per day|daily/i.test(lastErr)) break;   // the daily quota will not come back within this run
      } catch (e) {
        lastErr = `${model} network error: ${e.message}`;
      }
      const wait = Math.min(40000, 5000 * 2 ** (attempt - 1)) + Math.random() * 1000;
      console.log(`${lastErr}. Retrying in ${Math.round(wait / 1000)}s (attempt ${attempt}/3)`);
      await sleep(wait);
    }
    console.log(`Giving up on ${model} (${lastErr.slice(0, 200)}), trying the next model if there is one`);
  }
  throw new Error(`Gemini failed: ${lastErr}`);
}

// Second provider: Groq (free key, OpenAI-compatible). Only used when GROQ_API_KEY is set.
const groqModels = ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"];
async function askGroq(input) {
  let lastErr = "";
  for (const model of groqModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${groqKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model, messages: [{ role: "user", content: input }], response_format: { type: "json_object" }, temperature: 0.7 }),
        });
        if (res.ok) return (await res.json()).choices[0].message.content;
        lastErr = `groq ${model} ${res.status}: ${(await res.text()).slice(0, 300)}`;
        if (res.status !== 429 && res.status < 500) break;
      } catch (e) {
        lastErr = `groq ${model} network error: ${e.message}`;
      }
      const wait = Math.min(30000, 5000 * 2 ** (attempt - 1));
      console.log(`${lastErr}. Retrying in ${Math.round(wait / 1000)}s`);
      await sleep(wait);
    }
  }
  throw new Error(`Groq failed: ${lastErr}`);
}

// GitHub Models (OpenAI-compatible). Free tier, no sign-up beyond GitHub itself.
const ghModels = ["openai/gpt-4.1-mini", "openai/gpt-4o-mini"];
async function askGitHub(input) {
  let lastErr = "";
  for (const model of ghModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch("https://models.github.ai/inference/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${ghToken}`, "Content-Type": "application/json", Accept: "application/vnd.github+json" },
          body: JSON.stringify({ model, messages: [{ role: "user", content: input }], response_format: { type: "json_object" }, temperature: 0.7 }),
        });
        const body = await res.text();
        if (res.ok) {
          try { return JSON.parse(body).choices[0].message.content; }
          catch { lastErr = `github ${model} ${res.status} ${res.headers.get("content-type")} was not JSON: ${body.slice(0, 200)}`; }
        } else lastErr = `github ${model} ${res.status}: ${body.slice(0, 300)}`;
        if (res.status !== 429 && res.status < 500) break;
      } catch (e) {
        lastErr = `github ${model} network error: ${e.message}`;
      }
      const wait = Math.min(30000, 5000 * 2 ** (attempt - 1));
      console.log(`${lastErr}. Retrying in ${Math.round(wait / 1000)}s`);
      await sleep(wait);
    }
  }
  throw new Error(`GitHub Models failed: ${lastErr}`);
}

// Try each provider in turn; one that fails is skipped for the rest of the run.
const providers = [
  ["Gemini", !!key, askGemini],
  ["GitHub Models", !!ghToken, askGitHub],
  ["Groq", !!groqKey, askGroq],
].filter((x) => x[1]).map(([name, , fn]) => ({ name, fn, down: false }));
const used_by = {};   // which provider answered how many requests, saved into daily.json so a bad night can be diagnosed
async function ask(input) {
  let last = "";
  for (const pr of providers) {
    if (pr.down) continue;
    try { const out = await pr.fn(input); used_by[pr.name] = (used_by[pr.name] || 0) + 1; return out; }
    catch (e) { last = e.message; console.log(last); pr.down = true; console.log(`${pr.name} is unavailable, trying the next provider`); }
  }
  throw new Error(`All AI providers failed. Last error: ${last}`);
}

function normTiers(q){   // every question: at least one answer per rank, and exactly one 100 (the abyss); one optional "Too clever" answer (pts 10, tc:1) sits outside the tiers
  let seenTc=false;
  for(const a of q.a){if(a.pts===10&&!seenTc){seenTc=true;a.tc=1;}else if(a.pts<20){a.pts=20;delete a.tc;}}
  const A=q.a.filter(a=>!a.tc);
  const T=[20,40,60,80,100],c=T.map(t=>A.filter(a=>a.pts===t).length);
  if(A.length<5)return;
  if(!c.includes(0)){if(c[4]>1)A.filter(a=>a.pts===100).slice(0,-1).forEach(a=>{a.pts=80;});return;}
  const s=A.map((a,i)=>[a,i]).sort((x,y)=>x[0].pts-y[0].pts||x[1]-y[1]).map(x=>x[0]),m=s.length-1;
  let c1=Math.max(1,Math.round(m*.35)),c2=Math.max(c1+1,Math.round(m*.6)),c3=Math.max(c2+1,Math.round(m*.8));
  c3=Math.min(c3,m-1);c2=Math.min(c2,c3-1);c1=Math.min(c1,c2-1);
  s.forEach((a,i)=>{a.pts=i===m?100:i<c1?20:i<c2?40:i<c3?60:80;});
}

const all = [];
const dupsSeen = [];
for (let i = 0; i < subjects.length; i += BATCH) {
  let todo = subjects.slice(i, i + BATCH);
  for (let tryN = 0; tryN < 2 && todo.length; tryN++) {   // the second pass only asks for the subjects still missing
    try {
      const text = await ask(promptMany(todo, tryN ? dupsSeen : []));
      const json = text.replace(/^\s*```(?:json)?/i, "").replace(/```\s*$/, "").trim();
      const got = JSON.parse(json).questions || [];
      for (const subject of [...todo]) {
        const cand = got
          .filter((q) => canon(q.t || "") === canon(subject) && q.p && Array.isArray(q.a) && q.a.length >= 15 && q.a.every((a) => a.names && a.names.length))
          .map((q) => ({ ...q, t: subject, tp: (SPEC[subject] || []).find((x) => canon(x) === canon(q.tp || "")) }))
          .filter((q) => !SPEC[subject] || q.tp);   // off-topic questions are dropped
        dupsSeen.push(...cand.filter((q) => used.has(canon(q.p))).map((q) => q.p));
        const good = cand.filter((q) => !used.has(canon(q.p))).slice(0, PER);
        if (!good.length) { console.log(`${subject}: nothing usable${cand.length ? " (only repeats)" : ""}`); continue; }
        good.forEach(normTiers);
        good.forEach((q) => used.add(canon(q.p)));
        all.push(...good);
        todo = todo.filter((x) => x !== subject);
        console.log(`${subject}: ${good.length} usable questions`);
      }
    } catch (e) {
      console.log(`${todo.join(", ")}: skipped (${e.message})`);
      break;   // every provider is busy: do not burn more requests on this group
    }
    await sleep(3000);   // be gentle with the rate limit
  }
}
// Reserve pool: a subject the AI could not cover tonight takes the next unused question from backup.json (hand-written, so the daily dive never goes stale)
if (existsSync("backup.json")) {
  try {
    const pool = JSON.parse(readFileSync("backup.json", "utf8"));
    for (const subject of subjects) {
      if (all.some((q) => q.t === subject)) continue;
      const q = pool.find((x) => x.t === subject && !used.has(canon(x.p)) && (SPEC[subject] || []).includes(x.tp) && Array.isArray(x.a) && x.a.length >= 15);
      if (!q) { console.log(`${subject}: no backup question left`); continue; }
      normTiers(q); used.add(canon(q.p)); all.push(q); used_by["Backup"] = (used_by["Backup"] || 0) + 1;
      console.log(`${subject}: used a backup question`);
    }
  } catch (e) { console.log("backup.json unreadable: " + e.message); }
}
const covered = new Set(all.map((q) => q.t)).size;
if (covered < 1) throw new Error("No subject produced questions, keeping yesterday's file");   // a smaller set is fine: the game tops up from its built-in questions

writeFileSync("daily-history.json", JSON.stringify([...history, ...all.map((q) => ({ d: date, t: q.t, p: q.p }))].slice(-2000)));
writeFileSync(outFile, JSON.stringify({ date, via: used_by, skipped: subjects.length - covered, questions: all }));
console.log(`Saved ${all.length} questions across ${covered} subjects for ${date}. Providers used: ${JSON.stringify(used_by)}`);
