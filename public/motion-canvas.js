/**
 * Browser-side 60fps Code-Driven Motion Graphics Engine (Works on Cloudflare & Local)
 * Supports 6 visual templates + live preview + MediaRecorder video export with Web Audio synth beat.
 */

const MOTION_THEMES = {
  editorial: {
    name: 'Editorial Cream',
    bg: '#f6f3ec',
    surface: '#ebe6dc',
    darkCard: '#141514',
    text: '#141413',
    muted: '#6e6962',
    accent: '#d95d39',
    green: '#34d399',
    style: 'editorial',
  },
  terminal: {
    name: 'Dark Terminal',
    bg: '#101211',
    surface: '#1a1d1b',
    darkCard: '#0b0c0c',
    text: '#f4f2ec',
    muted: '#969b94',
    accent: '#e06b47',
    green: '#4ade80',
    style: 'terminal',
  },
  kinetic: {
    name: 'Bold Kinetic',
    bg: '#121110',
    surface: '#221f1d',
    darkCard: '#1a1816',
    text: '#faf8f4',
    muted: '#b0a89e',
    accent: '#e85d34',
    green: '#38bdf8',
    style: 'kinetic',
  },
  blueprint: {
    name: 'Tech Blueprint',
    bg: '#0d1b2a',
    surface: '#182d44',
    darkCard: '#08121e',
    text: '#e8f4ff',
    muted: '#88aed0',
    accent: '#38bdf8',
    green: '#4ade80',
    style: 'blueprint',
  },
  'studio-red': {
    name: 'Studio Contrast',
    bg: '#0e0e0e',
    surface: '#1c1c1c',
    darkCard: '#dc2626',
    text: '#ffffff',
    muted: '#a8a8a8',
    accent: '#ef4444',
    green: '#facc15',
    style: 'studio-red',
  },
  magazine: {
    name: 'Modern Magazine',
    bg: '#fcfbf7',
    surface: '#f0ede5',
    darkCard: '#141414',
    text: '#121212',
    muted: '#696660',
    accent: '#b45309',
    green: '#16a34a',
    style: 'magazine',
  },
};

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = cur + ' ' + words[i];
    if (ctx.measureText(test).width <= maxWidth) {
      cur = test;
    } else {
      lines.push(cur);
      cur = words[i];
    }
  }
  lines.push(cur);
  return lines;
}

function drawTemplateDecor(ctx, w, h, theme, p, tSec) {
  if (theme.style === 'blueprint') {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    // Technical corner registration marks
    const m = 28;
    const len = 24;
    ctx.beginPath();
    ctx.moveTo(m, m + len); ctx.lineTo(m, m); ctx.lineTo(m + len, m);
    ctx.moveTo(w - m - len, m); ctx.lineTo(w - m, m); ctx.lineTo(w - m, m + len);
    ctx.moveTo(m, h - m - len); ctx.lineTo(m, h - m); ctx.lineTo(m + len, h - m);
    ctx.moveTo(w - m - len, h - m); ctx.lineTo(w - m, h - m); ctx.lineTo(w - m, h - m - len);
    ctx.stroke();

    // Animated scan line
    const scanY = (tSec * 90) % h;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.beginPath();
    ctx.moveTo(m, scanY);
    ctx.lineTo(w - m, scanY);
    ctx.stroke();
    ctx.restore();
  } else if (theme.style === 'studio-red') {
    ctx.save();
    // REC indicator & timecode
    const blink = Math.floor(tSec * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(w - 92, 42, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const secs = String(Math.floor(tSec)).padStart(2, '0');
    const frames = String(Math.floor((tSec % 1) * 30)).padStart(2, '0');
    ctx.fillText(`REC 00:${secs}:${frames}`, w - 80, 47);
    ctx.restore();
  } else if (theme.style === 'magazine') {
    ctx.save();
    ctx.strokeStyle = 'rgba(18, 18, 18, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(36, 74); ctx.lineTo(w - 36, 74);
    ctx.moveTo(36, h - 54); ctx.lineTo(w - 36, h - 54);
    ctx.stroke();
    ctx.restore();
  } else if (theme.style === 'kinetic') {
    ctx.save();
    ctx.fillStyle = 'rgba(232, 93, 52, 0.12)';
    ctx.translate(w * 0.85, h * 0.15);
    ctx.rotate(-0.25);
    ctx.fillRect(-160, -24 + Math.sin(tSec * 3) * 10, 320, 48);
    ctx.restore();
  }
}

function drawMotionFrame(ctx, w, h, spec, p, tSec) {
  const theme = MOTION_THEMES[spec.theme] || MOTION_THEMES.editorial;
  const isVertical = h > w;
  const pad = Math.round(w * 0.075);

  // Background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  // Template-specific decorations
  drawTemplateDecor(ctx, w, h, theme, p, tSec);

  // Top progress stripe
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, Math.round(w * p), 7);

  // Header brand + slide counter
  ctx.fillStyle = theme.muted;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.direction = 'ltr';
  ctx.fillText((spec.brand || 'WAN2GP STUDIO · CODE MOTION').toUpperCase(), pad, 46);

  const slideLabel = p < 0.25 ? '01 / 04' : p < 0.60 ? '02 / 04' : p < 0.82 ? '03 / 04' : '04 / 04';
  if (theme.style !== 'studio-red') {
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'right';
    ctx.fillText(slideLabel, w - pad, 46);
  }

  ctx.textAlign = 'center';

  if (p < 0.25) {
    // SCENE 1: HOOK
    const local = easeOutCubic(p / 0.12);
    const yBase = Math.round(h * (isVertical ? 0.30 : 0.25));

    // Accent bar above headline
    const barW = Math.round(92 * local);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(w / 2 - barW / 2, yBase - 42, barW, 7);

    // Big headline
    ctx.direction = 'rtl';
    ctx.fillStyle = theme.text;
    const h1Size = isVertical ? 50 : 54;
    ctx.font = `900 ${h1Size}px "Heebo", sans-serif`;
    const lines = wrapLines(ctx, spec.hook || '5 סרטונים ביום. אפס קרדיטים.', w * 0.84);
    let y = yBase + Math.round((1 - local) * 38);
    lines.forEach((line) => {
      ctx.fillText(line, w / 2, y);
      y += h1Size + 14;
    });

    // Subtitle
    const subLocal = easeOutCubic(Math.max(0, (p - 0.05) / 0.1));
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${isVertical ? 24 : 26}px "Heebo", sans-serif`;
    const subLines = wrapLines(ctx, spec.subtitle || 'בלי After Effects — מערכת וידאו אוטומטית מקוד', w * 0.8);
    y += 18 + Math.round((1 - subLocal) * 20);
    subLines.forEach((line) => {
      ctx.fillText(line, w / 2, y);
      y += 34;
    });

    // Dark pill badge
    const bw = Math.round(w * (isVertical ? 0.66 : 0.44));
    const bh = 58;
    const bx = (w - bw) / 2;
    const by = Math.round(h * 0.75) + Math.round((1 - subLocal) * 26);
    roundRect(ctx, bx, by, bw, bh, 14);
    ctx.fillStyle = theme.darkCard;
    ctx.fill();

    ctx.direction = 'ltr';
    ctx.fillStyle = theme.style === 'studio-red' ? '#ffffff' : theme.green;
    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.fillText(spec.statBadge || '0 CREDITS · 100% LOCAL', w / 2, by + 36);
  } else if (p < 0.60) {
    // SCENE 2: 3 KEY POINTS
    const sp = (p - 0.25) / 0.35;
    const tLocal = easeOutCubic(Math.min(1, sp / 0.18));

    ctx.direction = 'rtl';
    ctx.fillStyle = theme.text;
    ctx.font = `900 ${isVertical ? 38 : 40}px "Heebo", sans-serif`;
    ctx.fillText(spec.pointsTitle || 'איך המערכת עובדת', w / 2, Math.round(h * 0.16) + Math.round((1 - tLocal) * 18));

    const points = (spec.points || []).slice(0, 3);
    const cardW = Math.round(w * 0.84);
    const cardH = Math.round(h * (isVertical ? 0.145 : 0.17));
    const gap = Math.round(h * 0.03);
    const startY = Math.round(h * 0.26);

    points.forEach((pt, i) => {
      const ep = easeOutCubic(Math.max(0, Math.min(1, (sp - i * 0.16) / 0.22)));
      if (ep <= 0.01) return;
      const cx = (w - cardW) / 2 + Math.round((1 - ep) * 55);
      const cy = startY + i * (cardH + gap);

      roundRect(ctx, cx, cy, cardW, cardH, 16);
      ctx.fillStyle = theme.surface;
      ctx.fill();

      // Number badge on right (RTL)
      const chipSize = 52;
      const chipX = cx + cardW - chipSize - 20;
      const chipY = cy + (cardH - chipSize) / 2;
      roundRect(ctx, chipX, chipY, chipSize, chipSize, 12);
      ctx.fillStyle = theme.accent;
      ctx.fill();

      ctx.direction = 'ltr';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`0${i + 1}`, chipX + chipSize / 2, chipY + 33);

      // Point text
      ctx.direction = 'rtl';
      ctx.fillStyle = theme.text;
      ctx.font = `700 ${isVertical ? 23 : 25}px "Heebo", sans-serif`;
      ctx.textAlign = 'right';
      const ptLines = wrapLines(ctx, pt, cardW - chipSize - 68);
      const blockH = ptLines.length * 32;
      let py = cy + (cardH - blockH) / 2 + 24;
      ptLines.forEach((l) => {
        ctx.fillText(l, chipX - 20, py);
        py += 32;
      });
      ctx.textAlign = 'center';
    });
  } else if (p < 0.82) {
    // SCENE 3: LIVE WAN2GP QUEUE WINDOW (Slide 6 homage)
    const sp = (p - 0.60) / 0.22;
    ctx.direction = 'rtl';
    ctx.fillStyle = theme.text;
    ctx.font = `900 ${isVertical ? 36 : 38}px "Heebo", sans-serif`;
    ctx.fillText(spec.queueTitle || 'חמישה ביום · Wan2GP', w / 2, Math.round(h * 0.16));

    const winW = Math.round(w * 0.88);
    const winH = Math.round(h * (isVertical ? 0.46 : 0.56));
    const wx = (w - winW) / 2;
    const wy = Math.round(h * 0.25);

    roundRect(ctx, wx, wy, winW, winH, 18);
    ctx.fillStyle = '#131413';
    ctx.fill();

    // Traffic lights
    ['#ef4444', '#f59e0b', '#22c55e'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(wx + 24 + i * 20, wy + 24, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e5e3dc';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText('* Wan2GP · queue', wx + 92, wy + 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8b8f8a';
    ctx.fillText('Wan2.1 · 14B', wx + winW - 22, wy + 29);

    const eps = (spec.episodes && spec.episodes.length ? spec.episodes : [
      'Ep 1 · The Last Cookie',
      'Ep 2 · Rain Day',
      'Ep 3 · Robot Rumble',
      'Ep 4 · Lost Balloon',
      'Ep 5 · Bedtime Song',
    ]).slice(0, 5);

    const rowStart = wy + 72;
    const rowH = Math.floor((winH - 120) / 5);
    eps.forEach((name, i) => {
      const ry = rowStart + i * rowH;
      let prog = 0;
      let status = 'queued';
      let col = '#666b66';
      if (i < 3) {
        prog = 1;
        status = 'done';
        col = theme.green;
      } else if (i === 3) {
        prog = 0.28 + 0.7 * easeInOutCubic(sp);
        status = `${Math.round(prog * 100)}%`;
        col = theme.accent;
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#f0ede6';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(String(name).slice(0, 22), wx + 22, ry + 14);

      const bx1 = wx + Math.round(winW * 0.43);
      const bx2 = wx + Math.round(winW * 0.80);
      roundRect(ctx, bx1, ry + 5, bx2 - bx1, 11, 6);
      ctx.fillStyle = '#262926';
      ctx.fill();

      if (prog > 0) {
        roundRect(ctx, bx1, ry + 5, Math.max(10, Math.round((bx2 - bx1) * prog)), 11, 6);
        ctx.fillStyle = col;
        ctx.fill();
      }

      ctx.textAlign = 'right';
      ctx.fillStyle = col;
      ctx.fillText(status, wx + winW - 22, ry + 14);
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8b8f8a';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText('started 11:48 PM', wx + 22, wy + winH - 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.green;
    ctx.fillText('credits used: 0', wx + winW - 22, wy + winH - 22);
  } else {
    // SCENE 4: CTA OUTRO
    const sp = (p - 0.82) / 0.18;
    const ep = easeOutCubic(Math.min(1, sp / 0.45));
    const pulse = 1 + 0.03 * Math.sin(tSec * 8);

    const bw = Math.round(w * 0.82 * (0.9 + 0.1 * ep));
    const bh = Math.round(h * (isVertical ? 0.34 : 0.48));
    const bx = (w - bw) / 2;
    const by = (h - bh) / 2;

    roundRect(ctx, bx, by, bw, bh, 24);
    ctx.fillStyle = theme.darkCard;
    ctx.fill();

    ctx.direction = 'rtl';
    ctx.fillStyle = '#faf8f4';
    ctx.font = `900 ${isVertical ? 36 : 40}px "Heebo", sans-serif`;
    const ctaLines = wrapLines(ctx, spec.cta || 'מוכן להפעיל את המערכת?', bw * 0.85);
    let cy = by + Math.round(bh * 0.34);
    ctaLines.forEach((l) => {
      ctx.fillText(l, w / 2, cy);
      cy += 46;
    });

    const btnW = Math.round(bw * 0.72 * pulse);
    const btnH = 54;
    const btnX = (w - btnW) / 2;
    const btnY = cy + 12;
    roundRect(ctx, btnX, btnY, btnW, btnH, 12);
    ctx.fillStyle = theme.style === 'studio-red' ? '#141414' : theme.accent;
    ctx.fill();

    ctx.direction = 'ltr';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(spec.ctaSub || 'Wan2GP + Code Motion · $0', w / 2, btnY + 33);
  }

  // Bottom progress bar
  ctx.fillStyle = theme.surface;
  ctx.fillRect(pad, h - 28, w - pad * 2, 4);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(pad, h - 28, Math.round((w - pad * 2) * p), 4);
}

window.MotionCanvasEngine = {
  themes: MOTION_THEMES,
  drawFrame: drawMotionFrame,

  /**
   * Records a full real-time animated video from the canvas into a downloadable Blob (WebM/MP4).
   */
  recordVideo(canvas, spec, onProgress) {
    return new Promise((resolve, reject) => {
      const durationSec = Number(spec.duration) || 7.5;
      const isVertical = spec.aspect !== '16:9';
      canvas.width = isVertical ? 720 : 1280;
      canvas.height = isVertical ? 1280 : 720;
      const ctx = canvas.getContext('2d');

      const stream = canvas.captureStream(30);

      // Add subtle Web Audio rhythmic synth beat
      let audioCtx = null;
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const dest = audioCtx.createMediaStreamDestination();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 220;
        gain.gain.value = 0.04;
        osc.connect(gain);
        gain.connect(dest);
        osc.start();
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch {
        // Continue video-only if audio context is unavailable
      }

      const mimeTypes = [
        'video/mp4;codecs=avc1',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const chosenMime = mimeTypes.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
      const recorder = new MediaRecorder(stream, chosenMime ? { mimeType: chosenMime } : undefined);
      const chunks = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        if (audioCtx) audioCtx.close().catch(() => {});
        const blob = new Blob(chunks, { type: chosenMime || 'video/webm' });
        const ext = (chosenMime || '').includes('mp4') ? 'mp4' : 'webm';
        resolve({ blob, url: URL.createObjectURL(blob), ext, sizeKb: Math.round(blob.size / 1024) });
      };

      recorder.onerror = (err) => reject(err);

      recorder.start();
      const startTime = performance.now();

      function step(now) {
        const elapsed = (now - startTime) / 1000;
        const p = Math.min(1, elapsed / durationSec);
        drawMotionFrame(ctx, canvas.width, canvas.height, spec, p, elapsed);
        if (onProgress) onProgress(Math.round(p * 100));

        if (elapsed < durationSec) {
          requestAnimationFrame(step);
        } else {
          recorder.stop();
        }
      }

      requestAnimationFrame(step);
    });
  },
};
