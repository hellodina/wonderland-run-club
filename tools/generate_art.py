#!/usr/bin/env python3
"""Generate Wonderland lens art with Gemini.

Usage:
  python3 tools/generate_art.py            # all assets
  python3 tools/generate_art.py icon_dog   # one asset by name

Reads GEMINI_API_KEY from .env. Writes PNGs to art-output/ (review there
before copying anything into the Lens Studio Assets folder).
Direction: Lusso Archive picks — warm saturated palette, neon-tube line
icons, Airview-style top-down route poster.
"""
import base64, json, os, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "art-output"
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image")

# Sanzo Wada combination #144 (pick 5), roles per Lusso's Iris framework.
# Chosen for Specs' additive display: black = transparent, bright warm
# hues glow; no dark mid-tones that turn ghostly; no alarm red, no lime.
PALETTE = {
    "Anchor":     ("Night Run Black",   "#000000"),
    "Energy":     ("Taco Truck Orange", "#FF5200"),
    "Atmosphere": ("Jacaranda Magenta", "#B319AB"),
    "Anomaly":    ("Hot White Core",    "#FFFFFF"),
}
PAL = ", ".join(f"{role} {name} {hexv}" for role, (name, hexv) in PALETTE.items())

# Specs uses an additive display: pure black renders as transparent.
# So in-world art goes on pure black, never white.
ICON_STYLE = (
    "Single glowing neon-tube line icon, like a hand-bent glass neon sign. "
    "One continuous stroke weight, rounded ends, a bright near-white hot core "
    f"inside each tube. Tube color Taco Truck Orange {PALETTE['Energy'][1]}, "
    f"soft outer glow in Jacaranda Magenta {PALETTE['Atmosphere'][1]}. "
    "Centered, filling about 70% of "
    "the frame, lots of empty space. Background pure solid black #000000, "
    "no gradient, no floor, no reflections, no text, no letters, no border. "
    "Simple and readable at very small size. Warm, playful, slightly retro."
)

ASSETS = {
    # --- Lasting tags (stay on the shared map) ---
    "icon_tree":  f"A friendly rounded tree with a full canopy. {ICON_STYLE}",
    "icon_mural": f"A paint brush crossing a small framed wall with one swoosh of paint. {ICON_STYLE}",
    "icon_view":  f"A sun setting behind two rolling hills. {ICON_STYLE}",
    # --- Moment tags (own share card only) ---
    "icon_dog":   f"A happy dog face with floppy ears and tongue out. {ICON_STYLE}",
    "icon_music": f"Two joined music notes with a little sparkle. {ICON_STYLE}",
    "icon_light": f"A four-point sparkle with two small sparkles beside it. {ICON_STYLE}",
    # --- In-world tag marker ---
    "tag_marker": (
        "A glowing neon-tube map pin outline, rounded teardrop shape with an "
        "empty circle in the middle (an icon will sit inside). "
        f"Tube color Jacaranda Magenta {PALETTE['Atmosphere'][1]} with a bright "
        f"near-white hot core, soft orange {PALETTE['Energy'][1]} outer glow. "
        "Centered, background pure solid black #000000, no text, no shadow."
    ),
    # --- Share card background (text added later in the lens) ---
    "share_card_bg": (
        "Vertical 9:16 travel-poster artwork in the style of 1970s Swissair "
        "'Airview' posters: one crisp, clearly readable aerial photograph shot "
        "straight down over Silver Lake Reservoir in Los Angeles at golden "
        "hour: the round reservoir of dark water, curving hillside streets, "
        "rooftops and palm trees all clearly visible. Bright and sunny, not "
        "murky. One saturated Taco Truck Orange #FF5200 color wash over the "
        "photo, small touches of magenta #B319AB in the warm light, deep "
        "black #000000 in the shadows and water. A calm flat area of plain "
        "warm color filling the top third and a strip along the left edge, "
        "for text added later. Retro print texture with slight grain. "
        "No text, no letters, no logos, no people."
    ),
}


ASPECT = {"share_card_bg": "9:16"}


def load_key():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text().splitlines():
            if line.startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip()
    return os.environ.get("GEMINI_API_KEY", "")


def generate(name, prompt, key):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    config = {"responseModalities": ["IMAGE"]}
    if name in ASPECT:
        config["imageConfig"] = {"aspectRatio": ASPECT[name]}
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": config}
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json",
                                          "x-goog-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        print(f"  {name}: HTTP {e.code} {e.read().decode()[:300]}")
        return False
    for cand in data.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline:
                (OUT / f"{name}.png").write_bytes(base64.b64decode(inline["data"]))
                print(f"  {name}: saved art-output/{name}.png")
                return True
    print(f"  {name}: no image returned")
    return False


def main():
    key = load_key()
    if not key or key == "paste_your_key_here":
        sys.exit("No key yet: paste GEMINI_API_KEY into .env and save.")
    OUT.mkdir(exist_ok=True)
    (OUT / "prompts.json").write_text(json.dumps(ASSETS, indent=2))
    names = sys.argv[1:] or list(ASSETS)
    print(f"Model: {MODEL}")
    ok = sum(generate(n, ASSETS[n], key) for n in names)
    print(f"Done: {ok}/{len(names)} images")


if __name__ == "__main__":
    main()
