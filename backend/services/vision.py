"""Image captioning via Replicate BLIP."""

from pathlib import Path
from typing import Optional

# Use latest BLIP for image captioning
BLIP_MODEL = "salesforce/blip:2e1dddc8621f72155f24cf2e0adbde548458d3cab9f00c0139eea840d0ac4746"


def _parse_blip_output(output) -> Optional[str]:
    if output is None:
        return None
    if isinstance(output, str):
        return output.strip()
    if hasattr(output, "__iter__") and not isinstance(output, (str, bytes)):
        parts = list(output)
        return " ".join(str(p) for p in parts).strip() if parts else None
    return str(output).strip()


def caption_image(image_path: str | Path) -> Optional[str]:
    """
    Run BLIP on an image file and return the caption.
    Requires REPLICATE_API_TOKEN to be set.
    """
    import replicate

    path = Path(image_path)
    if not path.is_file():
        return None

    with open(path, "rb") as f:
        output = replicate.run(BLIP_MODEL, input={"image": f})
    return _parse_blip_output(output)


def caption_image_from_url(image_url: str) -> Optional[str]:
    """Run BLIP on an image URL (e.g. after uploading)."""
    import replicate

    output = replicate.run(BLIP_MODEL, input={"image": image_url})
    return _parse_blip_output(output)
