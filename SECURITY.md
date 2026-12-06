# Security Policy — Wan2GP Studio

## Supported Versions
Only the latest `main` branch is maintained with security updates.

## Reporting a Vulnerability
Please report security issues privately to:
- **Email:** `avivashke95@gmail.com`
- **Target Response SLA:** Initial acknowledgment within 72 hours.

## Security Practices
- **Ephemeral BYOK Keys:** Optional third-party LLM keys (Anthropic, OpenAI, Gemini) supplied through the studio UI are forwarded only for the active generation request and are never stored in Worker state, logs, or repository files.
- **OAuth Credential Isolation:** YouTube Data API v3 OAuth secrets and refresh tokens (`wan2gp/client_secret.json`, `wan2gp/token.json`), `.env`, `.dev.vars`, `data/`, and rendered `outputs/*.mp4` are excluded via `.gitignore` and audited in CI.
- **Zero-Key Edge Default:** Default LLM script generation runs natively through Cloudflare Workers AI bindings (`env.AI`) with zero external API keys required.
