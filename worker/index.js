/**
 * Wan2GP Studio — Cloudflare Worker Entrypoint
 * - Serves static frontend assets via env.ASSETS
 * - Connects to REAL LLM via Cloudflare Workers AI (env.AI) or optional BYOK (Claude / OpenAI / Gemini)
 * - Generates bespoke Wan2GP episode batches & local GPU setup scripts
 */

const INSTALL_SCRIPT = `#!/usr/bin/env bash
# Wan2GP Local GPU Installer (Track 1 — Zero Credits, Unlimited Batch Rendering)
# Upstream repo: https://github.com/deepbeepmeep/Wan2GP

set -euo pipefail
INSTALL_DIR="\${1:-./Wan2GP}"

if [ ! -d "$INSTALL_DIR" ]; then
  git clone https://github.com/deepbeepmeep/Wan2GP.git "$INSTALL_DIR"
else
  git -C "$INSTALL_DIR" pull --ff-only
fi

cd "$INSTALL_DIR"
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install torch==2.6.0 torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124
pip install -r requirements.txt
echo "Setup complete! Launch with: python wgp.py --listen"
`;

const BATCH_RUNNER = `#!/usr/bin/env python3
"""
Wan2GP Nightly Batch Runner — Reads batch_queue.json exported from Wan2GP Studio
and submits each episode sequentially to a local Wan2GP Gradio endpoint (0 credits).
"""
import argparse, json, sys
from pathlib import Path

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--queue", default="wan2gp/batch_queue.json")
    parser.add_argument("--api-url", default="http://127.0.0.1:7860")
    args = parser.parse_args()

    data = json.loads(Path(args.queue).read_text(encoding="utf-8"))
    from gradio_client import Client
    client = Client(args.api_url)

    for idx, ep in enumerate(data.get("episodes", []), 1):
        print(f"[{idx}/{len(data['episodes'])}] Rendering {ep['title']} ({ep['model']})...")
        res = client.predict(
            prompt=ep["scenePrompt"],
            negative_prompt=ep.get("negativePrompt", "blurry, watermark, low quality"),
            resolution=ep.get("resolution", "1080p"),
            video_length=ep.get("frames", 81),
            api_name="/generate_video",
        )
        print("  -> Output:", res)

if __name__ == "__main__":
    main()
`;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

function buildLlmPrompt({ channelName, character, theme, visualStyle, model, count, niche }) {
  return `You are an expert YouTube Shorts & AI video director creating a batch of ${count} short animated/video episodes for Wan2GP (${model}).

Channel Name: ${channelName}
Niche / Topic: ${niche || theme}
Main Character / Subject: ${character}
Visual Style: ${visualStyle}

Return ONLY a valid JSON array (no markdown fences, no commentary) of exactly ${count} objects. Each object MUST have:
- "title": short catchy English episode title (2-4 words)
- "heTitle": short catchy Hebrew episode title (2-5 words)
- "scenePrompt": rich, cinematic English video generation prompt (35-55 words) tailored for ${model}, specifying subject, action, environment, lighting, texture, and camera movement
- "negativePrompt": concise comma-separated negative prompt in English
- "ytTitle": viral Hebrew YouTube Shorts title with 1 emoji and #shorts
- "ytDescription": 1-2 sentence Hebrew YouTube Shorts description

Make every episode distinct, creative, and tailored specifically to "${niche || theme}".`;
}

function extractJsonArray(rawText) {
  const cleaned = String(rawText || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function callRealLlm(env, body) {
  const provider = body.llmProvider || 'workers-ai';
  const apiKey = (body.apiKey || '').trim();
  const prompt = buildLlmPrompt(body);

  // 1. Optional BYOK: Anthropic Claude
  if (provider === 'anthropic' && apiKey) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-latest',
        max_tokens: 1800,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API error (${res.status})`);
    const data = await res.json();
    const text = data.content?.[0]?.text || '';
    const items = extractJsonArray(text);
    if (!items) throw new Error('Could not parse JSON from Anthropic response');
    return { items, providerLabel: 'Claude 3.5 Sonnet (Anthropic)' };
  }

  // 2. Optional BYOK: OpenAI
  if (provider === 'openai' && apiKey) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.8,
        messages: [
          { role: 'system', content: 'Return ONLY a valid JSON array with no markdown.' },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API error (${res.status})`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '';
    const items = extractJsonArray(text);
    if (!items) throw new Error('Could not parse JSON from OpenAI response');
    return { items, providerLabel: 'GPT-4o Mini (OpenAI)' };
  }

  // 3. Optional BYOK: Google Gemini
  if (provider === 'gemini' && apiKey) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.8 },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini API error (${res.status})`);
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const items = extractJsonArray(text);
    if (!items) throw new Error('Could not parse JSON from Gemini response');
    return { items, providerLabel: 'Gemini 2.0 Flash (Google)' };
  }

  // 4. Default: Cloudflare Workers AI (Real LLM on the Edge — $0 extra API key needed!)
  if (env.AI) {
    const aiRes = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
      messages: [
        { role: 'system', content: 'You output strictly valid JSON arrays only. Never include markdown code fences or prose.' },
        { role: 'user', content: prompt },
      ],
      max_tokens: 1800,
      temperature: 0.75,
    });
    const text = typeof aiRes === 'string' ? aiRes : aiRes.response || JSON.stringify(aiRes);
    const items = extractJsonArray(text);
    if (items && items.length) {
      return { items, providerLabel: 'Cloudflare Workers AI · Llama 3.3 70B' };
    }
  }

  throw new Error('LLM unavailable');
}

function fallbackEpisodes({ character, theme, visualStyle, model, count = 5 }) {
  const safeTheme = (theme || 'חברות ושיתוף').trim();
  const safeChar = (character || 'דובי קטן').trim();
  const safeStyle = (visualStyle || 'Stylized 3D Pixar-inspired tactile animation').trim();
  const beats = [
    ['The Morning Spark', 'ניצוץ הבוקר', `discovers an unexpected clue about ${safeTheme} at sunrise, golden rim lighting, slow dolly-in`],
    ['The Clever Twist', 'הטוויסט המפתיע', `tries a bold idea around ${safeTheme} that triggers a joyful chain reaction, dynamic tracking shot`],
    ['Teamwork Moment', 'רגע של עבודת צוות', `joins forces with a quirky sidekick to solve a puzzle about ${safeTheme}, orbital camera arc`],
    ['The Big Reveal', 'הגילוי הגדול', `unveils a colorful creation celebrating ${safeTheme}, dramatic low-angle push-in`],
    ['Golden Finale', 'סיום מרגש', `celebrates under glowing twilight lanterns after mastering ${safeTheme}, sweeping crane pullback`],
  ];
  return Array.from({ length: Math.min(8, Math.max(1, Number(count) || 5)) }, (_, i) => {
    const [en, he, act] = beats[i % beats.length];
    return {
      title: en,
      heTitle: he,
      scenePrompt: `${safeStyle}, ${safeChar} ${act}, ultra-crisp 1080p cinematic composition.`,
      negativePrompt: 'blurry, watermark, text, deformed geometry, low quality',
      ytTitle: `${he} | ${safeChar} · פרק ${i + 1} #shorts`,
      ytDescription: `פרק ${i + 1} בנושא ${safeTheme}. מותאם לרינדור לילה ב-${model}.`,
    };
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        runtime: 'cloudflare-workers',
        hasWorkersAI: Boolean(env.AI),
        hasServerFFmpeg: false,
      });
    }

    if (pathname === '/api/episodes/generate' && request.method === 'POST') {
      try {
        const body = await request.json();
        const model = body.model || 'Wan2.1 · Text2Video 14B';
        const count = Math.min(8, Math.max(1, Number(body.count) || 5));

        let rawItems;
        let llmUsed = 'Template Fallback';
        let llmError = null;

        try {
          const llmResult = await callRealLlm(env, { ...body, model, count });
          rawItems = llmResult.items.slice(0, count);
          llmUsed = llmResult.providerLabel;
        } catch (err) {
          llmError = err.message;
          rawItems = fallbackEpisodes({ ...body, model, count });
        }

        const episodes = rawItems.map((item, idx) => ({
          id: `ep-${Date.now()}-${idx + 1}`,
          code: `Ep ${idx + 1}`,
          title: item.title || `Episode ${idx + 1}`,
          heTitle: item.heTitle || item.title || `פרק ${idx + 1}`,
          model,
          resolution: '1080p',
          frames: 81,
          status: 'queued',
          progress: 0,
          scenePrompt: item.scenePrompt || '',
          negativePrompt: item.negativePrompt || 'blurry, watermark, low quality',
          ytTitle: item.ytTitle || `${item.heTitle || item.title} #shorts`,
          ytDescription: item.ytDescription || '',
          outputFile: null,
        }));

        return jsonResponse({ ok: true, episodes, llmUsed, llmError });
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message }, 500);
      }
    }

    if (pathname === '/api/scripts' && request.method === 'GET') {
      return jsonResponse({
        installScript: INSTALL_SCRIPT,
        batchRunner: BATCH_RUNNER,
        uploadYoutube: `# Full YouTube Data API v3 uploader is in wan2gp/upload_youtube.py\n# Clone repo: git clone https://github.com/avivashke/Youtube-studio.git\n# Install:    pip install -r requirements.txt\n# Dry-run:    python3 wan2gp/upload_youtube.py --dry-run\n# Upload:     python3 wan2gp/upload_youtube.py --privacy private --schedule-hours 4\n`,
      });
    }

    // YouTube OAuth 2.0 — Start Auth Flow (uses Worker secrets or client_id query param)
    if (pathname === '/api/youtube/auth' && request.method === 'GET') {
      const clientId = url.searchParams.get('client_id') || env.YOUTUBE_CLIENT_ID || '';
      const clientSecret = url.searchParams.get('client_secret') || '';
      if (!clientId) {
        return jsonResponse({ ok: false, error: 'Missing YouTube OAuth Client ID' }, 400);
      }
      const redirectUri = `${url.origin}/api/youtube/callback`;
      const statePayload = btoa(JSON.stringify({ clientId, clientSecret }));
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly');
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      authUrl.searchParams.set('state', statePayload);
      return Response.redirect(authUrl.toString(), 302);
    }

    // YouTube OAuth 2.0 — Exchange Code for Tokens
    if (pathname === '/api/youtube/callback' && request.method === 'GET') {
      const code = url.searchParams.get('code');
      const stateRaw = url.searchParams.get('state') || '';
      const errParam = url.searchParams.get('error');
      if (errParam || !code) {
        return Response.redirect(`${url.origin}/#yt_error=${encodeURIComponent(errParam || 'missing_code')}`, 302);
      }
      let parsedState = {};
      try {
        parsedState = JSON.parse(atob(stateRaw));
      } catch {}

      const clientId = parsedState.clientId || env.YOUTUBE_CLIENT_ID || '';
      const clientSecret = parsedState.clientSecret || env.YOUTUBE_CLIENT_SECRET || '';
      const redirectUri = `${url.origin}/api/youtube/callback`;

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        return Response.redirect(
          `${url.origin}/#yt_error=${encodeURIComponent(tokenData.error_description || tokenData.error || 'token_exchange_failed')}`,
          302
        );
      }

      // Fetch connected channel name
      let channelTitle = 'Connected YouTube Channel';
      try {
        const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const chJson = await chRes.json();
        channelTitle = chJson.items?.[0]?.snippet?.title || channelTitle;
      } catch {}

      const hash = new URLSearchParams({
        yt_token: tokenData.access_token,
        yt_refresh: tokenData.refresh_token || '',
        yt_channel: channelTitle,
      }).toString();
      return Response.redirect(`${url.origin}/#${hash}`, 302);
    }

    // Serve static assets from /public
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
