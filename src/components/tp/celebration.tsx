"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type CelebrationProps = {
  /** The stamp word ("จ่ายแล้ว", "ปิดทริป"). Leave out for the tick alone. */
  stamp?: string;
  /** Confetti over the whole screen, in the four primaries. On by default. */
  confetti?: boolean;
  /** The end frame with no motion and no confetti: for a revisit, after it has played once. */
  still?: boolean;
  className?: string;
};

/**
 * Only when money is done: a Slip confirmed, a Settlement completed, a Trip closed.
 * Plays once on mount (remount it with a new `key` to replay; never on revisits).
 * Under reduced motion it shows the end frame: tick drawn, stamp down, no confetti.
 * Decorative: the screen's heading says what happened.
 */
export function Celebration({ stamp, confetti = true, still = false, className }: CelebrationProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const css = getComputedStyle(el);
    const colors = ["--sun", "--cobalt", "--tomato", "--ink"].map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
    let stop = () => {};
    // Fire as the tick lands (pop 0.5s), from the tick's centre.
    const start = setTimeout(() => {
      const tick = el.parentElement?.querySelector(".tp-tick")?.getBoundingClientRect();
      stop = runConfetti(el, colors, tick ? { x: tick.left + tick.width / 2, y: tick.top + tick.height / 2 } : undefined);
    }, 380);
    return () => {
      clearTimeout(start);
      stop();
    };
  }, []);

  return (
    <div className={cn(!still && "tp-play", "relative mx-auto grid h-[132px] w-[200px] place-items-center", className)} aria-hidden="true">
      <div className="tp-tick grid size-[104px] place-items-center rounded-full bg-sun text-on-sun">
        <svg viewBox="0 0 48 48" className="size-[54%] overflow-visible">
          <path d="M9 25 L20 36 L40 13" pathLength={1} />
        </svg>
      </div>
      {stamp ? (
        <span className="tp-stamp absolute right-0.5 bottom-1 inline-block -rotate-6 border-3 border-current bg-surface px-4 pt-2 pb-2.5 font-display text-[22px] leading-none font-extrabold tracking-[-0.02em]">
          {stamp}
        </span>
      ) : null}
      {/* z-40: over the screen, under sheets, their scrim and toasts (z-50), so it never covers an open sheet (B-26). */}
      {confetti && !still ? <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-40 size-full" /> : null}
    </div>
  );
}

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  k: number;
  shape: "c" | "s" | "h" | "q";
  color: string;
  size: number;
  rot: number;
  vr: number;
  flip: number;
  vf: number;
  sway: number;
  sa: number;
};

const SHAPES = ["c", "s", "h", "c", "s", "q"] as const; // discs, squares, half-rounds, outline squares

/** Bauhaus confetti: a burst from the tick plus a rain, with gravity, drag, sway and paper flip. */
function runConfetti(canvas: HTMLCanvasElement, colors: string[], from?: { x: number; y: number }) {
  const ctx = canvas.getContext("2d");
  if (!ctx || colors.length === 0) return () => {};
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const R = Math.random;
  const pieces: Piece[] = [];
  const add = (n: number, burst: boolean) => {
    for (let i = 0; i < n; i++) {
      const shape = SHAPES[i % SHAPES.length] ?? "c";
      let x: number, y: number, vx: number, vy: number, k: number;
      if (burst && from) {
        const a = ((-90 + (R() - 0.5) * 110) * Math.PI) / 180;
        const v = 1250 * (0.5 + R() * 0.65);
        x = from.x + (R() - 0.5) * 30;
        y = from.y;
        vx = Math.cos(a) * v;
        vy = Math.sin(a) * v;
        k = 2.1;
      } else {
        x = R() * W;
        y = -16 - R() * H * 0.6;
        vx = (R() - 0.5) * 90;
        vy = 40 + R() * 120;
        k = 4.2;
      }
      pieces.push({
        x, y, vx, vy, k, shape,
        color: colors[i % colors.length] ?? "#FFD84D",
        size: shape === "q" ? 12 + R() * 8 : 8 + R() * 9,
        rot: R() * 6.28, vr: (R() - 0.5) * 16,
        flip: R() * 6.28, vf: 5 + R() * 11,
        sway: R() * 6.28, sa: 20 + R() * 40,
      });
    }
  };
  add(64, true);
  add(46, false);

  let frame = 0;
  let last = performance.now();
  const step = (t: number) => {
    const dt = Math.min(0.033, (t - last) / 1000);
    last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (!p) continue;
      const drag = Math.exp(-p.k * dt);
      p.vy = (p.vy + 1600 * dt) * drag;
      p.vx *= drag;
      p.flip += p.vf * dt;
      p.sway += 2.6 * dt;
      p.rot += p.vr * dt;
      p.x += (p.vx + Math.sin(p.sway) * p.sa) * dt;
      p.y += p.vy * dt;
      if (p.y > H + 30) {
        pieces.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.flip));
      ctx.fillStyle = ctx.strokeStyle = p.color;
      const s = p.size;
      ctx.beginPath();
      if (p.shape === "c") ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
      else if (p.shape === "s") ctx.rect(-s / 2, -s / 2, s, s);
      else if (p.shape === "h") {
        ctx.arc(0, s / 4, s / 2, Math.PI, 0);
        ctx.closePath();
      } else {
        ctx.lineWidth = 2.5;
        ctx.rect(-s / 2, -s / 2, s, s);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.fill();
      ctx.restore();
    }
    if (pieces.length) frame = requestAnimationFrame(step);
    else ctx.clearRect(0, 0, W, H);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
