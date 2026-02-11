"""Audio generation via Replicate MusicGen Large."""

from typing import Optional

MUSICGEN_RUN = "meta/musicgen"


def generate_audio(
    prompt: str,
    duration_seconds: int = 15,
    model_version: str = "large",
) -> Optional[str]:
    """
    Generate audio from a text prompt using MusicGen Large.
    Returns the URL of the generated audio file, or None on failure.
    """
    import replicate

    output = replicate.run(
        MUSICGEN_RUN,
        input={
            "prompt": prompt,
            "duration": duration_seconds,
            "model_version": model_version,
        },
        use_file_output=False,
    )
    if output is None:
        return None
    # Replicate may return URL string or FileOutput with .url
    if isinstance(output, str) and output.startswith("http"):
        return output
    if hasattr(output, "url"):
        return getattr(output, "url", None)
    if isinstance(output, (list, tuple)) and output:
        first = output[0]
        if hasattr(first, "url"):
            return getattr(first, "url", None)
        if isinstance(first, str) and first.startswith("http"):
            return first
    return str(output) if output else None
