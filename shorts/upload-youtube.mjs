// Uploads shorts/out/revillion-short.mp4 to YouTube. Needs three secrets: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN.
// Without them it just says so and exits, so the rest of the job still works.
import { readFileSync, statSync } from "node:fs";
const { YT_CLIENT_ID: id, YT_CLIENT_SECRET: secret, YT_REFRESH_TOKEN: refresh } = process.env;
if (!id || !secret || !refresh) { console.log("YouTube secrets not set, skipping the upload"); process.exit(0); }
import { alreadyUploaded, markUploaded } from "./uploaded.mjs";
if (alreadyUploaded("youtube")) { console.log("Already uploaded today, skipping (set FORCE_UPLOAD to post again)"); process.exit(0); }
const meta = JSON.parse(readFileSync((process.env.CLIP_DIR || "shorts/out") + "/meta.json", "utf8")), file = (process.env.CLIP_DIR || "shorts/out") + "/revillion-short.mp4";
const tok = await (await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" }) })).json();
if (!tok.access_token) { console.log("Could not get a YouTube access token:", tok.error || "unknown", tok.error_description || ""); process.exit(1); }
const clean = (t, n) => String(t).replace(/</g, "‹").replace(/>/g, "›").slice(0, n);   // YouTube rejects < and > in titles and descriptions
const body = { snippet: { title: clean(meta.title, 100), description: clean(meta.description, 4900), tags: ["GCSE", "revision", "GCSE revision", "study", "quiz", "shorts"], categoryId: "27", defaultLanguage: "en-GB" }, status: { privacyStatus: "public", selfDeclaredMadeForKids: false, embeddable: true } };
const size = statSync(file).size;
const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { method: "POST", headers: { authorization: "Bearer " + tok.access_token, "content-type": "application/json; charset=UTF-8", "x-upload-content-length": String(size), "x-upload-content-type": "video/mp4" }, body: JSON.stringify(body) });
if (!start.ok) { console.log("YouTube refused the upload:", start.status, (await start.text()).slice(0, 400)); process.exit(1); }
const up = await fetch(start.headers.get("location"), { method: "PUT", headers: { "content-length": String(size), "content-type": "video/mp4" }, body: readFileSync(file) });
const out = await up.json().catch(() => ({}));
if (!up.ok) { console.log("Upload failed:", up.status, JSON.stringify(out).slice(0, 400)); process.exit(1); }
console.log(`Uploaded https://youtu.be/${out.id} (status: ${out.status && out.status.privacyStatus})`);
markUploaded("youtube");
if (out.status && out.status.privacyStatus !== "public") console.log("Note: it is private because the YouTube API project has not passed Google's audit yet. Make it public in YouTube Studio.");
