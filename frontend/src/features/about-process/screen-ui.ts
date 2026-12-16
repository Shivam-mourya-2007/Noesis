/**
 * Procedural 16:10 dark editor UI rendered to a 2D canvas as a pure function of
 * master scroll progress `p` (0..1).
 *
 * To swap in real video frames later, drop PNG/JPG/WebP images into
 * `src/assets/about/frames/` (loaded automatically via import.meta.glob).
 */

const frameModules = import.meta.glob('../../assets/about/frames/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default'
}) as Record<string, string>;

const loadedFrames: HTMLImageElement[] = Object.values(frameModules).map((url) => {
  const img = new Image();
  img.src = url;
  return img;
});

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function segmentProgress(p: number, start: number, end: number): number {
  return clamp01((p - start) / Math.max(0.0001, end - start));
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp01(t);
  return 1 - inv * inv * inv;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function getStepLabel(p: number): { num: string; label: string } {
  if (p < 0.2) return { num: '00', label: 'READY' };
  if (p < 0.4) return { num: '01', label: 'BRIEF' };
  if (p < 0.6) return { num: '02', label: 'EDIT' };
  if (p < 0.8) return { num: '03', label: 'REVIEW' };
  return { num: '04', label: 'DELIVER' };
}

function drawThumbnail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  index: number,
  label: string
): void {
  const frameImg = loadedFrames[index];
  ctx.save();
  roundRect(ctx, x, y, w, h, w * 0.06);
  ctx.clip();

  if (frameImg && frameImg.complete && frameImg.naturalWidth > 0) {
    ctx.drawImage(frameImg, x, y, w, h);
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    if (index === 0) {
      g.addColorStop(0, '#2a1859');
      g.addColorStop(1, '#121218');
    } else if (index === 1) {
      g.addColorStop(0, '#1e2948');
      g.addColorStop(1, '#140f24');
    } else {
      g.addColorStop(0, '#3a1d78');
      g.addColorStop(1, '#0e0e14');
    }
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x, y + h * 0.68, w, h * 0.32);
  ctx.fillStyle = '#e4e4ec';
  const fontSize = Math.max(12, Math.round(Math.min(h * 0.14, w * 0.065, 42 * (w / 900 + 0.5))));
  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.08, y + h * 0.84, w * 0.84);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  roundRect(ctx, x, y, w, h, w * 0.06);
  ctx.stroke();
}

export function drawEditorScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: number
): void {
  const s = w / 1600; // Scale factor relative to 1600x1000 reference
  ctx.clearRect(0, 0, w, h);

  // Base background
  ctx.fillStyle = '#09090d';
  ctx.fillRect(0, 0, w, h);

  // Subtle top ambient violet radial glow
  const glow = ctx.createRadialGradient(w * 0.5, 0, 0, w * 0.5, 0, w * 0.6);
  glow.addColorStop(0, 'rgba(124, 63, 228, 0.18)');
  glow.addColorStop(1, 'rgba(9, 9, 13, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h * 0.6);

  // Top bar
  const barH = 74 * s;
  ctx.fillStyle = '#111118';
  ctx.fillRect(0, 0, w, barH);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(0, barH - 1 * s, w, 1 * s);

  // Brand mark & window dots
  const dotColors = ['#ff5f57', '#febc2e', '#28c840'];
  dotColors.forEach((col, i) => {
    ctx.beginPath();
    ctx.arc((36 + i * 24) * s, barH * 0.5, 6 * s, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });

  ctx.fillStyle = '#f8f8f8';
  ctx.font = `700 ${Math.round(22 * s)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('NOESIS STUDIO', 124 * s, barH * 0.5);

  const step = getStepLabel(p);
  const pillW = 190 * s;
  const pillH = 38 * s;
  const pillX = w - pillW - 28 * s;
  const pillY = (barH - pillH) * 0.5;
  ctx.fillStyle = 'rgba(124, 63, 228, 0.24)';
  roundRect(ctx, pillX, pillY, pillW, pillH, 999);
  ctx.fill();
  ctx.strokeStyle = 'rgba(154, 108, 235, 0.7)';
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();

  ctx.fillStyle = '#f8f8f8';
  ctx.font = `600 ${Math.round(16 * s)}px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`${step.num} / ${step.label}`, pillX + pillW * 0.5, barH * 0.5);

  // Content area below top bar
  const pad = 34 * s;
  const bodyY = barH + pad;
  const bodyW = w - pad * 2;
  const bodyH = h - bodyY - pad;

  if (p < 0.4) {
    // 00 Opening + 01 Brief
    const t = p < 0.2 ? 0.15 + (p / 0.2) * 0.15 : segmentProgress(p, 0.2, 0.4);
    const binW = bodyW * 0.36;
    const briefX = pad + binW + 24 * s;
    const briefW = bodyW - binW - 24 * s;

    // Left panel: Media Bin
    ctx.fillStyle = '#12121a';
    roundRect(ctx, pad, bodyY, binW, bodyH, 16 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    ctx.fillStyle = '#90909e';
    ctx.font = `600 ${Math.round(16 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('MEDIA BIN — RAW FOOTAGE', pad + 24 * s, bodyY + 22 * s);

    const thumbNames = ['CAM_A_MAIN.MOV', 'BROLL_STUDIO.MOV', 'VO_MASTER.WAV'];
    const thumbH = (bodyH - 110 * s) / 3;
    thumbNames.forEach((name, idx) => {
      const itemT = easeOutCubic(clamp01((t - idx * 0.15) / 0.5));
      const slideX = (1 - itemT) * -40 * s;
      ctx.save();
      ctx.globalAlpha = itemT;
      drawThumbnail(
        ctx,
        pad + 22 * s + slideX,
        bodyY + 62 * s + idx * (thumbH + 14 * s),
        binW - 44 * s,
        thumbH,
        idx,
        name
      );
      ctx.restore();
    });

    // Right panel: Client Brief typing in
    ctx.fillStyle = '#12121a';
    roundRect(ctx, briefX, bodyY, briefW, bodyH, 16 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(154, 108, 235, 0.35)';
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    ctx.fillStyle = '#9a6ceb';
    ctx.font = `600 ${Math.round(16 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('01 / CLIENT BRIEF', briefX + 32 * s, bodyY + 30 * s);

    const lines = [
      'Goal: 60s retention-first edit.',
      'Hook viewers inside the first 2.5s.',
      'Tight pacing, custom SFX risers,',
      'and clean NOESIS color grade.',
      'Deliver: 16:9 + 9:16 social cuts.'
    ];
    const fullText = lines.join('\n');
    const visibleChars = Math.floor(fullText.length * clamp01(t * 1.15));
    const shown = fullText.slice(0, visibleChars).split('\n');

    ctx.fillStyle = '#f8f8f8';
    ctx.font = `500 ${Math.round(30 * s)}px Inter, system-ui, sans-serif`;
    shown.forEach((line, li) => {
      ctx.fillText(line, briefX + 32 * s, bodyY + 96 * s + li * 52 * s);
    });

    // Blinking cursor
    const lastLine = shown[shown.length - 1] ?? '';
    const lastW = ctx.measureText(lastLine).width;
    ctx.fillStyle = '#9a6ceb';
    ctx.fillRect(
      briefX + 34 * s + lastW,
      bodyY + 96 * s + (shown.length - 1) * 52 * s,
      4 * s,
      34 * s
    );
    return;
  }

  if (p < 0.6) {
    // 02 Edit: Timeline with clips snapping in, moving playhead, waveform
    const t = segmentProgress(p, 0.4, 0.6);

    // Top mini preview strip
    const previewH = bodyH * 0.4;
    ctx.fillStyle = '#12121a';
    roundRect(ctx, pad, bodyY, bodyW, previewH, 16 * s);
    ctx.fill();

    drawThumbnail(ctx, pad + 24 * s, bodyY + 20 * s, previewH * 1.45, previewH - 40 * s, 0, 'PROGRAM');

    ctx.fillStyle = '#f8f8f8';
    const metaX = pad + previewH * 1.45 + 56 * s;
    const metaMaxW = Math.max(100, pad + bodyW - metaX - 24 * s);
    ctx.font = `600 ${Math.round(28 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('TIMELINE ASSEMBLY & SOUND DESIGN', metaX, bodyY + 40 * s, metaMaxW);
    ctx.fillStyle = '#90909e';
    ctx.font = `500 ${Math.round(20 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('24.00 FPS · 48kHz PCM · V1 + V2 + SFX', metaX, bodyY + 88 * s, metaMaxW);

    // Timeline area
    const tlY = bodyY + previewH + 22 * s;
    const tlH = bodyH - previewH - 22 * s;
    ctx.fillStyle = '#101016';
    roundRect(ctx, pad, tlY, bodyW, tlH, 16 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    const trackNames = ['V2', 'V1', 'A1'];
    const trackH = (tlH - 64 * s) / 3;
    const trackX = pad + 88 * s;
    const trackW = bodyW - 116 * s;

    trackNames.forEach((name, ti) => {
      const y = tlY + 34 * s + ti * (trackH + 10 * s);
      ctx.fillStyle = '#90909e';
      ctx.font = `700 ${Math.round(16 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(name, pad + 28 * s, y + trackH * 0.36);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      roundRect(ctx, trackX, y, trackW, trackH, 8 * s);
      ctx.fill();
    });

    // Clips snapping in
    const clips = [
      { track: 1, x: 0.02, w: 0.24, color: '#662dd5', label: 'HOOK' },
      { track: 1, x: 0.27, w: 0.32, color: '#7c3fe4', label: 'STORY_A' },
      { track: 1, x: 0.6, w: 0.36, color: '#4e0ccc', label: 'CLIMAX' },
      { track: 0, x: 0.18, w: 0.22, color: '#3b82f6', label: 'MOTION' },
      { track: 0, x: 0.56, w: 0.26, color: '#6366f1', label: 'TITLES' }
    ];

    clips.forEach((c, idx) => {
      const snap = easeOutCubic(clamp01((t - idx * 0.08) / 0.32));
      const cy = tlY + 34 * s + c.track * (trackH + 10 * s) + 6 * s;
      const cx = trackX + c.x * trackW;
      const cw = c.w * trackW;
      const ch = trackH - 12 * s;
      ctx.save();
      ctx.globalAlpha = snap;
      ctx.fillStyle = c.color;
      roundRect(ctx, cx, cy + (1 - snap) * 14 * s, cw, ch, 8 * s);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${Math.round(14 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(c.label, cx + 12 * s, cy + ch * 0.36);
      ctx.restore();
    });

    // Audio waveform on A1
    const a1Y = tlY + 34 * s + 2 * (trackH + 10 * s) + trackH * 0.5;
    ctx.strokeStyle = '#9a6ceb';
    ctx.lineWidth = 2.5 * s;
    const bars = 68;
    for (let b = 0; b < bars; b++) {
      const bx = trackX + 10 * s + (b / bars) * (trackW - 20 * s);
      const amp =
        (0.25 + 0.65 * Math.abs(Math.sin(b * 0.45) * Math.cos(b * 0.17))) *
        (trackH * 0.4) *
        clamp01(t * 1.8);
      ctx.beginPath();
      ctx.moveTo(bx, a1Y - amp);
      ctx.lineTo(bx, a1Y + amp);
      ctx.stroke();
    }

    // Moving playhead
    const playX = trackX + clamp01(0.08 + t * 0.84) * trackW;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(playX, tlY + 18 * s);
    ctx.lineTo(playX, tlY + tlH - 14 * s);
    ctx.stroke();

    ctx.fillStyle = '#9a6ceb';
    ctx.beginPath();
    ctx.moveTo(playX - 10 * s, tlY + 12 * s);
    ctx.lineTo(playX + 10 * s, tlY + 12 * s);
    ctx.lineTo(playX, tlY + 26 * s);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (p < 0.8) {
    // 03 Review: Video preview + timestamped comment pins, one resolved
    const t = segmentProgress(p, 0.6, 0.8);
    const prevW = bodyW * 0.62;
    const sideX = pad + prevW + 24 * s;
    const sideW = bodyW - prevW - 24 * s;

    // Preview frame
    drawThumbnail(ctx, pad, bodyY, prevW, bodyH - 70 * s, 1, 'CUT_V2_REVIEW.MP4');

    // Scrub bar with comment pins
    const scrubY = bodyY + bodyH - 42 * s;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    roundRect(ctx, pad, scrubY, prevW, 12 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = '#7c3fe4';
    roundRect(ctx, pad, scrubY, prevW * (0.3 + t * 0.6), 12 * s, 6 * s);
    ctx.fill();

    const comments = [
      { pos: 0.22, time: '00:04', text: 'Tighten hook cut by 6 frames', resolved: true },
      { pos: 0.52, time: '00:18', text: 'Boost SFX riser into beat drop', resolved: false },
      { pos: 0.78, time: '00:34', text: 'Color grade & end card approved', resolved: false }
    ];

    comments.forEach((c, idx) => {
      const pop = easeOutCubic(clamp01((t - idx * 0.18) / 0.35));
      const pinX = pad + prevW * c.pos;
      ctx.save();
      ctx.globalAlpha = pop;
      ctx.beginPath();
      ctx.arc(pinX, scrubY - 12 * s, 10 * s * pop, 0, Math.PI * 2);
      ctx.fillStyle = c.resolved ? '#22c55e' : '#9a6ceb';
      ctx.fill();
      ctx.restore();
    });

    // Comments sidebar
    ctx.fillStyle = '#12121a';
    roundRect(ctx, sideX, bodyY, sideW, bodyH, 16 * s);
    ctx.fill();
    ctx.fillStyle = '#f8f8f8';
    ctx.font = `600 ${Math.round(18 * s)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('TIMESTAMPED NOTES', sideX + 24 * s, bodyY + 24 * s);

    comments.forEach((c, idx) => {
      const pop = easeOutCubic(clamp01((t - idx * 0.18) / 0.35));
      const cy = bodyY + 68 * s + idx * 140 * s;
      ctx.save();
      ctx.globalAlpha = pop;
      ctx.fillStyle = '#191924';
      roundRect(ctx, sideX + 20 * s, cy + (1 - pop) * 18 * s, sideW - 40 * s, 118 * s, 12 * s);
      ctx.fill();
      ctx.strokeStyle = c.resolved ? 'rgba(34, 197, 94, 0.55)' : 'rgba(154, 108, 235, 0.4)';
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();

      ctx.fillStyle = c.resolved ? '#4ade80' : '#9a6ceb';
      ctx.font = `700 ${Math.round(15 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(
        c.resolved ? `${c.time} · RESOLVED ✓` : `${c.time} · OPEN`,
        sideX + 36 * s,
        cy + 20 * s
      );

      ctx.fillStyle = '#e4e4ec';
      ctx.font = `500 ${Math.round(19 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(c.text, sideX + 36 * s, cy + 56 * s, sideW - 72 * s);
      ctx.restore();
    });
    return;
  }

  // 04 Deliver: Export bar -> 100% + format badges 16:9 / 9:16 / 1:1 with checks
  const t = segmentProgress(p, 0.8, 1.0);
  const pct = Math.round(easeOutCubic(clamp01(t / 0.65)) * 100);

  ctx.fillStyle = '#12121a';
  roundRect(ctx, pad, bodyY, bodyW, bodyH, 18 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(154, 108, 235, 0.35)';
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#9a6ceb';
  ctx.font = `600 ${Math.round(18 * s)}px Inter, system-ui, sans-serif`;
  ctx.fillText('04 / MASTER EXPORT', w * 0.5, bodyY + 64 * s);

  ctx.fillStyle = '#f8f8f8';
  ctx.font = `700 ${Math.round(46 * s)}px Inter, system-ui, sans-serif`;
  ctx.fillText(pct >= 100 ? 'DELIVERY READY' : `RENDERING ${pct}%`, w * 0.5, bodyY + 114 * s);

  // Progress bar
  const progW = bodyW * 0.66;
  const progH = 26 * s;
  const progX = (w - progW) * 0.5;
  const progY = bodyY + 210 * s;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  roundRect(ctx, progX, progY, progW, progH, 999);
  ctx.fill();

  const fillW = Math.max(progH, progW * (pct / 100));
  const barGrad = ctx.createLinearGradient(progX, 0, progX + progW, 0);
  barGrad.addColorStop(0, '#662dd5');
  barGrad.addColorStop(1, '#9a6ceb');
  ctx.fillStyle = barGrad;
  roundRect(ctx, progX, progY, fillW, progH, 999);
  ctx.fill();

  // Format badges 16:9 / 9:16 / 1:1
  const formats = ['16:9 MASTER', '9:16 REELS', '1:1 SQUARE'];
  const badgeW = 240 * s;
  const badgeH = 110 * s;
  const gap = 28 * s;
  const startX = (w - (formats.length * badgeW + (formats.length - 1) * gap)) * 0.5;
  const badgeY = bodyY + 310 * s;

  formats.forEach((fmt, idx) => {
    const show = easeOutCubic(clamp01((t - 0.55 - idx * 0.1) / 0.25));
    const bx = startX + idx * (badgeW + gap);
    ctx.save();
    ctx.globalAlpha = show;
    ctx.fillStyle = '#181824';
    roundRect(ctx, bx, badgeY + (1 - show) * 20 * s, badgeW, badgeH, 14 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
    ctx.lineWidth = 2 * s;
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.font = `700 ${Math.round(22 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('✓ READY', bx + badgeW * 0.5, badgeY + 26 * s);

    ctx.fillStyle = '#f8f8f8';
    ctx.font = `600 ${Math.round(22 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(fmt, bx + badgeW * 0.5, badgeY + 64 * s);
    ctx.restore();
  });
}
