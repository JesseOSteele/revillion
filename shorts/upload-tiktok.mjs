// Posts the clip to TikTok through Buffer (free plan includes the API). Needs one secret: BUFFER_API_KEY, with a TikTok channel connected in Buffer.
// Without it this says so and exits, so the rest of the job still works.
import { readFileSync } from "node:fs";
import { alreadyUploaded, markUploaded } from "./uploaded.mjs";
const key = (process.env.BUFFER_API_KEY || "").trim();
if (!key) { console.log("Buffer key not set, skipping TikTok"); process.exit(0); }
if (!/^[\x21-\x7e]+$/.test(key)) { console.log("BUFFER_API_KEY has spaces or symbols such as dots in it. The masked key was probably copied: make a new key in Buffer, use its copy button and update the secret."); process.exit(1); }
if (alreadyUploaded("tiktok")) { console.log("Already uploaded recently, skipping (set FORCE_UPLOAD to post again)"); process.exit(0); }
const dir = process.env.CLIP_DIR || "shorts/out", meta = JSON.parse(readFileSync(dir + "/meta.json", "utf8"));
const tag = dir.endsWith("-b") ? "latest-short-b" : "latest-short";
const url = `https://github.com/${process.env.GITHUB_REPOSITORY || "JesseOSteele/revillion"}/releases/download/${tag}/revillion-short.mp4`;
const fail = (msg, o) => { console.log(msg, JSON.stringify(o).slice(0, 600)); process.exit(1); };
const api = async (query, variables) => {
  const r = await fetch("https://api.buffer.com", { method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" }, body: JSON.stringify({ query, variables }) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { fail("Buffer did not answer with JSON:", { status: r.status, t: t.slice(0, 300) }); }
  return j;
};
const a = await api("query { account { organizations { id } } }");
if (!a.data) fail("Buffer refused the key:", a.errors || a);
let channel;
for (const o of a.data.account.organizations) {
  const c = await api("query($input: ChannelsInput!) { channels(input: $input) { id service name } }", { input: { organizationId: o.id } });
  if (!c.data) fail("Could not list Buffer channels:", c.errors || c);
  channel = c.data.channels.find((x) => String(x.service).toLowerCase() === "tiktok");
  if (channel) break;
}
if (!channel) fail("No TikTok channel is connected in Buffer", {});
const input = { channelId: channel.id, text: meta.caption, schedulingType: "automatic", mode: "shareNow", assets: [{ video: { url } }] };
const post = (i) => api("mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }", { input: i });
let p = await post(input);
if (p.errors && JSON.stringify(p.errors).includes("needsApproval")) p = await post({ ...input, needsApproval: false });
const out = p.data && p.data.createPost;
if (!out || !out.post) fail("Buffer did not accept the post:", p.errors || out);
console.log("Sent to TikTok through Buffer, post id " + out.post.id);
markUploaded("tiktok");
