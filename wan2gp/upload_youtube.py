#!/usr/bin/env python3
"""
YouTube Data API v3 Auto-Uploader & Scheduler ($0 Free Quota — up to 6 Shorts/day)
Reads wan2gp/batch_queue.json and uploads rendered MP4 files from outputs/
with automatic titles, descriptions, #shorts tags, and spaced publishAt scheduling.

Setup:
  1. pip install -r requirements.txt
  2. Place Google OAuth Desktop App credentials at: wan2gp/client_secret.json
  3. Run once: python3 wan2gp/upload_youtube.py --dry-run
  4. Upload:   python3 wan2gp/upload_youtube.py --privacy private --schedule-hours 4
"""

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]


def get_youtube_service(client_secret_path: Path, token_path: Path):
    try:
        from google.auth.transport.requests import Request
        from google.oauth2.credentials import Credentials
        from google_auth_oauthlib.flow import InstalledAppFlow
        from googleapiclient.discovery import build
    except ImportError:
        print(
            "Missing Google API libraries. Install them with:\n"
            "  pip install google-api-python-client google-auth-oauthlib google-auth-httplib2",
            file=sys.stderr,
        )
        sys.exit(1)

    creds = None
    if token_path.exists():
        creds = Credentials.from_authorized_user_file(str(token_path), SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not client_secret_path.exists():
                print(
                    f"Missing {client_secret_path}!\n"
                    "Download OAuth 2.0 Desktop App JSON from Google Cloud Console\n"
                    "and save it as wan2gp/client_secret.json",
                    file=sys.stderr,
                )
                sys.exit(1)
            flow = InstalledAppFlow.from_client_secrets_file(str(client_secret_path), SCOPES)
            creds = flow.run_local_server(port=0)
        token_path.write_text(creds.to_json(), encoding="utf-8")

    return build("youtube", "v3", credentials=creds)


def upload_video(youtube, video_path: Path, title: str, description: str, tags: list[str], privacy: str, publish_at: str | None, made_for_kids: bool):
    from googleapiclient.http import MediaFileUpload

    status_body = {
        "privacyStatus": "private" if publish_at else privacy,
        "selfDeclaredMadeForKids": made_for_kids,
    }
    if publish_at:
        status_body["publishAt"] = publish_at

    body = {
        "snippet": {
            "title": title[:100],
            "description": description[:5000],
            "tags": tags,
            "categoryId": "22",  # People & Blogs (24 = Entertainment, 27 = Education)
        },
        "status": status_body,
    }

    media = MediaFileUpload(str(video_path), chunksize=4 * 1024 * 1024, resumable=True, mimetype="video/mp4")
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            print(f"    Upload progress: {int(status.progress() * 100)}%")

    vid_id = response.get("id")
    print(f"  -> Uploaded! https://youtube.com/shorts/{vid_id}")
    return vid_id


def main():
    parser = argparse.ArgumentParser(description="Upload & schedule Shorts to YouTube ($0 quota)")
    parser.add_argument("--queue", default="wan2gp/batch_queue.json", help="Path to batch_queue.json")
    parser.add_argument("--outputs-dir", default="outputs", help="Directory containing rendered .mp4 files")
    parser.add_argument("--video", default="", help="Optional single .mp4 file to upload")
    parser.add_argument("--client-secret", default="wan2gp/client_secret.json", help="Google OAuth client_secret.json")
    parser.add_argument("--token", default="wan2gp/token.json", help="Cached OAuth token path")
    parser.add_argument("--privacy", default="private", choices=["private", "unlisted", "public"])
    parser.add_argument("--schedule-hours", type=float, default=0, help="If > 0, space scheduled publishAt every N hours")
    parser.add_argument("--made-for-kids", action="store_true", help="Mark videos as Made for Kids")
    parser.add_argument("--dry-run", action="store_true", help="Preview upload plan without calling YouTube API")
    parser.add_argument("--result-json", default="", help="Write a JSON report (ids + URLs) for the autopilot notification")
    args = parser.parse_args()

    queue_path = Path(args.queue)
    episodes = []
    if queue_path.exists():
        data = json.loads(queue_path.read_text(encoding="utf-8"))
        episodes = data.get("episodes", [])

    if args.video:
        videos = [Path(args.video)]
    else:
        out_dir = Path(args.outputs_dir)
        videos = sorted(out_dir.glob("*.mp4")) if out_dir.exists() else []

    if not videos:
        print(f"No .mp4 files found in {args.outputs_dir}. Render videos first!", file=sys.stderr)
        sys.exit(1)

    print("============================================================")
    print(f"  YouTube Shorts Auto-Uploader ({len(videos)} video(s))")
    print(f"  Privacy: {args.privacy} | Schedule spacing: {args.schedule_hours}h | Quota: $0")
    print("============================================================")

    youtube = None if args.dry_run else get_youtube_service(Path(args.client_secret), Path(args.token))
    now_utc = datetime.now(timezone.utc)
    results = []

    for idx, vid in enumerate(videos):
        ep = episodes[idx] if idx < len(episodes) else {}
        yt_meta = ep.get("youtube", {})
        title = yt_meta.get("title") or f"{vid.stem.replace('-', ' ')} #shorts"
        if "#shorts" not in title.lower():
            title = f"{title} #shorts"
        desc = yt_meta.get("description") or "Created with Wan2GP Studio — 100% open-source pipeline."
        tags = ["shorts", "ai", "animation", "wan2gp"]

        publish_at = None
        if args.schedule_hours > 0:
            sched_dt = now_utc + timedelta(hours=args.schedule_hours * (idx + 1))
            publish_at = sched_dt.strftime("%Y-%m-%dT%H:%M:%SZ")

        print(f"\n[{idx + 1}/{len(videos)}] {vid.name}")
        print(f"  Title:    {title}")
        print(f"  Schedule: {publish_at or args.privacy}")

        if args.dry_run:
            print("  [dry-run] Skipped API call.")
            results.append(
                {
                    "file": vid.name,
                    "id": None,
                    "url": None,
                    "title": title,
                    "privacy": args.privacy,
                    "publishAt": publish_at,
                    "dryRun": True,
                }
            )
            continue

        vid_id = upload_video(youtube, vid, title, desc, tags, args.privacy, publish_at, args.made_for_kids)
        results.append(
            {
                "file": vid.name,
                "id": vid_id,
                "url": f"https://youtube.com/shorts/{vid_id}" if vid_id else None,
                "title": title,
                "privacy": "private" if publish_at else args.privacy,
                "publishAt": publish_at,
                "dryRun": False,
            }
        )

    if args.result_json:
        result_path = Path(args.result_json)
        result_path.parent.mkdir(parents=True, exist_ok=True)
        result_path.write_text(
            json.dumps(
                {
                    "uploadedAt": datetime.now(timezone.utc).isoformat(),
                    "privacy": args.privacy,
                    "scheduleHours": args.schedule_hours,
                    "videos": results,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        print(f"Result report written to {result_path}")

    print("\nAll done!")


if __name__ == "__main__":
    main()
