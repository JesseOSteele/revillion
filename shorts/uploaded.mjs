// Remembers which clips were already uploaded today (shorts/uploaded.json, committed by the workflow), so re-running the job
// the same day does not post duplicates. Set FORCE_UPLOAD=true to post anyway.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const FILE = "shorts/uploaded.json";
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const load = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {});
const key = (platform) => `${platform}-${process.env.CLIP_DIR && process.env.CLIP_DIR.endsWith("-b") ? "b" : "a"}`;
export const alreadyUploaded = (platform) => process.env.FORCE_UPLOAD !== "true" && load()[key(platform)] === today;
export const markUploaded = (platform) => { const d = load(); d[key(platform)] = today; writeFileSync(FILE, JSON.stringify(d, null, 1) + "\n"); };
