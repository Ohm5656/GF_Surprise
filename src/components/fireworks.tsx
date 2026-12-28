"use client";

import { useEffect, useRef } from "react";
import { assetUrl } from "@/lib/assets";

type Particle = {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; color: string; size: number;
};
type Rocket = { x: number; y: number; targetY: number; speed: number; color: string };

export function Fireworks({ active, motion }: { active: boolean; motion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !motion) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let width = 0;
    let height = 0;
    let frame = 0;
    let previousTime = 0;
    let nextLaunch = 0;
    const particles: Particle[] = [];
    const rockets: Rocket[] = [];
    const colors = ["#f7d879", "#b5a7ff", "#e7ccff", "#a5ccff", "#ffcae4"];

    function resize() {
      if (!canvas || !context) return;
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function burst(rocket: Rocket) {
      const count = width < 600 ? 42 : 64;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const speed = 30 + Math.random() * (width < 600 ? 85 : 135);
        const life = 1.2 + Math.random() * 1.2;
        particles.push({
          x: rocket.x, y: rocket.y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          life, maxLife: life, color: rocket.color, size: 0.6 + Math.random() * 1.1,
        });
      }
    }
    function draw(time: number) {
      if (!context) return;
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.04) : 0.016;
      previousTime = time;
      context.clearRect(0, 0, width, height);
      if (document.hidden) {
        frame = requestAnimationFrame(draw);
        return;
      }
      if (time > nextLaunch && particles.length < 350) {
        rockets.push({
          x: width * (0.06 + Math.random() * 0.88), y: height + 10,
          targetY: height * (0.08 + Math.random() * 0.46),
          speed: height * (0.5 + Math.random() * 0.25),
          color: colors[Math.floor(Math.random() * colors.length)],
        });
        nextLaunch = time + 550 + Math.random() * 650;
      }
      context.globalCompositeOperation = "lighter";
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rocket = rockets[i];
        rocket.y -= rocket.speed * delta;
        const trail = context.createLinearGradient(rocket.x, rocket.y, rocket.x, rocket.y + 65);
        trail.addColorStop(0, rocket.color);
        trail.addColorStop(1, "transparent");
        context.fillStyle = trail;
        context.fillRect(rocket.x, rocket.y, 1.5, 65);
        if (rocket.y <= rocket.targetY) {
          burst(rocket);
          rockets.splice(i, 1);
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        const oldX = particle.x;
        const oldY = particle.y;
        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.vx *= Math.pow(0.985, delta * 60);
        particle.vy += 30 * delta;
        particle.life -= delta;
        context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
        context.strokeStyle = particle.color;
        context.lineWidth = particle.size;
        context.beginPath();
        context.moveTo(oldX, oldY);
        context.lineTo(particle.x + particle.vx * 0.025, particle.y + particle.vy * 0.025);
        context.stroke();
        if (particle.life <= 0) particles.splice(i, 1);
      }
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
      frame = requestAnimationFrame(draw);
    }
    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      context.clearRect(0, 0, width, height);
    };
  }, [active, motion]);

  return (
    <div className={`fireworks ${active ? "is-active" : ""}`} aria-hidden="true">
      <canvas ref={canvasRef} />
      {[0, 1, 2, 3, 4].map((i) => (
        <img key={i} src={assetUrl("decor/firework-burst.svg")} alt=""
          className={`svg-burst burst-${i}`} />
      ))}
    </div>
  );
}
