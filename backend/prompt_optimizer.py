"""
Prompt optimization: convert image description (vision caption) into music tags
suitable for MusicGen (genre, mood, BPM, instruments, atmosphere).
"""

import re
from typing import Optional

# Mood/atmosphere keywords -> music descriptors and typical BPM
MOOD_MAP = {
    "sad": ("melancholic", "piano", "minor key", 70),
    "happy": ("upbeat", "major key", "bright", 120),
    "calm": ("ambient", "peaceful", "soft", 80),
    "rainy": ("lo-fi", "rain sounds", "chill", 85),
    "rain": ("lo-fi", "rain sounds", "chill", 85),
    "city": ("urban", "lo-fi hip hop", "night drive", 90),
    "night": ("nocturnal", "atmospheric", "synth", 95),
    "sunny": ("bright", "acoustic", "warm", 100),
    "dark": ("dark ambient", "ominous", "low", 70),
    "peaceful": ("ambient", "minimal", "piano", 72),
    "energetic": ("upbeat", "drums", "bass", 128),
    "romantic": ("soft", "piano", "strings", 90),
    "angry": ("intense", "distorted", "aggressive", 140),
    "dreamy": ("reverb", "ethereal", "pad", 85),
    "lonely": ("minimal", "piano", "melancholic", 65),
    "cozy": ("warm", "acoustic", "lo-fi", 88),
    "melancholic": ("piano", "minor", "slow", 72),
    "nostalgic": ("vintage", "warm", "tape", 95),
    "chaotic": ("noise", "experimental", "fast", 150),
    "minimal": ("minimal", "space", "piano", 70),
    "epic": ("orchestral", "cinematic", "strings", 100),
    "mysterious": ("ambient", "synth", "reverb", 80),
}

# Scene/object hints -> genre or texture
SCENE_MAP = {
    "beach": "ocean waves, chill, acoustic",
    "forest": "nature, ambient, soft",
    "mountains": "cinematic, ambient, wide",
    "street": "urban, lo-fi hip hop",
    "room": "intimate, acoustic",
    "car": "synthwave, 80s, drive",
    "cafe": "jazz, piano, cozy",
    "office": "minimal, electronic",
    "party": "electronic, house, 120 BPM",
    "concert": "live, dynamic, crowd",
}

# Fallback BPM by description length / generic
DEFAULT_BPM = 90


def _normalize(text: str) -> str:
    """Lowercase and collapse whitespace."""
    return " ".join(re.split(r"\s+", text.lower().strip()))


def _extract_mood_and_scene(description: str) -> tuple[list[str], int]:
    """Find mood/scene keywords and infer BPM."""
    normalized = _normalize(description)
    words = set(re.findall(r"[a-z]+", normalized))
    tags: list[str] = []
    bpm = DEFAULT_BPM

    for keyword, value in MOOD_MAP.items():
        if keyword in words or keyword in normalized:
            if isinstance(value[-1], int):
                bpm = value[-1]
                tags.extend(value[:-1])
            else:
                tags.extend(value)
            break

    for scene, scene_desc in SCENE_MAP.items():
        if scene in words or scene in normalized:
            tags.append(scene_desc)
            break

    return tags, bpm


def optimize_prompt(image_description: str) -> str:
    """
    Convert an image caption (e.g. 'a sad rainy city') into music tags
    for MusicGen (e.g. 'Lo-fi hip hop, rain sounds, melancholic, 80 BPM, piano').

    Uses keyword mapping for mood/scene and adds genre, BPM, and instruments.
    """
    if not image_description or not image_description.strip():
        return "ambient, soft, piano, 80 BPM"

    desc = image_description.strip()
    tags, bpm = _extract_mood_and_scene(desc)

    # Build final prompt: prefer mapped tags, then add generic structure
    if not tags:
        tags = ["ambient", "atmospheric", "piano"]

    # Deduplicate and format
    seen: set[str] = set()
    parts: list[str] = []
    for t in tags:
        for part in (t.split(",") if "," in t else [t]):
            part = part.strip()
            if part and part not in seen:
                seen.add(part)
                parts.append(part)

    parts.append(f"{bpm} BPM")
    return ", ".join(parts)
