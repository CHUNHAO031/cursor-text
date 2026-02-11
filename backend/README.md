# Synth API (FastAPI)

Image → caption → music tags → 15s audio pipeline.

## Endpoint: `POST /generate-track`

- **Input:** `image` (file) — JPEG, PNG, GIF, or WebP.
- **Output:** `{ "audio_url": "<url>", "caption": "<generated caption>" }`

### Pipeline

1. **Vision (BLIP)** — Replicate `salesforce/blip` to caption the image.
2. **Translation** — `prompt_optimizer.optimize_prompt()` turns the caption into music tags (e.g. "Lo-fi hip hop, rain sounds, melancholic, 80 BPM, piano").
3. **Audio (MusicGen Large)** — Replicate `meta/musicgen` with `model_version="large"`, 15 seconds.

## Setup

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
# source .venv/bin/activate  # macOS/Linux
pip install -r requirements.txt
```

Set your Replicate API token (get it from [replicate.com/account/api-tokens](https://replicate.com/account/api-tokens)):

```bash
set REPLICATE_API_TOKEN=r8_xxxx
# export REPLICATE_API_TOKEN=r8_xxxx  # macOS/Linux
```

Or copy `.env.example` to `.env` and load it (e.g. with `python-dotenv` if you add it).

## Run

From the **backend** directory (so imports resolve):

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

- Health: `GET http://localhost:8000/health`
- Generate: `POST http://localhost:8000/generate-track` with form field `image` (file).

## Prompt optimization

`prompt_optimizer.py` maps image-description keywords to music tags and BPM (e.g. "sad rainy city" → "lo-fi, rain sounds, melancholic, 85 BPM, …"). You can extend `MOOD_MAP` and `SCENE_MAP` to tune the style.
