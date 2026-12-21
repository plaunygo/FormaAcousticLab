import { useEffect, useRef } from 'react';
import { PALETTE } from '../tokens/palette';
import { RADII, TYPOGRAPHY } from '../tokens/layout';
import { lerpArray } from '../math/spring';
import { type FdtdBakeResult } from '../math/mindlinFdtd';

interface OscilloscopeCanvasProps {
  waveform: Float64Array;
  windowMs: number;
  noteMarkersMs: number[];
  fdtdBake: FdtdBakeResult | null;
}

export function OscilloscopeCanvas({
  waveform,
  windowMs,
  noteMarkersMs,
  fdtdBake,
}: OscilloscopeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentWaveRef = useRef<Float64Array>(waveform);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let progress = 0;
    const startWave = currentWaveRef.current;

    const renderFrame = () => {
      progress = Math.min(1, progress + 0.24);
      const interpolated = lerpArray(startWave, waveform, progress);
      currentWaveRef.current = interpolated;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(300, Math.round(rect.width));
      const height = Math.max(160, Math.round(rect.height));

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep laboratory oscilloscope background
      ctx.fillStyle = PALETTE.oscilloscopeBg;
      ctx.fillRect(0, 0, width, height);

      // Calibrated hairline center axis
      const midY = height * 0.5;
      ctx.strokeStyle = PALETTE.oscilloscopeGrid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      // Note onset vertical dashed markers
      const padLeft = Math.round(width * 0.14);
      const drawWidth = width - padLeft - 24;

      ctx.font = `500 11px ${TYPOGRAPHY.fontMono}`;
      noteMarkersMs.forEach((ms) => {
        const x = padLeft + (ms / Math.max(1, windowMs)) * drawWidth;
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = PALETTE.oscilloscopeMarker;
        ctx.beginPath();
        ctx.moveTo(x, 16);
        ctx.lineTo(x, height - 18);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = PALETTE.inkOnDarkMuted;
        ctx.fillText(`${ms} мс`, x + 6, 26);
      });

      // Optional FDTD impulse overlay
      if (fdtdBake && fdtdBake.impulseLeft.length > 0) {
        ctx.strokeStyle = PALETTE.oscilloscopeTraceFdtd;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        const fdtdLen = fdtdBake.impulseLeft.length;
        for (let px = 0; px < drawWidth; px++) {
          const idx = Math.min(fdtdLen - 1, Math.floor((px / drawWidth) * fdtdLen));
          const val = fdtdBake.impulseLeft[idx];
          const y = midY - val * (height * 0.34);
          if (px === 0) ctx.moveTo(padLeft + px, y);
          else ctx.lineTo(padLeft + px, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      }

      // Main synthesized phosphor waveform
      const len = interpolated.length;
      if (len > 1) {
        ctx.strokeStyle = PALETTE.oscilloscopeTrace;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let px = 0; px < drawWidth; px++) {
          const idxStart = Math.floor((px / drawWidth) * len);
          const idxEnd = Math.min(len, Math.max(idxStart + 1, Math.floor(((px + 1) / drawWidth) * len)));
          let sample = 0;
          let maxAbs = -1;
          for (let k = idxStart; k < idxEnd; k++) {
            const absV = Math.abs(interpolated[k]);
            if (absV > maxAbs) {
              maxAbs = absV;
              sample = interpolated[k];
            }
          }
          const y = midY - sample * (height * 0.41);
          if (px === 0) ctx.moveTo(padLeft + px, y);
          else ctx.lineTo(padLeft + px, y);
        }
        ctx.stroke();
      }

      // Bottom-right window readout
      const summaryText = `Окно: ${windowMs} мс · ${noteMarkersMs.length} ${
        noteMarkersMs.length === 1 ? 'нота' : 'ноты'
      }${fdtdBake ? ' · FDTD' : ''}`;
      ctx.fillStyle = PALETTE.inkOnDarkMuted;
      const textWidth = ctx.measureText(summaryText).width;
      ctx.fillText(summaryText, width - textWidth - 16, height - 14);

      ctx.restore();

      if (progress < 1) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [waveform, windowMs, noteMarkersMs, fdtdBake]);

  return (
    <div
      className="w-full overflow-hidden border"
      style={{
        borderRadius: RADII.oscilloscopePx,
        borderColor: PALETTE.oscilloscopeGrid,
        backgroundColor: PALETTE.oscilloscopeBg,
      }}
    >
      <canvas
        ref={canvasRef}
        data-testid="oscilloscope-canvas"
        className="block w-full h-[210px]"
        aria-label="Осциллограмма синтезированного мотива"
      />
    </div>
  );
}
