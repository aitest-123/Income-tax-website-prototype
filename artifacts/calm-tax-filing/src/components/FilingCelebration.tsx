import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Sparkles, X, Download, ShieldCheck } from 'lucide-react';

interface ConfettiParticle {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rotation: number;
  rotationSpeed: number;
  color: string;
  opacity: number;
}

export function FilingCelebration({
  onDismiss,
  autoDismissMs = 6000
}: {
  onDismiss?: () => void;
  autoDismissMs?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(true);

  const colors = [
    '#14b8a6', // teal
    '#f59e0b', // amber / gold
    '#10b981', // emerald
    '#6366f1', // indigo
    '#ec4899', // rose
    '#3b82f6', // blue
  ];

  const handleDismiss = () => {
    setVisible(false);
    onDismiss?.();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    // Generate confetti particles
    const particleCount = Math.min(100, Math.floor(width / 12));
    const particles: ConfettiParticle[] = [];

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: width / 2 + (Math.random() - 0.5) * 200,
        y: height * 0.35 + (Math.random() - 0.5) * 80,
        w: Math.random() * 8 + 6,
        h: Math.random() * 5 + 4,
        vx: (Math.random() - 0.5) * 14,
        vy: Math.random() * -12 - 4,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 8,
        color: colors[Math.floor(Math.random() * colors.length)],
        opacity: 1
      });
    }

    let animId: number;
    let startTime = performance.now();

    const render = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      ctx.clearRect(0, 0, width, height);

      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28; // gravity
        p.vx *= 0.99; // drag
        p.rotation += p.rotationSpeed;

        if (elapsed > 2.5) {
          p.opacity = Math.max(0, p.opacity - 0.015);
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (elapsed < 4.5) {
        animId = requestAnimationFrame(render);
      }
    };

    animId = requestAnimationFrame(render);

    const timer = setTimeout(() => {
      handleDismiss();
    }, autoDismissMs);

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animId);
      clearTimeout(timer);
    };
  }, [autoDismissMs]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[80] pointer-events-none flex flex-col items-center justify-start pt-16 sm:pt-24 px-4 overflow-hidden"
      aria-live="polite"
    >
      {/* Fullscreen particle canvas (non-blocking) */}
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* Robinhood-style Celebration Banner (Interactive & Dismissible) */}
      <div
        className="pointer-events-auto relative max-w-lg w-full rounded-3xl border-2 border-emerald-500/40 bg-card/95 backdrop-blur-xl shadow-2xl p-6 sm:p-7 space-y-4 animate-in slide-in-from-top-6 duration-300"
        role="alert"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                <Sparkles size={11} /> Successful Submission
              </div>
              <h3 className="text-base font-bold text-foreground mt-1">ITR Return Successfully Filed!</h3>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary cursor-pointer"
            aria-label="Dismiss celebration"
          >
            <X size={17} />
          </button>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Your Income Tax Return for Assessment Year <strong>2025-26</strong> has been compiled and digitally signed. A simulation confirmation has been logged to your local audit trail.
        </p>

        <div className="rounded-xl border bg-secondary/30 p-3 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-primary" />
            <span className="font-mono text-[11px]">Ack: <strong>ITR2025-88492017</strong></span>
          </div>
          <span className="text-[10px] text-muted-foreground font-mono">Today IST</span>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            onClick={handleDismiss}
            className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 cursor-pointer"
          >
            Continue to Return Summary
          </button>
        </div>
      </div>
    </div>
  );
}
