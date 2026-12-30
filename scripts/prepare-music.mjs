// Extract only the user-provided recording. Requires ffmpeg on PATH.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";

const sourceDirectory = resolve(process.argv[2] ?? "../");
const outputDirectory = resolve("public/sounds");
mkdirSync(outputDirectory, { recursive: true });
const source = "820300775.036142.mp4";
const start = 1.10, end = 171.60, duration = end - start;
const result = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", join(sourceDirectory, source), "-vn", "-af", `atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,loudnorm=I=-18:TP=-3:LRA=11,afade=t=in:d=0.08,afade=t=out:st=${duration - .25}:d=0.25`, "-ar", "32000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "128k", join(outputDirectory, "memory-music.mp3")], { maxBuffer: 5_000_000 });
if (result.status !== 0) throw new Error(result.stderr?.toString() ?? "ffmpeg failed");
writeFileSync(join(outputDirectory, "music-source.json"), JSON.stringify({ file: "memory-music.mp3", source, startSeconds: start, endSeconds: end, durationSeconds: duration, sampleRate: 32000, channels: 2, integratedLufs: -18, truePeakDb: -3, crossfadeSeconds: 2.5 }, null, 2) + "\n");
console.log(`Prepared ${duration.toFixed(2)} seconds of the supplied recording.`);
