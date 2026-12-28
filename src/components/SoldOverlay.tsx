'use client';

import { useEffect, useRef } from 'react';
import type { Player } from '@/lib/types';

interface SoldOverlayProps {
  player: Player;
  winnerLabel: string | null;
  pricePaid: number;
  via: 'BID' | 'RTM' | 'UNSOLD';
  onContinue: () => void;
  isHost: boolean;
}

export function SoldOverlay({
  player,
  winnerLabel,
  pricePaid,
  via,
  onContinue,
  isHost,
}: SoldOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onContinueRef = useRef(onContinue);
  useEffect(() => {
    onContinueRef.current = onContinue;
  }, [onContinue]);

  useEffect(() => {
    const delayMs = via === 'UNSOLD' ? 1400 : 2400;
    const t = setTimeout(() => {
      onContinueRef.current();
    }, delayMs);
    return () => clearTimeout(t);
  }, [player.id, via]);

  void isHost;

  useEffect(() => {
    if (via === 'UNSOLD' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const parent = canvas.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    canvas.width = Math.max(300, rect.width);
    canvas.height = Math.max(260, rect.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const colors = ['#f59e0b', '#e11d48', '#1d4ed8', '#059669', '#facc15', '#06b6d4'];
    const burstCount = player.tier === 'MARQUEE' ? 4 : 2;
    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      color: string;
      alpha: number;
    }> = [];

    for (let b = 0; b < burstCount; b++) {
      const cx = canvas.width * ((b + 1) / (burstCount + 1));
      const cy = canvas.height * (0.28 + (b % 2) * 0.14);
      for (let i = 0; i < 28; i++) {
        const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.2;
        const speed = 2.2 + Math.random() * 3.8;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2.5 + Math.random() * 2.5,
          color: colors[i % colors.length],
          alpha: 1,
        });
      }
    }

    let rafId = 0;
    let frames = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.08;
        pt.alpha = Math.max(0, pt.alpha - 0.017);
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frames++;
      if (frames < 70) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [player.tier, via]);

  return (
    <div className="sold-overlay pop-in">
      <canvas ref={canvasRef} className="fx-canvas" />

      <div style={{ position: 'relative', zIndex: 32, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {via !== 'UNSOLD' && (
          <div style={{ marginBottom: 8 }}>
            {player.role === 'BAT' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <svg viewBox="0 0 130 60" width="132" height="60" style={{ overflow: 'visible' }}>
                  <g className="anim-bat">
                    <rect x="24" y="24" width="6.5" height="28" rx="2" fill="#d97706" />
                    <rect x="25.5" y="12" width="3.5" height="14" rx="1" fill="#1e3a8a" />
                  </g>
                  <circle cx="34" cy="36" r="5.5" fill="#e11d48" className="anim-six-ball" />
                </svg>
                <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.1em', color: '#e11d48' }}>
                  SIX! MASTER BLASTER
                </span>
              </div>
            )}
            {player.role === 'BOWL' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <svg viewBox="0 0 100 60" width="110" height="60" style={{ overflow: 'visible' }}>
                  <rect x="36" y="16" width="5" height="36" rx="1.5" fill="#d97706" className="anim-stump-l" />
                  <rect x="47.5" y="16" width="5" height="36" rx="1.5" fill="#f59e0b" />
                  <rect x="59" y="16" width="5" height="36" rx="1.5" fill="#d97706" className="anim-stump-r" />
                  <rect x="35" y="11" width="14" height="3.5" rx="1" fill="#e11d48" />
                  <rect x="51" y="11" width="14" height="3.5" rx="1" fill="#e11d48" />
                </svg>
                <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.1em', color: '#1d4ed8' }}>
                  TIMBER! CLEAN BOWLED
                </span>
              </div>
            )}
            {player.role === 'AR' && (
              <div style={{ textAlign: 'center' }}>
                <div className="anim-bolt">⚡</div>
                <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.1em', color: '#d97706' }}>
                  3D IMPACT ALL-ROUNDER
                </span>
              </div>
            )}
            {player.role === 'WK' && (
              <div style={{ textAlign: 'center' }}>
                <div className="anim-bolt">🧤</div>
                <span style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.1em', color: '#059669' }}>
                  SAFE HANDS · KEEPER
                </span>
              </div>
            )}
          </div>
        )}

        <div className={`sold-stamp ${via === 'UNSOLD' ? 'unsold-stamp' : ''}`}>
          {via === 'UNSOLD' ? 'UNSOLD' : via === 'RTM' ? 'RTM STEAL!' : 'SOLD!'}
        </div>

        <div style={{ marginTop: 12, fontSize: 18, fontWeight: 900, color: 'var(--ink)' }}>
          {player.name}
          {winnerLabel ? ` → ${winnerLabel}` : ''}
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-soft)', marginTop: 3 }}>
          {via === 'UNSOLD'
            ? 'Queued for the accelerated unsold round'
            : `Hammer price: ₹${pricePaid.toFixed(1)} Cr · ${player.tier} ${player.role}`}
        </div>

        <div
          style={{
            marginTop: 14,
            fontSize: 12,
            fontWeight: 700,
            color: 'var(--ink-muted)',
            letterSpacing: '0.02em',
          }}
        >
          Next player coming up automatically…
        </div>
      </div>
    </div>
  );
}
