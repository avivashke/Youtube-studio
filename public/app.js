const STORAGE_KEY = 'wan2gp_studio_state_v2';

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
    ytTitle: 'העוגייה האחרונה 🍪 | דובי בתלת-ממד #shorts',
    ytDescription: 'דובי מוצא רק עוגייה אחת בצנצנת — האם הוא יחלוק אותה עם החבר הכי טוב שלו?',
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
    ytTitle: 'קפיצה בשלולית ביום גשום 🌧️ #shorts',
    ytDescription: 'אחר צהריים גשום הופך להרפתקה הכי כיפית ביער.',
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
      'Stylized 3D cartoon workshop, a friendly miniature tin robot with glowing teal eyes stacking wooden blocks sky-high while a playful bear cub watches in amazement, warm tungsten workshop glow, dynamic low-angle camera.',
    negativePrompt: 'blurry, extra limbs, watermark, flickering, muddy textures',
    ytTitle: 'מגדל הרובוט הקטן 🤖 #shorts',
    ytDescription: 'האם הרובוט הקטן יצליח לשמור על המגדל בלי שיתפרק?',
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
      'Stylized 3D animated scene, a glossy red balloon floating gently over a pastel meadow toward fluffy clouds while a bear cub and a squirrel team up on a wooden seesaw to reach the string, vibrant color grading, sweeping crane shot.',
    negativePrompt: 'blurry, watermark, static frame, distorted proportions',
    ytTitle: 'לתפוס את הבלון הבורח 🎈 #shorts',
    ytDescription: 'עבודת צוות מצילה את המצב כשבלון אדום עף לשמיים!',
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
    ytTitle: 'לילה טוב מבית העץ ✨ #shorts',
    ytDescription: 'שיר ערש קסום עם גחליליות. רונדר בלילה ב-0 קרדיטים.',
    outputFile: null,
  },
];

const NICHE_PRESETS = {
  'קריקטורות ילדים 3D — חברות ושיתוף': {
    channel: 'Little Paws 3D',
    character: 'דובי קטן וחכם עם מעיל צהוב',
    theme: 'חברות, שיתוף והרפתקאות קטנות ביער',
    style: 'Stylized 3D Pixar-inspired tactile animation, warm storybook lighting',
  },
  'עובדות היסטוריה ומדע מפתיעות ב-60 שניות': {
    channel: 'History Pulse 60s',
    character: 'חוקר זמן קולנועי וממצאים היסטוריים נדירים',
    theme: 'תגליות היסטוריות ומדעיות ששינו את העולם',
    style: 'Cinematic documentary realism, dramatic volumetric lighting, 35mm film grain',
  },
  'טיפים של פיננסים, עסקים ופרודוקטיביות': {
    channel: 'Smart Money Lab',
    character: 'יזם מודרני וויזואליזציות תלת-ממדיות של צמיחה כלכלית',
    theme: 'הרגלים כלכליים חכמים ובניית הכנסה פסיבית',
    style: 'Sleek minimalist 3D motion design, warm editorial studio lighting, crisp glassmorphism',
  },
  'חדשות AI, אוטומציה וטכנולוגיה עתידית': {
    channel: 'Future Stack AI',
    character: 'סוכני AI אוטונומיים ורובוטים מינימליסטיים במעבדה',
    theme: 'אוטומציה חכמה, כלי קוד פתוח ומהפכת ה-AI',
    style: 'Futuristic architectural visualization, clean dark studio lighting, razor-sharp 8K detail',
  },
  'סיפורי מסתורין ומדע בדיוני קולנועיים': {
    channel: 'Deep Orbit Tales',
    character: 'אסטרונאוטית בודדה בתחנת חלל מסתורית',
    theme: 'תעלומות חלל וגילויים בלתי צפויים בעומק היקום',
    style: 'Sci-fi cinematic realism, moody anamorphic lens flare, atmospheric fog',
  },
};

let runtimeInfo = { runtime: 'unknown', hasWorkersAI: false, hasServerFFmpeg: false };
let appState = loadLocalState();
let selectedEpId = appState.episodes[0]?.id || null;
let scriptsCache = {};
let activeScriptKey = 'batchQueueJson';
let simTimer = null;
let liveAnimId = null;
let liveStart = performance.now();
let isLivePlaying = true;

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    channelName: 'Little Paws 3D',
    model: 'Wan2.1 · Text2Video 14B',
    startedAt: '11:48 PM',
    etaAt: '3:12 AM',
    creditsUsed: 0,
    lastLlm: 'Ready · Workers AI',
    episodes: DEFAULT_EPISODES,
    motionVideos: [],
  };
}

function saveLocalState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch {}
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// Navigation tabs
document.querySelectorAll('.nav-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    document.querySelectorAll('.nav-tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    if (view === 'scripts') loadScripts();
    if (view === 'motion') startLiveCanvasPreview();
  });
});

// Build dynamic Wan2GP export files from current state
function buildBatchQueueJson() {
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      channel: appState.channelName,
      model: appState.model,
      creditsUsed: 0,
      episodes: appState.episodes.map((ep, idx) => ({
        index: idx + 1,
        id: ep.id,
        title: `${ep.code} · ${ep.title}`,
        heTitle: ep.heTitle,
        model: ep.model || appState.model,
        resolution: ep.resolution || '1080p',
        frames: ep.frames || 81,
        scenePrompt: ep.scenePrompt,
        negativePrompt: ep.negativePrompt,
        youtube: { title: ep.ytTitle, description: ep.ytDescription },
      })),
    },
    null,
    2
  );
}

function buildEpisodesPromptsTxt() {
  const lines = [
    `# Wan2GP Nightly Batch Prompts — ${appState.channelName}`,
    `# Model: ${appState.model} | Episodes: ${appState.episodes.length} | Credits: 0`,
    '',
  ];
  appState.episodes.forEach((ep) => {
    lines.push(`=== ${ep.code}: ${ep.title} (${ep.heTitle || ''}) ===`);
    lines.push(`Model: ${ep.model} | Resolution: ${ep.resolution}`);
    lines.push(`Scene Prompt: ${ep.scenePrompt}`);
    lines.push(`Negative Prompt: ${ep.negativePrompt}`);
    lines.push(`YouTube Title: ${ep.ytTitle}`);
    lines.push(`YouTube Description: ${ep.ytDescription}`);
    lines.push('');
  });
  return lines.join('\n');
}

function renderQueue() {
  const listEl = document.getElementById('queue-list');
  document.getElementById('channel-badge').textContent = appState.channelName;
  document.getElementById('queue-model-label').textContent = appState.model;
  document.getElementById('queue-started').textContent = `started ${appState.startedAt}`;
  document.getElementById('queue-eta').textContent = appState.etaAt;
  document.getElementById('header-credits').textContent = String(appState.creditsUsed ?? 0);
  document.getElementById('last-llm-badge').textContent = appState.lastLlm || 'LLM Ready';

  const eps = appState.episodes || [];
  const doneCount = eps.filter((e) => e.status === 'done').length;
  const renderingCount = eps.filter((e) => e.status === 'rendering').length;
  const queuedCount = eps.filter((e) => e.status === 'queued').length;

  document.getElementById('metric-daily').textContent = `${eps.length} פרקים`;
  document.getElementById('metric-done').textContent = `${doneCount} / ${eps.length}`;
  document.getElementById('metric-status-sub').textContent = `${renderingCount} rendering · ${queuedCount} queued`;
  document.getElementById('metric-mp4-count').textContent = String((appState.motionVideos || []).length);

  if (!selectedEpId && eps.length) selectedEpId = eps[0].id;

  listEl.innerHTML = '';
  eps.forEach((ep) => {
    const row = document.createElement('div');
    row.className = `queue-row ${ep.id === selectedEpId ? 'selected' : ''}`;
    const statusText =
      ep.status === 'done'
        ? '✓ done'
        : ep.status === 'rendering'
        ? `rendering ${ep.progress}%`
        : 'queued';

    row.innerHTML = `
      <div class="ep-label"><span>${ep.code} ·</span> ${ep.title}</div>
      <div class="progress-track">
        <div class="progress-fill ${ep.status}" style="width:${ep.progress}%"></div>
      </div>
      <div class="ep-status ${ep.status}">${statusText}</div>
      <div class="ep-row-actions">
        ${ep.outputFile ? `<a class="icon-btn" href="${ep.outputFile}" target="_blank" title="צפה בווידאו">▶</a>` : ''}
        <button class="icon-btn btn-del-ep" data-id="${ep.id}" title="הסר מהתור">✕</button>
      </div>
    `;

    row.addEventListener('click', (e) => {
      if (e.target.closest('.btn-del-ep') || e.target.closest('a')) return;
      selectedEpId = ep.id;
      renderQueue();
      renderInspector();
    });

    row.querySelector('.btn-del-ep').addEventListener('click', () => {
      appState.episodes = appState.episodes.filter((x) => x.id !== ep.id);
      if (selectedEpId === ep.id) selectedEpId = appState.episodes[0]?.id || null;
      saveLocalState();
      renderQueue();
      showToast('הפרק הוסר מהתור');
    });

    listEl.appendChild(row);
  });

  renderInspector();
}

function renderInspector() {
  const ep = (appState.episodes || []).find((e) => e.id === selectedEpId);
  const titleEl = document.getElementById('inspector-title');
  const promptEl = document.getElementById('inspector-prompt');
  const vidBtn = document.getElementById('btn-inspector-video');

  if (!ep) {
    titleEl.textContent = 'אין פרקים בתור';
    promptEl.textContent = 'צור סדרת פרקים חדשה בלשונית "מחולל תסריטים (LLM)".';
    vidBtn.style.display = 'none';
    return;
  }

  titleEl.textContent = `${ep.code} · ${ep.title} (${ep.heTitle || ''})`;
  promptEl.textContent =
    `Model: ${ep.model} | Resolution: ${ep.resolution} | Frames: ${ep.frames}\n\n` +
    `[Wan2GP Scene Prompt]\n${ep.scenePrompt}\n\n` +
    `[Negative Prompt]\n${ep.negativePrompt}\n\n` +
    `[YouTube Shorts Title]\n${ep.ytTitle}\n\n` +
    `[YouTube Description]\n${ep.ytDescription}`;

  if (ep.outputFile) {
    vidBtn.href = ep.outputFile;
    vidBtn.style.display = 'inline-flex';
  } else {
    vidBtn.style.display = 'none';
  }
}

function renderGallery() {
  const videos = appState.motionVideos || [];
  const gallery = document.getElementById('video-gallery');
  if (!videos.length) {
    gallery.innerHTML = '<p style="color:var(--ink-muted);margin:0;">עדיין לא רונדרו סרטונים. בחר תבנית ולחץ על "רנדר והורד וידאו עכשיו"!</p>';
    return;
  }

  gallery.innerHTML = '';
  videos.forEach((v) => {
    const card = document.createElement('div');
    card.className = 'video-card';
    card.innerHTML = `
      <video src="${v.url}" muted loop playsinline onmouseover="this.play()" onmouseout="this.pause()"></video>
      <div class="video-card-body">
        <p class="video-card-title">${v.title}</p>
        <div class="video-card-meta">${v.theme || 'editorial'} · ${v.aspect || '9:16'} · ${v.sizeKb || 0} KB</div>
        <div style="display:flex;gap:8px;margin-top:6px;">
          <button class="btn btn-dark btn-sm btn-play-vid">נגן</button>
          <a class="btn btn-ghost btn-sm" href="${v.url}" download="${v.filename}">הורד</a>
        </div>
      </div>
    `;
    card.querySelector('.btn-play-vid').addEventListener('click', () => {
      showRecordedPlayer(v.url, v.filename);
    });
    gallery.appendChild(card);
  });
}

function showRecordedPlayer(url, filename) {
  const canvas = document.getElementById('motion-live-canvas');
  const player = document.getElementById('motion-player');
  const dlBtn = document.getElementById('btn-download-mp4');
  const backBtn = document.getElementById('btn-back-canvas');
  canvas.style.display = 'none';
  player.style.display = 'block';
  player.src = url;
  player.play().catch(() => {});
  dlBtn.href = url;
  dlBtn.download = filename;
  dlBtn.style.display = 'inline-flex';
  backBtn.style.display = 'inline-flex';
}

document.getElementById('btn-back-canvas').addEventListener('click', () => {
  document.getElementById('motion-player').pause();
  document.getElementById('motion-player').style.display = 'none';
  document.getElementById('btn-back-canvas').style.display = 'none';
  document.getElementById('motion-live-canvas').style.display = 'block';
  startLiveCanvasPreview();
});

// Queue Actions
document.getElementById('btn-run-sim').addEventListener('click', () => {
  if (simTimer) clearInterval(simTimer);
  if (appState.episodes.every((e) => e.status === 'done')) {
    appState.episodes.forEach((e) => {
      e.status = 'queued';
      e.progress = 0;
    });
  }
  appState.startedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  showToast('מריץ סימולציית באץ׳ לילה של Wan2GP (0 קרדיטים)...');

  simTimer = setInterval(() => {
    const active = appState.episodes.find((e) => e.status === 'rendering') || appState.episodes.find((e) => e.status === 'queued');
    if (!active) {
      clearInterval(simTimer);
      simTimer = null;
      saveLocalState();
      renderQueue();
      showToast('כל 5 הפרקים הושלמו! (0 קרדיטים)');
      return;
    }
    active.status = 'rendering';
    active.progress = Math.min(100, (active.progress || 0) + Math.floor(Math.random() * 14 + 9));
    if (active.progress >= 100) {
      active.progress = 100;
      active.status = 'done';
    }
    saveLocalState();
    renderQueue();
  }, 380);
});

document.getElementById('btn-run-mp4').addEventListener('click', async () => {
  const nextEp = appState.episodes.find((e) => e.status !== 'done') || appState.episodes[0];
  if (!nextEp) return;
  document.getElementById('m-hook').value = `${nextEp.code} · ${nextEp.heTitle || nextEp.title}`;
  document.getElementById('m-sub').value = nextEp.title;
  document.getElementById('m-p1').value = nextEp.ytTitle || nextEp.title;
  document.getElementById('m-p2').value = `מודל: ${nextEp.model} · ${nextEp.resolution}`;
  document.getElementById('m-p3').value = 'רינדור אוטומטי ללא קרדיטים ב-Wan2GP';
  document.getElementById('tab-motion').click();
  showToast(`נטען ${nextEp.code} לסטודיו המושן — לחץ "רנדר והורד וידאו עכשיו"`);
});

document.getElementById('btn-reset-queue').addEventListener('click', () => {
  if (simTimer) clearInterval(simTimer);
  appState.episodes.forEach((e) => {
    e.status = 'queued';
    e.progress = 0;
  });
  saveLocalState();
  renderQueue();
  showToast('התור אופס בהצלחה');
});

document.getElementById('btn-copy-prompt').addEventListener('click', () => {
  const ep = (appState.episodes || []).find((e) => e.id === selectedEpId);
  if (!ep) return;
  navigator.clipboard.writeText(ep.scenePrompt);
  showToast('פרומפט Wan2GP הועתק ללוח!');
});

// Niche preset selector
document.getElementById('inp-niche').addEventListener('change', (e) => {
  const preset = NICHE_PRESETS[e.target.value];
  if (!preset) return;
  document.getElementById('inp-channel').value = preset.channel;
  document.getElementById('inp-character').value = preset.character;
  document.getElementById('inp-theme').value = preset.theme;
  document.getElementById('inp-style').value = preset.style;
});

// LLM Provider selector (show API key input only for BYOK)
document.getElementById('inp-llm-provider').addEventListener('change', (e) => {
  const val = e.target.value;
  document.getElementById('api-key-field').style.display = val === 'workers-ai' ? 'none' : 'block';
  const labels = {
    'workers-ai': 'Workers AI · Llama 3.3 70B',
    anthropic: 'Claude 3.5 Sonnet',
    openai: 'OpenAI GPT-4o Mini',
    gemini: 'Gemini 2.0 Flash',
  };
  document.getElementById('llm-engine-pill').textContent = labels[val] || val;
});

// Real LLM Episode Generator Form
document.getElementById('form-generate-episodes').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-generate-batch');
  btn.disabled = true;
  btn.textContent = 'ה-LLM כותב תסריטים ופרומפטים...';

  const nicheVal = document.getElementById('inp-niche').value;
  const payload = {
    niche: nicheVal === 'custom' ? document.getElementById('inp-theme').value : nicheVal,
    channelName: document.getElementById('inp-channel').value,
    character: document.getElementById('inp-character').value,
    theme: document.getElementById('inp-theme').value,
    model: document.getElementById('inp-model').value,
    count: Number(document.getElementById('inp-count').value),
    visualStyle: document.getElementById('inp-style').value,
    llmProvider: document.getElementById('inp-llm-provider').value,
    apiKey: document.getElementById('inp-api-key').value,
  };

  try {
    const data = await api('/api/episodes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    appState.channelName = payload.channelName;
    appState.model = payload.model;
    appState.episodes = data.episodes;
    appState.lastLlm = data.llmUsed || 'LLM Generated';
    selectedEpId = appState.episodes[0]?.id || null;
    saveLocalState();
    renderQueue();
    showToast(`נוצרו ${appState.episodes.length} פרקים ע"י ${appState.lastLlm}!`);
    document.getElementById('tab-queue').click();
  } catch (err) {
    showToast('שגיאה בקריאת ה-LLM: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'צור 5 פרקים עם LLM אמיתי והכנס לתור';
  }
});

// Add single episode form
document.getElementById('form-add-episode').addEventListener('submit', (e) => {
  e.preventDefault();
  const nextNum = appState.episodes.length + 1;
  const newEp = {
    id: `ep-${Date.now()}`,
    code: `Ep ${nextNum}`,
    title: document.getElementById('add-title').value,
    heTitle: document.getElementById('add-he-title').value || document.getElementById('add-title').value,
    model: appState.model,
    resolution: '1080p',
    frames: 81,
    status: 'queued',
    progress: 0,
    scenePrompt: document.getElementById('add-prompt').value,
    negativePrompt: 'blurry, watermark, low quality',
    ytTitle: document.getElementById('add-yt-title').value || `${document.getElementById('add-title').value} #shorts`,
    ytDescription: 'נוסף ידנית לתור Wan2GP.',
    outputFile: null,
  };
  appState.episodes.push(newEp);
  selectedEpId = newEp.id;
  saveLocalState();
  e.target.reset();
  renderQueue();
  showToast('הפרק נוסף לתור הבאץ׳!');
  document.getElementById('tab-queue').click();
});

// Template swatch picker (6 templates)
document.querySelectorAll('.template-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.template-chip').forEach((c) => c.classList.toggle('active', c === chip));
    document.getElementById('m-theme').value = chip.dataset.theme;
    liveStart = performance.now();
  });
});

function getCurrentMotionSpec() {
  return {
    slug: 'motion-short',
    brand: `${appState.channelName || 'WAN2GP STUDIO'} · CODE MOTION`,
    hook: document.getElementById('m-hook').value,
    subtitle: document.getElementById('m-sub').value,
    points: [
      document.getElementById('m-p1').value,
      document.getElementById('m-p2').value,
      document.getElementById('m-p3').value,
    ].filter(Boolean),
    episodes: appState.episodes.map((e) => `${e.code} · ${e.title}`),
    cta: document.getElementById('m-cta').value,
    ctaSub: 'Wan2GP + Code Motion · $0',
    theme: document.getElementById('m-theme').value,
    aspect: document.getElementById('m-aspect').value,
    voice: document.getElementById('m-voice')?.value || 'he-IL-AvriNeural',
    duration: 7.5,
  };
}

function startLiveCanvasPreview() {
  if (liveAnimId) cancelAnimationFrame(liveAnimId);
  const canvas = document.getElementById('motion-live-canvas');
  const ctx = canvas.getContext('2d');
  liveStart = performance.now();

  function tick(now) {
    if (!isLivePlaying) return;
    const spec = getCurrentMotionSpec();
    const isVertical = spec.aspect !== '16:9';
    const targetW = isVertical ? 720 : 1280;
    const targetH = isVertical ? 1280 : 720;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const elapsed = ((now - liveStart) / 1000) % spec.duration;
    const p = elapsed / spec.duration;
    window.MotionCanvasEngine.drawFrame(ctx, canvas.width, canvas.height, spec, p, elapsed);
    liveAnimId = requestAnimationFrame(tick);
  }
  liveAnimId = requestAnimationFrame(tick);
}

document.getElementById('btn-preview-toggle').addEventListener('click', () => {
  isLivePlaying = !isLivePlaying;
  document.getElementById('btn-preview-toggle').textContent = isLivePlaying ? 'השהה תצוגה' : 'נגן תצוגה חיה';
  if (isLivePlaying) startLiveCanvasPreview();
});

// Motion Graphics Video Render (Server FFmpeg MP4 when local, or Browser Canvas Video when on Cloudflare!)
document.getElementById('form-motion-render').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-render-motion');
  const progBox = document.getElementById('motion-progress-box');
  const progBar = document.getElementById('motion-progress-bar');
  const progPct = document.getElementById('motion-progress-pct');
  const badge = document.getElementById('motion-status-badge');

  btn.disabled = true;
  btn.textContent = 'מרנדר וידאו...';
  progBox.style.display = 'block';
  progBar.style.width = '5%';
  progPct.textContent = '5%';
  badge.textContent = 'RENDERING';
  badge.style.color = '#f07b55';

  const spec = getCurrentMotionSpec();

  try {
    if (runtimeInfo.hasServerFFmpeg) {
      // Local Node.js + Python/FFmpeg MP4 render
      const { job } = await api('/api/motion/render', {
        method: 'POST',
        body: JSON.stringify(spec),
      });
      await new Promise((resolve, reject) => {
        const jobPoll = setInterval(async () => {
          const status = await api(`/api/motion/status/${job.id}`);
          progBar.style.width = `${status.progress}%`;
          progPct.textContent = `${status.progress}%`;
          if (status.status === 'done') {
            clearInterval(jobPoll);
            const meta = {
              id: job.id,
              filename: status.filename,
              title: spec.hook,
              aspect: spec.aspect,
              theme: spec.theme,
              sizeKb: 140,
              url: status.url,
            };
            appState.motionVideos.unshift(meta);
            saveLocalState();
            renderGallery();
            showRecordedPlayer(status.url, status.filename);
            resolve();
          } else if (status.status === 'error') {
            clearInterval(jobPoll);
            reject(new Error(status.error));
          }
        }, 300);
      });
    } else {
      // Edge / Cloudflare: Real-time Browser Canvas + Web Audio MediaRecorder export
      if (liveAnimId) cancelAnimationFrame(liveAnimId);
      const canvas = document.getElementById('motion-live-canvas');
      canvas.style.display = 'block';
      document.getElementById('motion-player').style.display = 'none';

      const result = await window.MotionCanvasEngine.recordVideo(canvas, spec, (pct) => {
        progBar.style.width = `${pct}%`;
        progPct.textContent = `${pct}%`;
      });

      lastRenderedBlob = result.blob;
      const filename = `wan2gp-${spec.theme}-${Date.now().toString().slice(-4)}.${result.ext}`;
      const meta = {
        id: `vid-${Date.now()}`,
        filename,
        title: spec.hook,
        aspect: spec.aspect,
        theme: spec.theme,
        sizeKb: result.sizeKb,
        url: result.url,
      };
      appState.motionVideos.unshift(meta);
      renderQueue();
      renderGallery();
      showRecordedPlayer(result.url, filename);

      if (document.getElementById('yt-auto-upload')?.checked && getYtAuth()?.token) {
        showToast('מעלה אוטומטית ליוטיוב...');
        const up = await uploadBlobToYouTube(result.blob, {
          title: `${spec.hook} #shorts`,
          description: `${spec.subtitle || ''}\nנוצר ופורסם אוטומטית דרך Wan2GP Studio.`,
          privacy: document.getElementById('yt-up-privacy')?.value || 'private',
          scheduleIso: null,
        });
        showToast(`פורסם אוטומטית ליוטיוב! (${up.id})`);
      }
    }

    badge.textContent = 'DONE · VIDEO READY';
    badge.style.color = 'var(--green)';
    showToast('סרטון המושן-גרפיקס רונדר ומוכן להורדה!');
  } catch (err) {
    badge.textContent = 'ERROR';
    showToast('שגיאה ברינדור: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'רנדר והורד וידאו עכשיו';
  }
});

// Scripts Viewer
async function loadScripts() {
  try {
    const serverScripts = await api('/api/scripts');
    scriptsCache = {
      batchQueueJson: buildBatchQueueJson(),
      episodesPromptsTxt: buildEpisodesPromptsTxt(),
      uploadYoutube: serverScripts.uploadYoutube || '',
      installScript: serverScripts.installScript || '',
      batchRunner: serverScripts.batchRunner || '',
    };
  } catch {
    scriptsCache = {
      batchQueueJson: buildBatchQueueJson(),
      episodesPromptsTxt: buildEpisodesPromptsTxt(),
      uploadYoutube: '# Download wan2gp/upload_youtube.py from GitHub repo',
      installScript: '# Run locally from wan2gp/install_wan2gp.sh',
      batchRunner: '# Run locally from wan2gp/run_batch.py',
    };
  }
  document.getElementById('script-viewer').textContent = scriptsCache[activeScriptKey] || '';
}

document.querySelectorAll('.script-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    activeScriptKey = tab.dataset.script;
    document.querySelectorAll('.script-tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.getElementById('script-viewer').textContent = scriptsCache[activeScriptKey] || '';
  });
});

document.getElementById('btn-copy-script').addEventListener('click', () => {
  navigator.clipboard.writeText(scriptsCache[activeScriptKey] || '');
  showToast('הקובץ הועתק ללוח!');
});

document.getElementById('btn-download-script').addEventListener('click', () => {
  const names = {
    batchQueueJson: 'batch_queue.json',
    episodesPromptsTxt: 'episodes_prompts.txt',
    uploadYoutube: 'upload_youtube.py',
    installScript: 'install_wan2gp.sh',
    batchRunner: 'run_batch.py',
  };
  const blob = new Blob([scriptsCache[activeScriptKey] || ''], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = names[activeScriptKey] || 'script.txt';
  a.click();
});

// ===== DIRECT YOUTUBE OAUTH & BROWSER UPLOAD =====
const YT_STORAGE_KEY = 'wan2gp_youtube_auth_v1';
let lastRenderedBlob = null;

function getYtAuth() {
  try {
    return JSON.parse(localStorage.getItem(YT_STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

function saveYtAuth(auth) {
  if (!auth) localStorage.removeItem(YT_STORAGE_KEY);
  else localStorage.setItem(YT_STORAGE_KEY, JSON.stringify(auth));
  updateYtStatusUI();
}

function updateYtStatusUI() {
  const auth = getYtAuth();
  const pill = document.getElementById('yt-status-pill');
  const discBtn = document.getElementById('btn-disconnect-youtube');
  const redirInput = document.getElementById('yt-redirect-uri');
  if (redirInput) redirInput.value = `${window.location.origin}/api/youtube/callback`;

  if (auth && auth.token) {
    pill.textContent = `מחובר: ${auth.channel || 'YouTube'}`;
    pill.style.background = 'rgba(74, 222, 128, 0.16)';
    pill.style.color = '#15803d';
    if (discBtn) discBtn.style.display = 'inline-flex';
  } else {
    pill.textContent = 'לא מחובר ליוטיוב';
    pill.style.background = '';
    pill.style.color = '';
    if (discBtn) discBtn.style.display = 'none';
  }
}

function handleYoutubeHashCallback() {
  if (!window.location.hash || window.location.hash.length < 2) return;
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (params.get('yt_token')) {
    saveYtAuth({
      token: params.get('yt_token'),
      refresh: params.get('yt_refresh') || '',
      channel: params.get('yt_channel') || 'YouTube Channel',
      connectedAt: new Date().toISOString(),
    });
    history.replaceState(null, '', window.location.pathname);
    showToast(`ערוץ היוטיוב "${params.get('yt_channel') || ''}" חובר בהצלחה!`);
    document.getElementById('tab-youtube')?.click();
  } else if (params.get('yt_error')) {
    history.replaceState(null, '', window.location.pathname);
    showToast('שגיאת חיבור יוטיוב: ' + params.get('yt_error'));
  }
}

document.getElementById('btn-copy-redirect')?.addEventListener('click', () => {
  navigator.clipboard.writeText(`${window.location.origin}/api/youtube/callback`);
  showToast('Redirect URI הועתק ללוח!');
});

document.getElementById('btn-connect-youtube')?.addEventListener('click', () => {
  const clientId = document.getElementById('yt-client-id').value.trim();
  const clientSecret = document.getElementById('yt-client-secret').value.trim();
  if (!clientId || !clientSecret) {
    showToast('הזן Client ID ו-Client Secret מ-Google Cloud Console');
    return;
  }
  const authUrl = `/api/youtube/auth?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}`;
  window.location.href = authUrl;
});

document.getElementById('btn-disconnect-youtube')?.addEventListener('click', () => {
  saveYtAuth(null);
  showToast('ערוץ היוטיוב נותק');
});

async function uploadBlobToYouTube(blob, { title, description, privacy, scheduleIso }) {
  const auth = getYtAuth();
  if (!auth || !auth.token) {
    throw new Error('לא מחובר ערוץ יוטיוב — התחבר קודם בלשונית "פרסום ליוטיוב"');
  }

  const finalTitle = title.toLowerCase().includes('#shorts') ? title : `${title} #shorts`;
  const statusObj = {
    privacyStatus: scheduleIso ? 'private' : privacy || 'private',
    selfDeclaredMadeForKids: false,
  };
  if (scheduleIso) statusObj.publishAt = scheduleIso;

  const metadata = {
    snippet: {
      title: finalTitle.slice(0, 100),
      description: (description || '').slice(0, 5000),
      tags: ['shorts', 'ai', 'wan2gp'],
      categoryId: '22',
    },
    status: statusObj,
  };

  const boundary = 'wan2gp_boundary_' + Date.now();
  const metaPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(metadata) +
    `\r\n--${boundary}\r\n` +
    `Content-Type: ${blob.type || 'video/webm'}\r\n\r\n`;
  const endPart = `\r\n--${boundary}--`;

  const multipartBody = new Blob([metaPart, blob, endPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `YouTube API Error (${res.status})`);
  }
  return data;
}

document.getElementById('form-youtube-upload')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-upload-youtube-now');
  const resBox = document.getElementById('yt-upload-result');

  try {
    let blob = lastRenderedBlob;
    if (!blob && appState.motionVideos?.[0]?.url) {
      const r = await fetch(appState.motionVideos[0].url);
      blob = await r.blob();
    }
    if (!blob) {
      showToast('רנדר קודם סרטון בלשונית "מושן-גרפיקס" לפני ההעלאה');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'מעלה ליוטיוב...';
    resBox.textContent = 'Uploading video to YouTube Data API v3...';

    const schedVal = document.getElementById('yt-up-schedule').value;
    const scheduleIso = schedVal ? new Date(schedVal).toISOString() : null;

    const uploaded = await uploadBlobToYouTube(blob, {
      title: document.getElementById('yt-up-title').value,
      description: document.getElementById('yt-up-desc').value,
      privacy: document.getElementById('yt-up-privacy').value,
      scheduleIso,
    });

    const ytUrl = `https://youtube.com/shorts/${uploaded.id}`;
    resBox.innerHTML = `Uploaded! <a href="${ytUrl}" target="_blank" style="color:var(--accent);font-weight:700;">${ytUrl}</a>`;
    showToast('הסרטון הועלה ליוטיוב בהצלחה! 🚀');
  } catch (err) {
    resBox.textContent = 'Error: ' + err.message;
    showToast('שגיאה בהעלאה: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'העלה את הסרטון האחרון ליוטיוב 🚀';
  }
});

// Bootstrap
async function init() {
  handleYoutubeHashCallback();
  updateYtStatusUI();
  try {
    runtimeInfo = await api('/api/health');
    if (runtimeInfo.hasServerFFmpeg) {
      document.getElementById('motion-engine-label').textContent = '* Local FFmpeg + Python MP4 Engine';
    } else if (runtimeInfo.hasWorkersAI) {
      document.getElementById('motion-engine-label').textContent = '* Cloudflare Edge · 60fps Canvas Recorder';
    }
  } catch {}
  renderQueue();
  renderGallery();
  startLiveCanvasPreview();
}

init();
