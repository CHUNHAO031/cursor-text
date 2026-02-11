"""
FastAPI backend: /generate-track orchestrates vision -> prompt optimization -> audio.
"""

import tempfile
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile

from prompt_optimizer import optimize_prompt
from services.audio import generate_audio
from services.vision import caption_image

app = FastAPI(
    title="Synth API",
    description="Image → caption → music tags → 15s audio",
    version="0.1.0",
)


def _allowed_image(content_type: str, filename: str) -> bool:
    allowed = {"image/jpeg", "image/png", "image/gif", "image/webp"}
    if content_type and content_type.split(";")[0].strip().lower() in allowed:
        return True
    ext = Path(filename or "").suffix.lower()
    return ext in {".jpg", ".jpeg", ".png", ".gif", ".webp"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/generate-track")
async def generate_track(image: UploadFile = File(...)):
    """
    Orchestrate the full pipeline:
    1. Vision: BLIP image captioning → description
    2. Translation: description → music tags (prompt optimization)
    3. Audio: MusicGen Large → 15s clip
    Returns: { "audio_url": "...", "caption": "..." }
    """
    if not image.filename and not image.content_type:
        raise HTTPException(status_code=400, detail="No image file provided")
    if not _allowed_image(image.content_type or "", image.filename or ""):
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Use JPEG, PNG, GIF, or WebP.",
        )

    suffix = Path(image.filename or "image").suffix or ".jpg"
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            content = await image.read()
            tmp.write(content)
            tmp_path = tmp.name

        try:
            # Step 1: Vision – BLIP image captioning
            caption = caption_image(tmp_path)
            if not caption:
                raise HTTPException(
                    status_code=502,
                    detail="Image captioning failed (BLIP returned empty).",
                )

            # Step 2: Translation – description → music tags
            music_prompt = optimize_prompt(caption)

            # Step 3: Audio – MusicGen Large, 15 seconds
            audio_url = generate_audio(
                prompt=music_prompt,
                duration_seconds=15,
                model_version="large",
            )
            if not audio_url:
                raise HTTPException(
                    status_code=502,
                    detail="Audio generation failed (MusicGen returned no URL).",
                )

            return {"audio_url": audio_url, "caption": caption}
        finally:
            Path(tmp_path).unlink(missing_ok=True)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
