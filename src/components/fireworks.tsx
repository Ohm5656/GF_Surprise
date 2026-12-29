"use client";

import { useEffect, useRef } from "react";

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; sparkle: boolean };
type Rocket = { x: number; y: number; target: number; speed: number; color: string; radius: number };
type Props = { mode: "intro" | "opening" | "celebration"; running: boolean; reducedMotion: boolean; onComplete: () => void };

/** One simulation clock owns the opening, so pausing never skips a cue. */
export function Fireworks(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controls = useRef(props);
  useEffect(() => { controls.current = props; }, [props]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let width = 0, height = 0, frame = 0, previous = 0, elapsed = 0, idle = 0, launchAt = 5100;
    let firstPair = false, completed = false;
    const particles: Particle[] = [], rockets: Rocket[] = [];
    const colors = ["#bc90ff", "#81c6ff", "#8af5ba", "#ffa6df", "#ffe3a0", "#f5f2ff"];

    function resize() {
      width = window.innerWidth; height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = width * ratio; canvas!.height = height * ratio;
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function burst(x: number, y: number, color: string, radius: number) {
      const reduced = controls.current.reducedMotion;
      const count = reduced ? 12 : width < 600 ? 90 : 150;
      for (let layer = 0; layer < (reduced ? 1 : 3); layer++) {
        for (let i = 0; i < count; i++) {
          const angle = Math.PI * 2 * i / count + layer * .14;
          const velocity = radius * (.52 + layer * .32) * (.92 + Math.random() * .12);
          const life = 1.6 + Math.random() * 1.2;
          particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life, max: life, color: layer === 1 ? colors[(colors.indexOf(color) + 2) % colors.length] : color, size: .7 + Math.random(), sparkle: i % 4 === 0 });
        }
      }
    }

    function launch(x: number, target: number, color: string) {
      rockets.push({ x: width * x, y: height * .94, target: height * target, speed: height * .85, color, radius: Math.min(width, height) * .34 });
    }

    function star(x: number, y: number, radius: number, alpha: number) {
      ctx!.globalAlpha = alpha;
      const glow = ctx!.createRadialGradient(x, y, 0, x, y, radius * 1.6);
      glow.addColorStop(0, "#ffffffb0"); glow.addColorStop(.15, "#cfdcff50"); glow.addColorStop(1, "#a5baff00");
      ctx!.fillStyle = glow; ctx!.fillRect(x - radius * 1.6, y - radius * 1.6, radius * 3.2, radius * 3.2);
      ctx!.fillStyle = "#fffef2";
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        const length = radius * (i % 3 === 0 ? 1 : .5);
        ctx!.beginPath(); ctx!.moveTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        ctx!.lineTo(x + Math.cos(angle + Math.PI / 2) * 1.7, y + Math.sin(angle + Math.PI / 2) * 1.7);
        ctx!.lineTo(x - Math.cos(angle + Math.PI / 2) * 1.7, y - Math.sin(angle + Math.PI / 2) * 1.7); ctx!.fill();
      }
      ctx!.globalAlpha = 1;
    }

    function draw(time: number) {
      const { mode, running, reducedMotion, onComplete } = controls.current;
      const dt = previous ? Math.min((time - previous) / 1000, .05) : 0;
      previous = time;
      frame = requestAnimationFrame(draw);
      if (!running || document.hidden) return;
      ctx!.clearRect(0, 0, width, height);
      idle += dt;
      if (mode !== "intro") elapsed += dt * 1000 * (reducedMotion ? 3 : 1);
      const phase = mode === "intro" ? "waiting" : elapsed < 4500 ? "spark" : elapsed < 5500 ? "rockets" : elapsed < 11500 ? "fireworks" : "text";
      canvas!.dataset.phase = phase;
      canvas!.dataset.elapsed = String(Math.round(elapsed));

      // Separate, faint star field; the skyline remains behind the canvas.
      for (let i = 0; i < 52; i++) {
        const x = ((i * 167.71) % 997) / 997 * width, y = ((i * 87.31) % 719) / 900 * height;
        ctx!.globalAlpha = reducedMotion ? .22 : .12 + .2 * Math.sin(idle * .55 + i) ** 2;
        ctx!.fillStyle = "#d9e4ff"; ctx!.fillRect(x, y, i % 5 === 0 ? 1.5 : 1, 1);
      }
      ctx!.globalAlpha = 1;
      if (mode === "intro") { star(width * .5, height * .52, 9, .7); return; }
      if (elapsed < 4500) {
        const progress = Math.min(elapsed / 1900, 1), x = width * .5, y = height * (.9 - .38 * progress);
        if (!reducedMotion) {
          for (let i = 0; i < 3; i++) {
            const startX = width * (.45 + i * .05);
            const line = ctx!.createLinearGradient(startX, height * .94, x, y);
            line.addColorStop(0, "#c2d6ff00"); line.addColorStop(1, "#e7ecff9a");
            ctx!.strokeStyle = line; ctx!.lineWidth = i === 1 ? 1.6 : .65;
            ctx!.beginPath(); ctx!.moveTo(startX, height * .94); ctx!.quadraticCurveTo(startX, height * .7, x, y); ctx!.stroke();
          }
        }
        star(x, y, reducedMotion ? 12 : 9 + progress * 28, Math.min(1, elapsed / 600));
      }
      if (elapsed >= 4500 && !firstPair) { launch(.72, .18, colors[0]); launch(.43, .32, colors[1]); firstPair = true; }
      if (elapsed >= launchAt && elapsed < 9800 && particles.length < (width < 600 ? 1400 : 2600)) {
        launch(.12 + Math.random() * .76, .14 + Math.random() * .38, colors[Math.floor(Math.random() * colors.length)]);
        launchAt = elapsed + (reducedMotion ? 1800 : 430 + Math.random() * 180);
      }
      ctx!.globalCompositeOperation = "lighter";
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rocket = rockets[i]; rocket.y -= rocket.speed * dt * (reducedMotion ? 3 : 1);
        if (!reducedMotion) {
          const gradient = ctx!.createLinearGradient(rocket.x, rocket.y, rocket.x, rocket.y + 110);
          gradient.addColorStop(0, "#fffef4"); gradient.addColorStop(.2, rocket.color); gradient.addColorStop(1, "transparent");
          ctx!.fillStyle = gradient; ctx!.fillRect(rocket.x - 1, rocket.y, 2, 110);
          star(rocket.x, rocket.y, 4, .9);
        }
        if (rocket.y <= rocket.target) { burst(rocket.x, rocket.y, rocket.color, rocket.radius); rockets.splice(i, 1); }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i], oldX = p.x, oldY = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= Math.exp(-.68 * dt); p.vy = p.vy * Math.exp(-.5 * dt) + 25 * dt; p.life -= dt;
        const fade = Math.min(1, Math.max(0, (13000 - elapsed) / 2500));
        ctx!.globalAlpha = Math.max(0, p.life / p.max) * fade * (reducedMotion ? .25 : p.sparkle ? .6 + .4 * Math.sin(elapsed * .013 + i) ** 2 : 1);
        ctx!.strokeStyle = p.color; ctx!.lineWidth = p.size;
        ctx!.beginPath(); ctx!.moveTo(oldX - p.vx * .055, oldY - p.vy * .055); ctx!.lineTo(p.x, p.y); ctx!.stroke();
        if (p.life <= 0) particles.splice(i, 1);
      }
      ctx!.globalAlpha = 1; ctx!.globalCompositeOperation = "source-over";
      if (elapsed >= 11500 && !completed) { completed = true; onComplete(); }
    }
    resize(); window.addEventListener("resize", resize); frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); ctx.clearRect(0, 0, width, height); };
  }, []);

  return <div className="fireworks is-active" aria-hidden="true"><canvas ref={canvasRef} /></div>;
}
