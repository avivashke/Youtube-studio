const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUTPUTS_DIR = path.join(ROOT, 'outputs');
const WAN2GP_DIR = path.join(ROOT, 'wan2gp');
const DATA_DIR = path.join(ROOT, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

for (const dir of [OUTPUTS_DIR, WAN2GP_DIR, DATA_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const DEFAULT_EPISODES = [
  {
    id: 'ep-1',
    code: 'Ep 1',
    title: 'The Last Cookie',
    heTitle: 'העוגייה האחרונה',
    model: 'Wan2.1 · Text2Video 14B',
    resolution: '1080p',
    frames: 81,
    status: 'done',
    progress: 100,
    scenePrompt:
      'Stylized 3D animated short film, cozy sunlit kitchen table, a small cheerful brown bear cub and a tiny blue bird staring at one warm chocolate-chip cookie on a ceramic plate, expressive big eyes, soft cinematic rim light, Pixar-inspired tactile fur shading, gentle dolly-in camera.',
    negativePrompt: 'blurry, distorted limbs, watermark, text overlay, low resolution, jitter',
    ytTitle: 'The Last Cookie 🍪 | Cute 3D Bear Short #shorts',
    ytDescription: 'Barnaby Bear finds only one cookie left in the jar—will he share it with his best friend? Rendered locally with Wan2GP.',
    outputFile: null,
  },
  {
    id: 'ep-2',
    code: 'Ep 2',
    title: 'Rain Day',
    heTitle: 'יום גשום',
    model: 'Wan2.1 · Text2Video 14B',
    resolution: '1080p',
    frames: 81,
    status: 'done',
    progress: 100,
    scenePrompt:
      'Stylized 3D animated short, small brown bear wearing a bright yellow raincoat jumping cheerfully into a sparkling puddle in a leafy forest clearing, slow-motion water droplets glistening in overcast golden light, smooth tracking shot.',
    negativePrompt: 'blurry, artifacts, watermark, harsh shadows, deformed hands',
    ytTitle: 'Rainy Day Puddle Jump 🌧️ | 3D Cartoon Short #shorts',
    ytDescription: 'A rainy afternoon turns into the best adventure in the woods.',
    outputFile: null,
  },
  {
    id: 'ep-3',
    code: 'Ep 3',
    title: 'Robot Rumble',
    heTitle: 'מרוץ הרובוטים',
    model: 'Wan2.1 · Text2Video 14B',
    resolution: '1080p',
    frames: 81,
    status: 'done',
    progress: 100,
    scenePrompt:
      'Stylized 3D cartoon workshop, a friendly miniature tin robot with glowing teal eyes accidentally stacking wooden blocks too high while a playful bear cub watches in amazement, warm tungsten workshop glow, dynamic low-angle camera.',
    negativePrompt: 'blurry, extra limbs, watermark, flickering, muddy textures',
    ytTitle: 'Tiny Robot Tower Challenge 🤖 | Kids 3D Short #shorts',
    ytDescription: 'Can the little workshop robot keep the tower from toppling?',
    outputFile: null,
  },
  {
    id: 'ep-4',
    code: 'Ep 4',
    title: 'Lost Balloon',
    heTitle: 'הבלון האבוד',
    model: 'Wan2.1 · Text2Video 14B',
    resolution: '1080p',
    frames: 81,
    status: 'rendering',
    progress: 62,
    scenePrompt:
      'Stylized 3D animated scene, a glossy red balloon floating gently over a pastel meadow toward fluffy afternoon clouds while a determined bear cub and a squirrel team up on a wooden seesaw to reach the string, vibrant color grading, sweeping crane shot.',
    negativePrompt: 'blurry, watermark, static frame, distorted proportions',
    ytTitle: 'Catching the Runaway Balloon 🎈 | 3D Animated Short #shorts',
    ytDescription: 'Teamwork saves the day when a bright red balloon floats away!',
    outputFile: null,
  },
  {
    id: 'ep-5',
    code: 'Ep 5',
    title: 'Bedtime Song',
    heTitle: 'שיר לפני השינה',
    model: 'Wan2.1 · Text2Video 14B',
    resolution: '1080p',
    frames: 81,
    status: 'queued',
    progress: 0,
    scenePrompt:
      'Stylized 3D cozy treehouse bedroom at twilight, fireflies glowing outside a round window, a sleepy bear cub tucking in a tiny plush star under a patchwork quilt, soft moonlight and warm bedside lantern, slow peaceful pan.',
    negativePrompt: 'harsh lighting, scary, blurry, watermark, text',
    ytTitle: 'Cozy Firefly Lullaby ✨ | Bedtime 3D Cartoon #shorts',
    ytDescription: 'Goodnight from the treehouse. Rendered overnight with 0 credits.',
    outputFile: null,
  },
];

function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    } catch {
      // fall through to default
    }
  }
  return {
    channelName: 'Little Paws 3D',
    model: 'Wan2.1 · Text2Video 14B',
    startedAt: '11:48 PM',
    etaAt: '3:12 AM',
    creditsUsed: 0,
    isRunning: false,
    episodes: DEFAULT_EPISODES,
    motionVideos: [],
    analytics: {
      views28d: '6.0M',
      watchHours: '748.4K',
      subscribers: '+22.1K',
      estimatedRevenue: '$28K',
      dailyOutput: 5,
      costPerVideo: '$0',
    },
  };
}

let state = loadState();
let batchTimer = null;
const activeJobs = new Map();

function saveState() {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  exportWan2gpFiles();
}

function exportWan2gpFiles() {
  const queueJson = {
    generatedAt: new Date().toISOString(),
    channel: state.channelName,
    model: state.model,
    creditsUsed: 0,
    episodes: state.episodes.map((ep, idx) => ({
      index: idx + 1,
      id: ep.id,
      title: `${ep.code} · ${ep.title}`,
      model: ep.model || state.model,
      resolution: ep.resolution || '1080p',
      frames: ep.frames || 81,
      scenePrompt: ep.scenePrompt,
      negativePrompt: ep.negativePrompt,
      youtube: {
        title: ep.ytTitle,
        description: ep.ytDescription,
      },
    })),
  };
  fs.writeFileSync(path.join(WAN2GP_DIR, 'batch_queue.json'), JSON.stringify(queueJson, null, 2), 'utf-8');

  const lines = [
    `# Wan2GP Nightly Batch Prompts — ${state.channelName}`,
    `# Model: ${state.model} | Episodes: ${state.episodes.length} | Credits: 0`,
    '',
  ];
  state.episodes.forEach((ep, i) => {
    lines.push(`=== ${ep.code}: ${ep.title} (${ep.heTitle || ''}) ===`);
    lines.push(`Model: ${ep.model} | Resolution: ${ep.resolution}`);
    lines.push(`Scene Prompt: ${ep.scenePrompt}`);
    lines.push(`Negative Prompt: ${ep.negativePrompt}`);
    lines.push(`YouTube Title: ${ep.ytTitle}`);
    lines.push(`YouTube Description: ${ep.ytDescription}`);
    lines.push('');
  });
  fs.writeFileSync(path.join(WAN2GP_DIR, 'episodes_prompts.txt'), lines.join('\n'), 'utf-8');
}

function scanExistingOutputs() {
  const files = fs.readdirSync(OUTPUTS_DIR).filter((f) => f.endsWith('.mp4'));
  for (const file of files) {
    if (!state.motionVideos.some((v) => v.filename === file)) {
      const stat = fs.statSync(path.join(OUTPUTS_DIR, file));
      state.motionVideos.unshift({
        id: `vid-${file.replace(/[^a-z0-9]/gi, '')}`,
        filename: file,
        title: file.replace(/\.mp4$/, '').replace(/[-_]/g, ' '),
        aspect: '9:16',
        theme: 'editorial',
        sizeKb: Math.round(stat.size / 1024),
        createdAt: stat.mtime.toISOString(),
        url: `/outputs/${encodeURIComponent(file)}`,
      });
    }
  }
}

scanExistingOutputs();
saveState();

function generateEpisodeBatch({ theme, character, visualStyle, model, count = 5 }) {
  const safeTheme = (theme || 'חברות ושיתוף ביער').trim();
  const safeChar = (character || 'דובי קטן וחכם').trim();
  const safeStyle = (visualStyle || '3D Pixar-inspired tactile animation').trim();
  const chosenModel = model || 'Wan2.1 · Text2Video 14B';

  const beats = [
    {
      en: 'The Morning Surprise',
      he: 'הפתעת הבוקר',
      action: `discovers a glowing mystery box at sunrise while exploring ${safeTheme}`,
      cam: 'slow push-in with golden morning sunbeams',
    },
    {
      en: 'The Big Mix-Up',
      he: 'הבלבול הגדול',
      action: `tries a funny shortcut that turns into a playful chain reaction around ${safeTheme}`,
      cam: 'energetic handheld tracking shot with expressive close-up',
    },
    {
      en: 'A New Friend Joins',
      he: 'חבר חדש מצטרף',
      action: `teams up with a quirky little companion to solve a tricky puzzle about ${safeTheme}`,
      cam: 'smooth orbital arc shot with warm rim lighting',
    },
    {
      en: 'The Clever Solution',
      he: 'הפתרון המפתיע',
      action: `has a lightbulb moment and builds a colorful contraption together with friends`,
      cam: 'dynamic low-angle reveal transitioning to joyful wide shot',
    },
    {
      en: 'Sunset Celebration',
      he: 'חגיגת השקיעה',
      action: `celebrates the lesson learned under warm twilight lanterns with laughter and music`,
      cam: 'gentle crane-up pullback with cozy bokeh lights',
    },
  ];

  const total = Math.max(1, Math.min(8, Number(count) || 5));
  const episodes = [];
  for (let i = 0; i < total; i++) {
    const beat = beats[i % beats.length];
    const num = i + 1;
    episodes.push({
      id: `ep-${Date.now()}-${num}`,
      code: `Ep ${num}`,
      title: beat.en,
      heTitle: beat.he,
      model: chosenModel,
      resolution: '1080p',
      frames: 81,
      status: 'queued',
      progress: 0,
      scenePrompt: `${safeStyle}, main character (${safeChar}) ${beat.action}, rich storybook colors, crisp 1080p cinematic composition, ${beat.cam}.`,
      negativePrompt: 'blurry, watermark, text, deformed geometry, flickering, low quality',
      ytTitle: `${beat.he} | ${safeChar} · פרק ${num} #shorts`,
      ytDescription: `פרק ${num} בסדרה על ${safeTheme} בכיכובו של ${safeChar}. נוצר ורונדר ב-Wan2GP ללא עלות קרדיטים.`,
      outputFile: null,
    });
  }
  return episodes;
}

function runMotionRender(spec, onProgress, onDone) {
  const jobId = `job-${Date.now()}`;
  const slug = (spec.slug || 'motion-short').replace(/[^a-z0-9-_]/gi, '').slice(0, 32) || 'motion-short';
  const filename = `${slug}-${Date.now().toString().slice(-5)}.mp4`;
  const outputPath = path.join(OUTPUTS_DIR, filename);
  const specPath = path.join(DATA_DIR, `${jobId}-spec.json`);
  const progressPath = path.join(DATA_DIR, `${jobId}-progress.json`);

  fs.writeFileSync(specPath, JSON.stringify(spec, null, 2), 'utf-8');

  const job = {
    id: jobId,
    status: 'rendering',
    progress: 2,
    filename,
    url: `/outputs/${encodeURIComponent(filename)}`,
    error: null,
  };
  activeJobs.set(jobId, job);

  const proc = spawn('python3', [
    path.join(ROOT, 'engine', 'render_motion.py'),
    '--spec',
    specPath,
    '--output',
    outputPath,
    '--progress-file',
    progressPath,
  ]);

  let stderr = '';
  proc.stderr.on('data', (d) => {
    stderr += d.toString();
  });

  const poll = setInterval(() => {
    if (fs.existsSync(progressPath)) {
      try {
        const p = JSON.parse(fs.readFileSync(progressPath, 'utf-8'));
        job.progress = p.progress || job.progress;
        if (onProgress) onProgress(job.progress);
      } catch {
        // ignore partial writes
      }
    }
  }, 250);

  proc.on('close', (code) => {
    clearInterval(poll);
    try { fs.unlinkSync(specPath); } catch {}
    try { fs.unlinkSync(progressPath); } catch {}

    if (code === 0 && fs.existsSync(outputPath)) {
      const stat = fs.statSync(outputPath);
      job.status = 'done';
      job.progress = 100;
      const meta = {
        id: jobId,
        filename,
        title: spec.hook || filename,
        aspect: spec.aspect || '9:16',
        theme: spec.theme || 'editorial',
        sizeKb: Math.round(stat.size / 1024),
        createdAt: new Date().toISOString(),
        url: job.url,
      };
      state.motionVideos.unshift(meta);
      saveState();
      if (onDone) onDone(null, meta);
    } else {
      job.status = 'error';
      job.error = stderr.slice(-400) || `Renderer exited with code ${code}`;
      if (onDone) onDone(new Error(job.error));
    }
  });

  return job;
}

function startBatchSimulation(mode) {
  if (batchTimer) {
    clearInterval(batchTimer);
    batchTimer = null;
  }
  state.isRunning = true;
  state.startedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  state.creditsUsed = 0;

  // Reset any completed items if all are already done
  const allDone = state.episodes.every((e) => e.status === 'done');
  if (allDone) {
    state.episodes.forEach((e) => {
      e.status = 'queued';
      e.progress = 0;
    });
  }
  saveState();

  if (mode === 'mp4') {
    // Render the next queued/rendering episode as a real MP4 motion preview!
    const nextIdx = state.episodes.findIndex((e) => e.status !== 'done');
    if (nextIdx === -1) {
      state.isRunning = false;
      saveState();
      return;
    }
    const ep = state.episodes[nextIdx];
    ep.status = 'rendering';
    ep.progress = 5;
    saveState();

    runMotionRender(
      {
        slug: ep.title.toLowerCase().replace(/\s+/g, '-'),
        brand: `${state.channelName.toUpperCase()} · ${ep.code}`,
        hook: `${ep.code} · ${ep.heTitle || ep.title}`,
        subtitle: ep.title,
        statBadge: `${ep.model} · 0 CREDITS`,
        pointsTitle: 'פרטי הסצנה ל-Wan2GP',
        points: [
          ep.ytTitle,
          `רזולוציה: ${ep.resolution} · ${ep.frames} פריימים`,
          'מוכן לרינדור לילה מקומי ב-0 קרדיטים',
        ],
        queueTitle: 'חמישה ביום · Wan2GP',
        episodes: state.episodes.map((e) => `${e.code} · ${e.title}`),
        cta: 'מוכן לפרסום ב-YouTube Shorts',
        ctaSub: 'Wan2GP Local Batch · $0',
        theme: 'terminal',
        aspect: '9:16',
        duration: 6.5,
      },
      (pct) => {
        ep.progress = pct;
      },
      (err, meta) => {
        if (!err && meta) {
          ep.status = 'done';
          ep.progress = 100;
          ep.outputFile = meta.url;
        } else {
          ep.status = 'queued';
        }
        state.isRunning = false;
        saveState();
      }
    );
    return;
  }

  // Fast live batch queue simulation
  batchTimer = setInterval(() => {
    const active = state.episodes.find((e) => e.status === 'rendering') || state.episodes.find((e) => e.status === 'queued');
    if (!active) {
      state.isRunning = false;
      clearInterval(batchTimer);
      batchTimer = null;
      saveState();
      return;
    }
    active.status = 'rendering';
    active.progress = Math.min(100, (active.progress || 0) + Math.floor(Math.random() * 14 + 8));
    if (active.progress >= 100) {
      active.progress = 100;
      active.status = 'done';
    }
    saveState();
  }, 450);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = parsedUrl.pathname;

  try {
    // API endpoints
    if (pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        runtime: 'node-local',
        hasWorkersAI: false,
        hasServerFFmpeg: true,
      });
    }

    if (pathname === '/api/state' && req.method === 'GET') {
      return sendJson(res, 200, state);
    }

    if (pathname === '/api/episodes/generate' && req.method === 'POST') {
      const body = await readJsonBody(req);
      state.channelName = body.channelName || state.channelName;
      state.model = body.model || state.model;
      state.episodes = generateEpisodeBatch(body);
      state.isRunning = false;
      if (batchTimer) {
        clearInterval(batchTimer);
        batchTimer = null;
      }
      saveState();
      return sendJson(res, 200, { ok: true, episodes: state.episodes, state });
    }

    if (pathname === '/api/queue/add' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const nextNum = state.episodes.length + 1;
      const newEp = {
        id: `ep-${Date.now()}`,
        code: `Ep ${nextNum}`,
        title: body.title || `Episode ${nextNum}`,
        heTitle: body.heTitle || body.title || `פרק ${nextNum}`,
        model: body.model || state.model,
        resolution: body.resolution || '1080p',
        frames: Number(body.frames) || 81,
        status: 'queued',
        progress: 0,
        scenePrompt: body.scenePrompt || 'Stylized 3D animated short scene, vibrant lighting, smooth camera movement.',
        negativePrompt: 'blurry, watermark, low quality',
        ytTitle: body.ytTitle || `${body.title || `Episode ${nextNum}`} #shorts`,
        ytDescription: body.ytDescription || 'Rendered with Wan2GP local batch pipeline.',
        outputFile: null,
      };
      state.episodes.push(newEp);
      saveState();
      return sendJson(res, 200, { ok: true, episode: newEp, state });
    }

    if (pathname.startsWith('/api/queue/') && req.method === 'DELETE') {
      const id = pathname.replace('/api/queue/', '');
      state.episodes = state.episodes.filter((e) => e.id !== id);
      saveState();
      return sendJson(res, 200, { ok: true, state });
    }

    if (pathname === '/api/queue/start' && req.method === 'POST') {
      const body = await readJsonBody(req);
      startBatchSimulation(body.mode || 'simulate');
      return sendJson(res, 200, { ok: true, state });
    }

    if (pathname === '/api/queue/reset' && req.method === 'POST') {
      if (batchTimer) {
        clearInterval(batchTimer);
        batchTimer = null;
      }
      state.isRunning = false;
      state.episodes.forEach((e) => {
        e.status = 'queued';
        e.progress = 0;
      });
      saveState();
      return sendJson(res, 200, { ok: true, state });
    }

    if (pathname === '/api/motion/render' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const spec = {
        slug: body.slug || 'motion-reel',
        brand: body.brand || 'WAN2GP STUDIO · CODE MOTION',
        hook: body.hook || '5 סרטונים ביום. אפס קרדיטים.',
        subtitle: body.subtitle || 'בלי After Effects — מ-2 קבצים ישירות ל-MP4',
        statBadge: body.statBadge || '2M VIEWS · 0 CREDITS',
        pointsTitle: body.pointsTitle || 'איך המערכת עובדת',
        points: Array.isArray(body.points) && body.points.length ? body.points : [
          'כתיבת 5 פרקים ופרומפטים ב-2 דקות',
          'רינדור לילה סדרתי ב-Wan2GP ללא הגבלה',
          'מושן-גרפיקס מקוד ישירות ל-Shorts / Reels',
        ],
        queueTitle: body.queueTitle || 'חמישה ביום · Wan2GP',
        episodes: state.episodes.map((e) => `${e.code} · ${e.title}`),
        cta: body.cta || 'מוכן להפעיל את המערכת?',
        ctaSub: body.ctaSub || 'Wan2GP + Code Motion · $0',
        theme: body.theme || 'editorial',
        aspect: body.aspect || '9:16',
        duration: Number(body.duration) || 8,
        voice: body.voice || 'he-IL-AvriNeural',
      };
      const job = runMotionRender(spec);
      return sendJson(res, 200, { ok: true, job });
    }

    if (pathname.startsWith('/api/motion/status/') && req.method === 'GET') {
      const jobId = pathname.replace('/api/motion/status/', '');
      const job = activeJobs.get(jobId);
      if (!job) return sendJson(res, 404, { error: 'Job not found' });
      return sendJson(res, 200, job);
    }

    if (pathname === '/api/scripts' && req.method === 'GET') {
      const safeRead = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : '');
      return sendJson(res, 200, {
        installScript: safeRead(path.join(WAN2GP_DIR, 'install_wan2gp.sh')),
        batchRunner: safeRead(path.join(WAN2GP_DIR, 'run_batch.py')),
        uploadYoutube: safeRead(path.join(WAN2GP_DIR, 'upload_youtube.py')),
        batchQueueJson: safeRead(path.join(WAN2GP_DIR, 'batch_queue.json')),
        episodesPromptsTxt: safeRead(path.join(WAN2GP_DIR, 'episodes_prompts.txt')),
      });
    }

    // Serve rendered MP4s with Range support
    if (pathname.startsWith('/outputs/')) {
      const fileName = decodeURIComponent(pathname.replace('/outputs/', ''));
      const fullPath = path.join(OUTPUTS_DIR, path.basename(fileName));
      if (!fs.existsSync(fullPath)) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const stat = fs.statSync(fullPath);
      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': 'video/mp4',
        });
        return fs.createReadStream(fullPath, { start, end }).pipe(res);
      }
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': 'video/mp4',
      });
      return fs.createReadStream(fullPath).pipe(res);
    }

    // Serve static files from /public
    let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Wan2GP Studio running on http://localhost:${PORT}`);
});
