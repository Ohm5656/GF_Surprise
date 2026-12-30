// Rebuild only from the user's supplied files. Requires ffmpeg on PATH.
// Usage: node scripts/prepare-sounds.mjs "C:/path/to/source/files"
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";

const sourceDirectory = resolve(process.argv[2] ?? "../");
const outputDirectory = resolve("public/sounds");
mkdirSync(outputDirectory, { recursive: true });
const clips = [
  ["typing-a", "u_e4z0l99adk-typing-sound-359867.mp3", 2.448, 2.533, .008],
  ["typing-b", "u_e4z0l99adk-typing-sound-359867.mp3", 3.485, 3.570, .008],
  ["typing-c", "u_e4z0l99adk-typing-sound-359867.mp3", 4.265, 4.350, .008],
  ["ui-open", "chisper-ui-modal-open-chime-634807.mp3", .015, .515, .045],
  ["mistake", "lesiakower-error-mistake-sound-effect-incorrect-answer-437420.mp3", .018, 1.078, .080],
  ["puzzle-complete", "dragon-studio-correct-472358 (1).mp3", .015, 1.035, .090],
  ["firework-launch", "tommylynn-cake-firework-and-mortars-1-371028.mp3", .095, .355, .055],
  ["firework-burst-a", "firework.mp4", .310, 1.450, .160],
  ["firework-burst-b", "tommylynn-cake-firework-and-mortars-1-371028.mp3", 5.710, 6.850, .180],
  ["firework-finale", "tommylynn-cake-firework-and-mortars-1-371028.mp3", 12.480, 13.850, .220],
  ["photo-whoosh", "freesound_community-whoosh-6316.mp3", .040, .480, .030],
  ["memory-insert", "alexis_gaming_cam-camera-appareil-photo-prise-shot-346097.mp3", .170, .940, .060],
  ["rail-start", "freesound_community-winfantasia-6912.mp3", .040, 3.240, .120],
];
const rate = 44100;
const provenance = [];
for (const [name, source, start, end, fadeOut] of clips) {
  // Some supplied MP3s decode above 0 dBFS. Catch those spikes before matching
  // levels so a single overload does not make the rest of the effect inaudible.
  const result = spawnSync("ffmpeg", ["-v", "error", "-i", join(sourceDirectory, source), "-vn", "-af", `atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,alimiter=limit=0.8:level=false:attack=1:release=50:latency=true`, "-ac", "1", "-ar", String(rate), "-f", "f32le", "pipe:1"], { maxBuffer: 20_000_000 });
  if (result.status !== 0) throw new Error(result.stderr?.toString() ?? "ffmpeg failed");
  const count = result.stdout.length / 4;
  let peak = 0;
  for (let i = 0; i < count; i++) peak = Math.max(peak, Math.abs(result.stdout.readFloatLE(i * 4)));
  if (peak < .0001) throw new Error(`${name}: selected region is silent`);
  const gain = 10 ** (-4 / 20) / peak;
  const pcm = Buffer.alloc(count * 2);
  for (let i = 0; i < count; i++) {
    const envelope = Math.min(1, i / (rate * .0015), (count - 1 - i) / (rate * fadeOut));
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, result.stdout.readFloatLE(i * 4) * gain * envelope)) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF"); header.writeUInt32LE(36 + pcm.length, 4); header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(pcm.length, 40);
  writeFileSync(join(outputDirectory, `${name}.wav`), Buffer.concat([header, pcm]));
  provenance.push({ file: `${name}.wav`, source, startSeconds: start, endSeconds: end, fadeOutSeconds: fadeOut, durationSeconds: count / rate, limitedPeakDb: Number((20 * Math.log10(peak)).toFixed(2)), normalizationDb: -4 });
}
writeFileSync(join(outputDirectory, "sources.json"), JSON.stringify(provenance, null, 2) + "\n");
console.log(`Prepared ${clips.length} short, normalized sound effects.`);
