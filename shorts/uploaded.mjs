// Remembers when each clip was last uploaded (shorts/uploaded.json, committed by the workflow), so re-running the job
// within 12 hours does not post duplicates. Set FORCE_UPLOAD=true to post anyway.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const FILE = "shorts/uploaded.json";
const load = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {});
const key = (platform) => `${platform}-${process.env.CLIP_DIR && process.env.CLIP_DIR.endsWith("-b") ? "b" : "a"}`;
// "Already posted" means within the last 12 hours, not "same date": GitHub can start a scheduled run many hours late
export const alreadyUploaded = (platform) => process.env.FORCE_UPLOAD !== "true" && Date.now() - (Date.parse(load()[key(platform)]) || 0) < 12 * 3600e3;
export const markUploaded = (platform) => { const d = load(); d[key(platform)] = new Date().toISOString(); writeFileSync(FILE, JSON.stringify(d, null, 1) + "\n"); };
