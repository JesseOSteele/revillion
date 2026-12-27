// Publishes shorts/out/revillion-short.mp4 as an Instagram Reel. Needs two secrets: IG_USER_ID and IG_ACCESS_TOKEN.
// Without them it says so and exits, so the rest of the job still works.
import { readFileSync, statSync } from "node:fs";
const { IG_USER_ID: uid, IG_ACCESS_TOKEN: token } = process.env;
if (!uid || !token) { console.log("Instagram secrets not set, skipping the upload"); process.exit(0); }
import { alreadyUploaded, markUploaded } from "./uploaded.mjs";
if (alreadyUploaded("instagram")) { console.log("Already uploaded today, skipping (set FORCE_UPLOAD to post again)"); process.exit(0); }
// Tokens made with "Instagram login" start with IG and use graph.instagram.com; Facebook-login tokens start with EA and use graph.facebook.com
const HOST = token.startsWith("IG") ? "graph.instagram.com" : "graph.facebook.com";
const V = "v21.0", file = (process.env.CLIP_DIR || "shorts/out") + "/revillion-short.mp4", meta = JSON.parse(readFileSync((process.env.CLIP_DIR || "shorts/out") + "/meta.json", "utf8"));
const j = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t.slice(0, 300) }; } };
const fail = (msg, o) => { console.log(msg, JSON.stringify(o).slice(0, 500)); process.exit(1); };
// 1. create a Reel container that we will upload into
const c = await j(await fetch(`https://${HOST}/${V}/${uid}/media`, { method: "POST", body: new URLSearchParams({ media_type: "REELS", upload_type: "resumable", caption: meta.caption, share_to_feed: "true", access_token: token }) }));
if (!c.id) fail("Could not create the Reel container:", c);
// 2. send the video file
const size = statSync(file).size;
const target = c.uri || `https://rupload.facebook.com/ig-api-upload/${V}/${c.id}`;   // Instagram tells us where to send the file
console.log("Create response keys:", Object.keys(c).join(","), "| uploading", size, "bytes");
const u = await j(await fetch(target, { method: "POST", headers: { Authorization: "OAuth " + token, offset: "0", file_size: String(size), "content-type": "application/octet-stream" }, body: readFileSync(file) }));
console.log("Upload response:", JSON.stringify(u).slice(0, 300));
if (u.success === false || u.error) fail("Upload to Instagram failed:", u);
// 3. wait while Instagram processes it (up to 5 minutes)
let status = "";
for (let i = 0; i < 60; i++) {   // up to 10 minutes
  await new Promise((r) => setTimeout(r, 10000));
  const s = await j(await fetch(`https://${HOST}/${V}/${c.id}?fields=status_code,status,video_status&access_token=${encodeURIComponent(token)}`));
  status = s.status_code || "";
  console.log(`poll ${i + 1}:`, JSON.stringify(s).slice(0, 300));
  if (status === "FINISHED") break;
  if (status === "ERROR" || status === "EXPIRED") fail("Instagram could not process the video:", s);
}
if (status !== "FINISHED") fail("Instagram took too long to process the video, status:", { status });
// 4. publish
const p = await j(await fetch(`https://${HOST}/${V}/${uid}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: c.id, access_token: token }) }));
if (!p.id) fail("Could not publish the Reel:", p);
console.log("Published the Reel, media id " + p.id);
markUploaded("instagram");
