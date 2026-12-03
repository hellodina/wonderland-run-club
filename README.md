# Wonderland

**run. walk. tag what you love.**

A lens for Snap Specs, the AR glasses. You're out on a run and something makes it better: a dog that clearly wants to say hi, a pocket of late light, a mural you'd never noticed. Pinch the air and it's tagged, right where it happened. Later, someone else on that route finds it.

Most running apps are built for training: streaks, leaderboards, recovery scores, a buzz on your wrist. Wonderland keeps the real numbers (pace, distance, progress toward a race) and adds the part nobody records. No streaks, no shame for a skipped week, nothing that pings you mid-stride.

## What works today

All of this runs in Lens Studio's Preview. None of it has been tried on real glasses yet.

- **Welcome.** "WONDERLAND" and the tagline float ahead for about 2.5 seconds, then fade. A pinch skips it.
- **Pinch to tag.** Pinch in open air and a glowing marker lands a meter ahead, just below eye level, facing you. It saves the time and GPS position. A short cooldown means one pinch makes one tag.
- **First-time hint.** "Something made you smile? Pinch to tag it" shows until your first tag, then never again.
- **Voice label.** After a pinch, say what it is ("dog") and the word floats above the marker. Silence still saves the tag. This works with a simulated voice; the real mic is next.

## What's next

- **Palm-up stats.** Turn your palm up to see pace and distance. Nothing stays on screen otherwise.
- **Share card.** A post-run card with your real stats next to the joy tags you dropped, on a top-down map of the route.
- **Shared map.** Lasting tags (a view, a tree, a mural) stay for others to find. Moment tags (animals, a musician) live on your card and drop off the map.
- **Landmark routes.** Loops past famous LA trees and street murals, preloaded as built-in tags.

## How it's built

- **Lens Studio 5.25**, targeting Specs, written in TypeScript
- **Spectacles Interaction Kit** for pinch and hand input, **UI Kit** for in-world text
- **CLAD**, Snap's AI build plugin, run through **Claude Code**. Most of the scene setup and scripts came out of that loop.
- **Gemini** for the art: `tools/generate_art.py` makes the icon set, tag marker and share card background

## Project layout

```
Wonderland/            Lens Studio project
  Assets/Scripts/
    WelcomeScreen.ts   intro beat, fades and gets out of the way
    JoyTagDropper.ts   pinch → marker + GPS
    TagGuide.ts        first-time hint and voice label
art-output/            generated icons, tag marker, share card background
tools/generate_art.py  art generator
```

## Open it

1. Install Lens Studio 5.25 or later.
2. Open `Wonderland/Wonderland.esproj`.
3. Set the Preview device to Spectacles and press play. Clicks stand in for pinches.

To regenerate art, put a `GEMINI_API_KEY` in a `.env` file at the repo root and run `python3 tools/generate_art.py`.

## Palette

From Sanzo Wada's color combination #144. Picked for the Specs display, which adds light: black reads as clear, so there are no dark mid-tones to get lost.

| | Hex | Used for |
|---|---|---|
| Orange | `#FF5200` | icons, title |
| Magenta | `#B319AB` | glow, marker, tagline |
| Black | `#000000` | the background (see-through on glasses) |
| White | `#FFFFFF` | hot core of the neon lines |

Icons look like neon tubes in the world. On the share card they sit in dark navy circles so they don't melt into the orange.
