// Clip A, gameplay: node shorts/record.mjs <siteUrl> <outDir>    Three formats take turns; FORMAT=classic|sprint|glowup overrides
import { start, pick } from "./common.mjs";
const [site = "http://localhost:8765/", out = "shorts/out"] = process.argv.slice(2);
const format = process.env.FORMAT_A || pick(["classic", "glowup", "sprint"]);
const { pg, overlay, clear, hook, sfx, finish, small } = await start(site, out, 0);

const PLANS = {
  classic: { targets: [3, 5, 6], hooks: [
    ["POV: YOU FOUND A GCSE", "REVISION GAME THAT SLAPS"], ["REVISION, BUT YOU'RE", "A SUBMARINE"], ["CAN YOU NAME THE", "RAREST ANSWER?"],
    ["REVISION YOU ACTUALLY", "WANT TO DO"], ["POV: REVISION THAT", "ISN'T BORING"], ["3 QUESTIONS.", "HOW DEEP CAN YOU GO?"], ["BET YOU CAN'T", "BEAT THIS DEPTH"]] },
  glowup: { targets: [1, 3, 6], hooks: [["FROM BASIC", "TO GENIUS 🧠"], ["WATCH THE ANSWERS", "GET RARER 👀"], ["LEVEL 1 vs", "LEVEL 100 ANSWERS"], ["YOUR FIRST ANSWER", "IS TOO OBVIOUS"]] },
  sprint: { targets: [6], hooks: [["THE RAREST ANSWER", "IN ONE GO"], ["HOW TO SCORE 100", "IN 10 SECONDS"], ["ONE IN A REVILLION.", "WATCH."], ["DON'T SAY THE", "OBVIOUS ONE"]] },
};
const { targets, hooks } = PLANS[format];
const ENDS = ["CAN YOU GO DEEPER?", "BEAT MY DEPTH", "NEW DIVE EVERY DAY", "TRY TODAY'S DIVE", "WHAT'S YOUR DEPTH?"];
const SAYS = ["EVERYONE SAYS", "DON'T SAY", "TOO EASY:", "YOUR MATE SAYS", "THE OBVIOUS ONE:"];
const CHEER = { 1: ["...PLANKTON 🦐", "#d3d8e0"], 3: ["NICE!", "#8fd6ff"], 5: ["DEEPER!", "#b58cf7"], 6: ["ONE IN A REVILLION!", "#f3c24f"] };
const [h1, h2] = pick(hooks);
await hook(h1, h2, 2400);
let first = "", firstSubject = "", firstCommon = "", n = 0;
for (const target of targets) {
  await pg.waitForFunction(() => document.getElementById("in") && document.getElementById("cdn"), null, { timeout: 20000 });
  const info = await pg.evaluate((target) => { const q = G.qs[G.ids[G.n]]; const all = q.a.filter(x => !x.tc), nice = all.filter(x => x.name.length >= 5 && !/^[\d\s.\-+]+$/.test(x.name)), pool = nice.length ? nice : all; const a = [...pool].sort((x, y) => Math.abs(rankIdx(x.pts) - target) - Math.abs(rankIdx(y.pts) - target))[0]; return { name: a.name, p: q.p, t: q.t, common: [...all].sort((x, y) => x.pts - y.pts)[0].name }; }, target);
  console.log("q", format, info.t, info.name); if (!first) { first = info.p; firstSubject = info.t.replace(/\s*\(.*\)/, ""); firstCommon = info.common; }
  if (target !== 1) await overlay("cap", `<div class="clipPop" style="font-size:1.05rem;letter-spacing:.08em">${pick(SAYS, n)}<br><span style="font-size:1.5rem;color:#ffd166">“${info.common.toUpperCase()}”</span></div>`, "bottom:150px;");
  n++;
  await pg.waitForFunction(() => { const i = document.getElementById("in"), c = document.getElementById("cdn"); return i && c && !c.offsetParent; }, null, { timeout: 20000 });
  await pg.waitForTimeout(n === 1 ? 1600 : 250);   // the hook covered the first question, so give time to read it
  await pg.type("#in", info.name, { delay: 70 });
  await pg.waitForTimeout(350);
  await pg.press("#in", "Enter");
  sfx("dive");
  await clear("cap");
  await pg.waitForFunction(() => document.getElementById("sinkans"), null, { timeout: 8000 }).catch(() => {});
  await pg.waitForFunction(() => !document.getElementById("sinkans"), null, { timeout: 15000 });
  const [word, colour] = CHEER[target];
  await overlay("yay", `<div class="clipPop" style="font-size:2rem;color:${colour}">${word}</div>`, "bottom:160px;");
  sfx(target === 6 ? "rare" : "pop");
  await pg.waitForTimeout(format === "sprint" ? 2400 : 1200);
  await clear("yay");
  await pg.keyboard.press("Enter");
}
const depth = await pg.evaluate(() => depthNow());
sfx("rare");
await overlay("end", `<div style="background:#050d1ce8;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:26vh"><div style="font-size:1.2rem;${small}">I DIVED</div><div class="clipPop" style="font-size:4.4rem;line-height:1.1">${depth}m</div><div style="margin-top:26px;font-size:1.7rem">${pick(ENDS)}</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div></div>`, "inset:0;");
await pg.waitForTimeout(3000);

// short, varied titles and descriptions (picked by day, so no two days in a row match)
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
await finish({ depth, format, title: pick(TITLES).slice(0, 60), description: `${pick(INTROS, 1)}\n\n${pick(OUTROS, 3)}\n\n${pick(TAGS, 2).join(" ")}` });
