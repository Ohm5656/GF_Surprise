"use client";

import { useEffect, useRef } from "react";
import presets from "@/config/motion/fireworks-presets.json";
import { durations, type SceneClock } from "@/lib/scene-clock";
import { useAudioEffects } from "@/lib/use-experience-audio";

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; glitter: boolean; secondary: boolean };
type Rocket = { x: number; targetX: number; targetY: number; progress: number; launchedAt: number; duration: number; preset: keyof typeof presets.presets };

export function Fireworks({ clock, reducedMotion }: { clock: SceneClock; reducedMotion: boolean }) {
  const audio = useAudioEffects();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let width = 0, height = 0, cueIndex = 0, quietAt = 0, lastScene = "intro";
    const particles: Particle[] = [], rockets: Rocket[] = [];
    const light: { x: number; y: number; age: number; color: string }[] = [];
    const mobile = window.innerWidth < 601;
    const lowPower = (navigator.hardwareConcurrency || 4) <= 4;
    const limit = reducedMotion ? 60 : mobile || lowPower ? presets.performance.maxActiveParticlesMobile : presets.performance.maxActiveParticlesDesktop;
    const pool: Particle[] = Array.from({ length: limit }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, color: "", size: 0, glitter: false, secondary: false }));
    function resize() {
      width = window.innerWidth; height = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas!.width = width * dpr; canvas!.height = height * dpr; ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function emit(x: number, y: number, vx: number, vy: number, color: string, life: number, size: number, secondary = false) {
      const p = pool.pop(); if (!p) return;
      Object.assign(p, { x, y, vx, vy, color, life, max: life, size, secondary, glitter: Math.random() < .2 }); particles.push(p);
    }
    function burst(x: number, y: number, name: keyof typeof presets.presets, quiet: boolean) {
      if (!quiet) audio?.play(name === "finale" ? "firework-finale" : name === "violetGold" || name === "goldPalm" || name === "blueGold" ? "firework-burst-b" : "firework-burst-a", x / width * 2 - 1);
      const preset = presets.presets[name];
      const count = reducedMotion ? 12 : quiet ? 70 : mobile || lowPower ? 125 : 230;
      const radius = Math.min(width, height) * (quiet ? .17 : name === "finale" ? .47 : .35);
      light.push({ x, y, age: 0, color: preset.colors[0] });
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, speed = radius * Math.sqrt(Math.random()) * (name.includes("Willow") ? .7 : 1.2);
        emit(x, y, Math.cos(a) * speed, Math.sin(a) * speed, preset.colors[i % preset.colors.length], 1.4 + Math.random() * 2.3, reducedMotion ? 1 : 1.4 + Math.random() * 1.5);
      }
    }
    resize(); window.addEventListener("resize", resize);
    const unsubscribe = clock.onFrame(frame => {
      if (frame.paused || document.hidden) return;
      const { scene, elapsed, total } = frame, dt = frame.delta / 1000;
      if (scene !== lastScene) {
        if (scene === "intro") { particles.forEach(p => pool.push(p)); particles.length = 0; rockets.length = 0; light.length = 0; cueIndex = 0; }
        if (scene === "fireworks") cueIndex = 0;
        quietAt = total + 200; lastScene = scene;
      }
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < 65; i++) {
        ctx.globalAlpha = reducedMotion ? .2 : .15 + .2 * Math.sin(total / 1500 + i) ** 2;
        ctx.fillStyle = "#e8edff"; ctx.fillRect(((i * 167.71) % 997) / 997 * width, ((i * 87.31) % 719) / 900 * height, i % 5 ? 1 : 1.6, 1.3);
      }
      ctx.globalAlpha = 1;
      const quiet = scene.startsWith("memory-") || scene === "letter-transition";
      ctx.globalCompositeOperation = "lighter";
      if (scene === "intro" || scene === "spark") {
        const p = scene === "intro" ? 1 : Math.min(1, elapsed / 1500);
        const x = width * .5, y = scene === "intro" ? height * .52 : height * (.92 - .4 * (1 - (1 - p) ** 3));
        if (scene === "spark" && !reducedMotion) for (let i = 0; i < 5; i++) {
          const line = ctx.createLinearGradient(width * .5, height * .94, x, y);
          line.addColorStop(0, "#b4cdff00"); line.addColorStop(1, "#e8eeffb0"); ctx.strokeStyle = line; ctx.lineWidth = i === 2 ? 2 : .8;
          ctx.beginPath(); ctx.moveTo(width * (.38 + i * .06), height * .94); ctx.quadraticCurveTo(width * (.4 + i * .05), height * .66, x, y); ctx.stroke();
        }
        const r = scene === "intro" ? 8 : 10 + p * 26;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2); g.addColorStop(0, "#e6edff9f"); g.addColorStop(1, "#bdd4ff00"); ctx.fillStyle = g; ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
        ctx.strokeStyle = "#fffef3"; ctx.lineWidth = 1.4;
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * (i % 3 ? .5 : 1), y + Math.sin(a) * r * (i % 3 ? .5 : 1)); ctx.stroke(); }
      }
      if (scene === "fireworks") while (cueIndex < presets.cues.length && elapsed >= presets.cues[cueIndex].at) {
        const cue = presets.cues[cueIndex++];
        audio?.play("firework-launch", cue.launchX * 2 - 1);
        rockets.push({ x: width * cue.launchX, targetX: width * cue.burstX, targetY: height * cue.burstY, progress: 0, launchedAt: cue.at, duration: cue.burstAt, preset: cue.preset as keyof typeof presets.presets });
      }
      if (quiet && total >= quietAt) { burst(width * (.1 + Math.random() * .8), height * (.16 + Math.random() * .35), Math.random() < .5 ? "cyanPeony" : "goldPalm", true); quietAt = total + (reducedMotion ? 4000 : 2100); }
      const intensity = reducedMotion ? .22 : quiet ? .32 : scene === "puzzle" || scene === "puzzle-complete" || scene === "letter" ? .05 : scene === "greeting" ? Math.max(0, 1 - elapsed / durations.greeting) : 1;
      for (let i = light.length - 1; i >= 0; i--) {
        const l = light[i]; l.age += dt;
        const r = Math.min(width, height) * (.18 + l.age * .1), alpha = Math.max(0, 1 - l.age / 1.8) * intensity;
        const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r); g.addColorStop(0, `${l.color}28`); g.addColorStop(1, `${l.color}00`);
        ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
        // A slow, diffuse cloud outlasts the bright bloom.
        ctx.save(); ctx.translate(l.x + l.age * 12, l.y + l.age * 9); ctx.scale(1, .5);
        const smoke = ctx.createRadialGradient(0, 0, 0, 0, 0, r * .55); smoke.addColorStop(0, "#c6c7e930"); smoke.addColorStop(1, "#c6c7e900");
        ctx.globalAlpha = alpha * .3; ctx.fillStyle = smoke; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
        if (l.age > 1.8) light.splice(i, 1);
      }
      ctx.globalAlpha = intensity;
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]; r.progress = scene === "fireworks" ? (elapsed - r.launchedAt) / r.duration : r.progress + frame.delta / r.duration;
        const p = Math.min(1, r.progress), x = r.x + (r.targetX - r.x) * p, y = height * .94 + (r.targetY - height * .94) * p;
        if (!reducedMotion) {
          const g = ctx.createLinearGradient(x, y, x, y + 140); g.addColorStop(0, "#ffffff"); g.addColorStop(.15, "#dce9ffa0"); g.addColorStop(1, "#bad9ff00"); ctx.fillStyle = g; ctx.fillRect(x - 1.6, y, 3.2, 140);
          ctx.shadowBlur = 12; ctx.shadowColor = "#d6e7ff"; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        }
        if (p === 1) { burst(x, y, r.preset, false); rockets.splice(i, 1); }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i], ox = p.x, oy = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.exp(-.55 * dt); p.vy = p.vy * Math.exp(-.32 * dt) + 42 * dt; p.life -= dt;
        ctx.globalAlpha = Math.max(0, p.life / p.max) * intensity * (p.glitter && !reducedMotion ? .65 + .35 * Math.sin(total * .01 + i) ** 2 : 1);
        ctx.lineWidth = p.size; ctx.strokeStyle = p.color; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(ox - p.vx * .07, oy - p.vy * .07); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * .8, 0, Math.PI * 2); ctx.fill();
        if (!p.secondary && p.glitter && p.life < p.max * .55 && !reducedMotion) {
          p.secondary = true; for (let j = 0; j < 3; j++) emit(p.x, p.y, (Math.random() - .5) * 45, (Math.random() - .5) * 45, "#ffeab5", .3 + Math.random() * .4, .9, true);
        }
        if (p.life <= 0) { pool.push(p); particles.splice(i, 1); }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      canvas.dataset.phase = scene === "intro" ? "waiting" : scene;
      canvas.dataset.elapsed = String(Math.round(scene === "fireworks" ? durations.spark + elapsed : elapsed));
      canvas.dataset.particles = String(particles.length); canvas.dataset.limit = String(limit);
    });
    return () => { unsubscribe(); window.removeEventListener("resize", resize); ctx.clearRect(0, 0, width, height); };
  }, [clock, reducedMotion, audio]);
  return <div className="fireworks is-active" aria-hidden="true"><canvas ref={canvasRef} /></div>;
}
