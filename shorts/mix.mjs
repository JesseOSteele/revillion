// Turns the raw recording into the finished clip: trim, scale 2x with hard pixels, music with a fade out, sound effects on their cues
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const out = process.argv[2], m = JSON.parse(readFileSync(`${out}/meta.json`, "utf8"));
const inputs = ["-ss", String(m.start), "-i", m.video, "-stream_loop", "-1", "-i", `shorts/music/${m.track}.mp3`];
const chains = [`[1:a]atrim=0:${m.secs},volume=0.7,afade=t=out:st=${Math.max(0, m.secs - 2.5)}:d=2.5[m]`];
m.cues.forEach((c, i) => {
  inputs.push("-i", `shorts/sfx/${c.name}.wav`);
  chains.push(`[${i + 2}:a]volume=${c.name === "tick" ? 0.45 : 0.6},adelay=${Math.round(c.at * 1000)}:all=1[s${i}]`);
});
chains.push(`[m]${m.cues.map((_, i) => `[s${i}]`).join("")}amix=inputs=${m.cues.length + 1}:duration=first:normalize=0,alimiter=limit=0.95[a]`);
chains.push("[0:v]scale=1080:1920:flags=neighbor,format=yuv420p[v]");
execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...inputs, "-filter_complex", chains.join(";"), "-map", "[v]", "-map", "[a]", "-t", String(m.secs), "-r", "30",
  "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", `${out}/revillion-short.mp4`], { stdio: "inherit" });
writeFileSync(`${out}/title.txt`, m.title);
writeFileSync(`${out}/description.txt`, m.description);
