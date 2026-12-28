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
const caption = meta.caption, size = statSync(file).size;
const tag = (process.env.CLIP_DIR || "shorts/out").endsWith("-b") ? "latest-short-b" : "latest-short";
const releaseUrl = `https://github.com/${process.env.GITHUB_REPOSITORY || "JesseOSteele/revillion"}/releases/download/${tag}/revillion-short.mp4`;
// wait until Instagram says FINISHED; returns "ok" or a reason string (stops early on an upload error)
const waitFor = async (id, polls, fields = "status_code,status") => {
  for (let i = 0; i < polls; i++) {
    await new Promise((r) => setTimeout(r, 10000));
    const s = await j(await fetch(`https://${HOST}/${V}/${id}?fields=${fields}&access_token=${encodeURIComponent(token)}`));
    console.log(`poll ${i + 1}:`, JSON.stringify(s).slice(0, 260));
    if (s.error) return "Instagram answered with an error: " + JSON.stringify(s.error).slice(0, 300);
    if (s.status_code === "FINISHED") return "ok";
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") return "Instagram could not process the video: " + JSON.stringify(s).slice(0, 300);
    if (s.video_status && s.video_status.uploading_phase && s.video_status.uploading_phase.status === "error" && i >= 1) return "the upload phase reported an error";
  }
  return "timed out";
};
const publish = async (id) => { const p = await j(await fetch(`https://${HOST}/${V}/${uid}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: id, access_token: token }) })); if (!p.id) fail("Could not publish the Reel:", p); console.log("Published the Reel, media id " + p.id); markUploaded("instagram"); process.exit(0); };

// Method 1: send the file itself (resumable upload)
console.log("Method 1: resumable upload");
const c = await j(await fetch(`https://${HOST}/${V}/${uid}/media`, { method: "POST", body: new URLSearchParams({ media_type: "REELS", upload_type: "resumable", caption, share_to_feed: "true", access_token: token }) }));
if (!c.id) fail("Could not create the Reel container:", c);
const target = c.uri || `https://rupload.facebook.com/ig-api-upload/${V}/${c.id}`;
console.log("Create response keys:", Object.keys(c).join(","), "| uploading", size, "bytes");
const u = await j(await fetch(target, { method: "POST", headers: { Authorization: "OAuth " + token, offset: "0", file_size: String(size), "content-type": "application/octet-stream" }, body: readFileSync(file) }));
console.log("Upload response:", JSON.stringify(u).slice(0, 300));
if (!(u.success === false || u.error || u.debug_info)) { const r = await waitFor(c.id, 30, "status_code,status,video_status"); if (r === "ok") await publish(c.id); console.log("Method 1 failed:", r); }
else console.log("Method 1 failed at the upload");

// Method 2: give Instagram a public link to the video and let it fetch the file
console.log("Method 2: public link", releaseUrl);
const c2 = await j(await fetch(`https://${HOST}/${V}/${uid}/media`, { method: "POST", body: new URLSearchParams({ media_type: "REELS", video_url: releaseUrl, caption, share_to_feed: "true", access_token: token }) }));
if (!c2.id) fail("Could not create the Reel container from the link:", c2);
const r2 = await waitFor(c2.id, 30);
if (r2 === "ok") await publish(c2.id);
fail("Both methods failed. Method 2:", { reason: r2 });
