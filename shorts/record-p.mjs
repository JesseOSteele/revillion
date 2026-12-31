// Fish frenzy clips: the real Crew dive rules, played by made-up players. FORMAT=party (knockout) or partyturn (your turn).
import { start, pick, day } from "./common.mjs";
const [site = "http://localhost:8765/", out = "shorts/out-b"] = process.argv.slice(2);
const format = process.env.FORMAT === "partyturn" || process.env.FORMAT === "party" ? process.env.FORMAT : (day % 2 ? "party" : "partyturn");
const { pg, overlay, clear, hook, sfx, finish, small, focus } = await start(site, out, 3);
const wait = (ms) => pg.waitForTimeout(ms);
const knock = format === "party";

const HOOKS = {
  party: [["FISH FRENZY:", "LAST ONE AFLOAT WINS"], ["DON'T MISS", "OR YOU'RE OUT 🐡"], ["REVISION WITH", "YOUR MATES 🐡"], ["ONE WRONG ANSWER", "AND YOU'RE GONE"]],
  partyturn: [["THE PUFFER IS", "COMING FOR YOU"], ["YOUR TURN IS NEXT.", "THINK FAST 🐡"], ["THE EASY ONES", "GET TAKEN FIRST"], ["CAN YOU SURVIVE", "THE PUFFER? 🐡"]],
};
const BOTS = pick([["KelpQueen", "InkySquid", "Barnacle", "SirBubbles"], ["TideTurner", "CoralKid", "DeepDave", "Limpet"], ["Anemone", "Skipper", "MantaMo", "Periwinkle"]]);

let q;
const [h1, h2] = pick(HOOKS[format]);
await hook(h1, h2, 2400, async () => {
  q = await pg.evaluate(([bots, knock, focus, day]) => {
    const good = Q.map((x, i) => i).filter((i) => Q[i].a.filter((a) => !a.tc && a.name.length <= 26).length >= 14 && !/Maths/.test(Q[i].t) && Q[i].p.length > 40 && Q[i].p.length < 110);
    const mine = good.filter((i) => Q[i].t.includes(focus)), list = mine.length ? mine : good, qi = list[day % list.length];
    const names = ["YOU", ...bots];
    PM = { role: "host", me: "host", code: "PUFF", conns: {}, S: { code: "PUFF", phase: "lobby", seq: 0, cfg: { ...DEF_CFG, lives: knock ? 1 : 3, turn: 20, fails: 99, hot: 0, earn: 0 }, players: names.map((name, i) => ({ id: i ? "p" + i : "host", name, lives: knock ? 1 : 3, named: 0, score: 0, earned: 0 })) } };
    startGame(); PM.deck = [qi]; PM.S.cats = 0; PM.S.turn = 1; nextCategory();
    return { p: PM.q.p, t: PM.q.t };
  }, [BOTS, knock, focus, day]);
});
await overlay("url", "revillion.uk", "bottom:6px;font-size:1.05rem;letter-spacing:.14em;opacity:.9;");   // the arena has its own header at the top
console.log("q", format, q.t, "|", q.p);

const caption = (html) => overlay("cap", `<div class="clipPop" style="font-size:1.5rem;line-height:1.2;padding:0 16px">${html}</div>`, "bottom:34px;");
const current = () => pg.evaluate(() => ({ id: who().id, name: who().name, phase: PM.S.phase }));
// one turn: a bot types and answers (or runs out of time)
const turn = async ({ pts, miss, speed = 45 }) => {
  const c = await current(); if (c.phase !== "turn") return;
  if (miss) {
    await pg.evaluate(() => showTyp("um...")); await wait(900);
    sfx("dive"); await pg.evaluate(() => fail("ran out of time"));
    await caption(`💥 ${c.name.toUpperCase()} IS OUT`); await wait(1300); await clear("cap"); return;
  }
  const name = await pg.evaluate((want) => [...PM.q.a].filter((a) => !a.tc && !PM.used.has(a) && a.name.length <= 26).sort((x, y) => Math.abs(x.pts - want) - Math.abs(y.pts - want))[0].name, pts);
  await wait(250);
  for (let i = 3; i < name.length + 3; i += 3) { await pg.evaluate((s) => showTyp(s), name.slice(0, i)); await wait(speed * 3); }
  await wait(200);
  await pg.evaluate(([id, n]) => answer(id, n), [c.id, name]); sfx(pts >= 80 ? "rare" : "pop"); await wait(850);
};

await wait(900);
let ending, titles, intro;
if (knock) {
  // you are fourth in line: the others go, people drop out, and you finish it
  await turn({ pts: 20 }); await turn({ pts: 40 }); await turn({ miss: true }); await turn({ pts: 20 });
  const mine = async (pts, label) => {
    const c = await current(); if (c.id !== "host") return;
    await caption(label); sfx("tick"); await wait(1100); await clear("cap");
    const name = await pg.evaluate((want) => [...PM.q.a].filter((a) => !a.tc && !PM.used.has(a) && a.name.length <= 26).sort((x, y) => Math.abs(x.pts - want) - Math.abs(y.pts - want))[0].name, pts);
    await pg.type("#in", name, { delay: 60 }); await wait(200); await pg.press("#in", "Enter"); sfx(pts >= 80 ? "rare" : "pop"); await wait(950);
  };
  // play on until only you are left
  for (let i = 0; i < 16; i++) {
    const c = await current(); if (c.phase !== "turn") break;
    if (c.id === "host") await mine(i < 3 ? 60 : 100, "YOUR TURN!");
    else await turn({ miss: i % 2 === 1 || i > 5, pts: 40, speed: 30 });
  }
  sfx("rare");
  ending = ["LAST ONE AFLOAT 🏆<br>COULD YOU BE?", "WHO ARE YOU<br>TAKING DOWN?"];
  titles = [`Fish frenzy: last one afloat`, `GCSE revision with your mates 🐡`, `One miss and you're out`]; intro = "Fish frenzy: take turns, one miss and you're out. Send this to who you'd beat.";
} else {
  for (const pts of [20, 20, 40, 40]) await turn({ pts, speed: 40 });
  await pg.evaluate(() => { PM.S.turn = 0; startTurn(); });
  for (let n = 5; n >= 1; n--) { sfx("tick"); await overlay("cap", `<div style="margin:0 60px;padding:14px;background:#050d1ce6;font-size:1.5rem">YOUR TURN. NAME ONE!<div class="clipPop" style="font-size:4rem;line-height:1.1;color:#ffd166">${n}</div></div>`, "top:400px;"); await wait(900); }
  await clear("cap");
  const name = await pg.evaluate(() => [...PM.q.a].filter((a) => !a.tc && !PM.used.has(a) && a.name.length <= 26).sort((x, y) => y.pts - x.pts)[0].name);
  await pg.type("#in", name, { delay: 70 }); await wait(250); await pg.press("#in", "Enter"); sfx("rare");
  await caption(`SURVIVED! 🐡<br><span style="color:#f3c24f">“${name.toUpperCase()}”</span>`); await wait(2000); await clear("cap");
  ending = ["WHAT WOULD<br>YOU HAVE SAID?", "COMMENT YOUR<br>ANSWER 🐡"];
  titles = [`Your turn. The easy ones are gone 🐡`, `Can you survive the puffer?`, `Fish frenzy: ${q.t.replace(/\s*\(.*\)/, "")}`]; intro = "The easy answers are taken. What would you say?";
}
await wait(300);
await overlay("end", `<div style="background:#050d1cee;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:28vh"><div class="clipPop" style="font-size:1.9rem;line-height:1.2">${pick(ending, 1)}</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div><div style="margin-top:10px;font-size:.9rem;${small}">PLAY WITH YOUR MATES · FREE</div></div>`, "inset:0;");
await wait(2600);
await finish({ format, title: pick(titles, 1).slice(0, 60), description: `${q.p}\n${intro}\n\nPlay Crew dive free with your friends: https://revillion.uk\n\n${pick([["#GCSE", "#revision", "#shorts"], ["#GCSE", "#studytok", "#partygame", "#shorts"]], 1).join(" ")}` });
