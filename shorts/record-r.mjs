// Rare race clip: the real Crew dive rules, everyone answers at once and the answer fewest people said wins. Made-up players.
import { start, pick, day } from "./common.mjs";
const [site = "http://localhost:8765/", out = "shorts/out-b"] = process.argv.slice(2);
const { pg, overlay, clear, hook, sfx, finish, small, focus } = await start(site, out, 3);
const wait = (ms) => pg.waitForTimeout(ms);
const BOTS = pick([["KelpQueen", "InkySquid", "Barnacle", "SirBubbles", "Limpet"], ["TideTurner", "CoralKid", "DeepDave", "Skipper", "Anemone"], ["MantaMo", "Periwinkle", "Puffin", "Nautilus", "Shrimpy"]]);

let q;
const [h1, h2] = pick([["RARE RACE:", "THINK DIFFERENT"], ["DON'T SAY WHAT", "YOUR MATES SAY"], ["6 PLAYERS. 1 QUESTION.", "BE THE ODD ONE OUT"], ["THE OBVIOUS ANSWER", "WILL LOSE YOU THIS"]]);
await hook(h1, h2, 2400, async () => {
  q = await pg.evaluate(([bots, focus, day]) => {
    const good = Q.map((x, i) => i).filter((i) => Q[i].a.filter((a) => !a.tc && a.name.length <= 24).length >= 12 && !/Maths/.test(Q[i].t) && Q[i].p.length > 40 && Q[i].p.length < 110);
    const mine = good.filter((i) => Q[i].t.includes(focus)), list = mine.length ? mine : good, qi = list[(day + 5) % list.length];   // not the same question as Fish frenzy
    PM = { role: "host", me: "host", code: "RARE", conns: {}, S: { code: "RARE", phase: "lobby", seq: 0, cfg: { ...DEF_CFG, mode: "rare", rounds: 5, rtime: 20 }, players: ["YOU", ...bots].map((name, i) => ({ id: i ? "p" + i : "host", name, lives: 3, named: 0, score: 0, earned: 0 })) } };
    RES_MS = 60000; startGame(); PM.deck = [qi]; PM.S.round = 0; rareNext();
    return { p: PM.q.p, t: PM.q.t };
  }, [BOTS, focus, day]);
});
console.log("q race", q.t, "|", q.p);
const caption = (html, css = "bottom:40px;") => overlay("cap", `<div class="clipPop" style="margin:0 40px;padding:12px;background:#050d1ce6;font-size:1.4rem;line-height:1.3">${html}</div>`, css);
await wait(900);
for (let n = 5; n >= 1; n--) { sfx("tick"); await caption(`WHAT WOULD YOU SAY?<div style="font-size:3.6rem;line-height:1.1;color:#ffd166">${n}</div>`); await wait(900); }
await clear("cap");

// the others bunch up on the easy answers; you go rare
const mineName = await pg.evaluate(() => [...PM.q.a].filter((a) => !a.tc && a.name.length <= 24).sort((x, y) => y.pts - x.pts)[0].name);
await pg.type("#in", mineName, { delay: 70 }); await wait(250); await pg.press("#in", "Enter"); sfx("dive"); await wait(500);
const picks = await pg.evaluate(() => { const easy = [...PM.q.a].filter((a) => !a.tc && a.name.length <= 24).sort((x, y) => x.pts - y.pts); return [easy[0], easy[0], easy[1], easy[1], easy[2]].map((a) => a.name); });
for (let i = 0; i < picks.length - 1; i++) { await pg.evaluate(([id, n]) => rareSub(id, n), ["p" + (i + 1), picks[i]]); sfx("pop"); await wait(420); }
await wait(500);
await pg.evaluate(([id, n]) => rareSub(id, n), ["p5", picks[4]]);   // the last one in ends the round
// reveal from the most common answer up to the winner
const rows = await pg.evaluate(() => { const r = [...document.querySelector("#app .card").querySelectorAll(".row")]; r.forEach((e) => (e.style.visibility = "hidden")); const h = document.querySelector("#app h1"); h.style.visibility = "hidden"; document.querySelectorAll("#app .card")[1].style.visibility = "hidden"; return r.length; });
await caption("WHO SAID WHAT?"); await wait(900); await clear("cap");
for (let i = rows - 1; i >= 0; i--) {
  await pg.evaluate((i) => { const e = document.querySelector("#app .card").querySelectorAll(".row")[i]; e.style.visibility = ""; e.className += " clipIn"; }, i);
  sfx(i ? "pop" : "rare"); await wait(i ? 1000 : 700);
}
await pg.evaluate(() => { const h = document.querySelector("#app h1"); h.style.visibility = ""; h.className = "clipPop"; const c = document.querySelectorAll("#app .card")[1]; c.style.visibility = ""; c.className += " clipPop"; });
await wait(2400);
await overlay("end", `<div style="background:#050d1cee;position:fixed;inset:0;z-index:-1"></div><div style="padding-top:28vh"><div class="clipPop" style="font-size:1.9rem;line-height:1.2">${pick(["WOULD YOU<br>HAVE WON?", "WHO WOULD<br>YOU RACE?", "COMMENT YOUR<br>RARE ANSWER"], 1)}</div><div style="margin-top:34px;font-size:2rem;color:#ff5c8a;text-shadow:none">revillion.uk</div><div style="margin-top:10px;font-size:.9rem;${small}">PLAY WITH YOUR MATES · FREE</div></div>`, "inset:0;");
await wait(2600);
await finish({ format: "race", title: pick([`Rare race: don't say the obvious`, `GCSE revision, but it's a race`, `Think different or lose: ${q.t.replace(/\s*\(.*\)/, "")}`], 1).slice(0, 60), description: `${q.p}\nRare race: everyone answers at once, and the answer fewest people said wins.\n\nPlay Crew dive free with your friends: https://revillion.uk\n\n${pick([["#GCSE", "#revision", "#shorts"], ["#GCSE", "#studytok", "#partygame", "#shorts"]], 1).join(" ")}` });
