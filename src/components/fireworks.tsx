"use client";

import { useEffect, useRef } from "react";
import { assetUrl } from "@/lib/assets";

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; sparkle: boolean };
type Rocket = { x: number; y: number; target: number; speed: number; color: string; radius: number };

export function Fireworks({ active, motion }: { active: boolean; motion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !motion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let width = 0, height = 0, frame = 0, previous = 0, launchAt = 0;
    const particles: Particle[] = [];
    const rockets: Rocket[] = [];
    const colors = ["#c8b4ff", "#a1cbff", "#ffdf9a", "#f0d6ff", "#90dfff"];
    function resize() {
      if (!canvas || !ctx) return;
      width = window.innerWidth; height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio; canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function burst(x: number, y: number, color: string, radius: number) {
      const count = width < 600 ? 65 : 110;
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * 2 * i / count;
        const velocity = radius * (.45 + Math.random() * .55);
        const life = 1.5 + Math.random() * 1.4;
        particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life, max: life, color, size: .7 + Math.random() * 1.1, sparkle: i % 4 === 0 });
      }
    }
    function draw(time: number) {
      if (!ctx) return;
      const dt = previous ? Math.min((time - previous) / 1000, .04) : .016;
      previous = time;
      ctx.clearRect(0, 0, width, height);
      if (document.hidden) { frame = requestAnimationFrame(draw); return; }
      if (time > launchAt && particles.length < (width < 600 ? 600 : 1100)) {
        const side = Math.random() < .5;
        const x = width * (side ? .03 + Math.random() * .25 : .72 + Math.random() * .25);
        rockets.push({ x, y: height + 20, target: height * (.1 + Math.random() * .7), speed: height * (.8 + Math.random() * .3), color: colors[Math.floor(Math.random() * colors.length)], radius: Math.min(width, height) * (.15 + Math.random() * .2) });
        launchAt = time + 180 + Math.random() * 380;
      }
      ctx.globalCompositeOperation = "lighter";
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rocket = rockets[i];
        rocket.y -= rocket.speed * dt;
        const gradient = ctx.createLinearGradient(rocket.x, rocket.y, rocket.x, rocket.y + 100);
        gradient.addColorStop(0, "#ffffff"); gradient.addColorStop(.15, rocket.color); gradient.addColorStop(1, "transparent");
        ctx.fillStyle = gradient; ctx.fillRect(rocket.x - 1, rocket.y, 2, 100);
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(rocket.x, rocket.y, 2, 0, Math.PI * 2); ctx.fill();
        if (rocket.y <= rocket.target) { burst(rocket.x, rocket.y, rocket.color, rocket.radius); rockets.splice(i, 1); }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const oldX = p.x, oldY = p.y;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= Math.exp(-.65 * dt); p.vy = p.vy * Math.exp(-.5 * dt) + 32 * dt; p.life -= dt;
        const alpha = Math.max(0, p.life / p.max);
        ctx.globalAlpha = alpha * (p.sparkle ? .55 + .45 * Math.sin(time * .025 + i) ** 2 : 1);
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
        ctx.beginPath(); ctx.moveTo(oldX - p.vx * .04, oldY - p.vy * .04); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.fillStyle = "#fffdf7"; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * .55, 0, Math.PI * 2); ctx.fill();
        if (p.life <= 0) particles.splice(i, 1);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      frame = requestAnimationFrame(draw);
    }
    resize();
    burst(width * .13, height * .23, "#c6bbff", Math.min(width, height) * .22);
    burst(width * .86, height * .35, "#b0d9ff", Math.min(width, height) * .18);
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resize); ctx.clearRect(0, 0, width, height); };
  }, [active, motion]);

  return <div className={`fireworks ${active ? "is-active" : ""}`} aria-hidden="true">
    <img className="fireworks-overlay" src={assetUrl("decor/fireworks-soft-overlay.png")} alt="" />
    <canvas ref={canvasRef} />
  </div>;
}
