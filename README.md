# Aether Rift Arena ⚔️✨

Fast-paced, AI-driven hero battles inspired by the feel of team arena games.

![Aether Rift Arena Hero Screenshot](docs/hero-screenshot.png)

## What this is

Aether Rift Arena is a real-time NPC-vs-NPC combat sandbox where two AI teams fight with distinct hero archetypes, ability kits, and emergent synergies.

No turns. No waiting. Just constant movement, casting, repositioning, skirmishing, and base pressure.

## Core experience

- **5v5 AI hero battle** by default
- **Pantheon of heroes** with different roles and power profiles
- **Conjuring + combat effects**: projectiles, zones, bursts, crowd control
- **Meta interactions** between frontline, support, control, assassin, and mage behavior
- **Continuous match flow** with kills, respawns, and objective pressure

## Hero pantheon (v1)

- **Vanguard** — frontline bruiser with slam + defensive bulwark
- **Arcanist** — ranged burst mage with bolts and nova zones
- **Shade** — high-mobility assassin with blink and execution pressure
- **Warden** — controller with snares and area denial
- **Oracle** — support with healing, shielding, and team sustain

## Why this is fun

The AI is not scripted into one rigid pattern. It makes tactical decisions in context:

- chase vs kite
- cast vs hold cooldown
- retreat under pressure
- push enemy base if lane opens
- combine kit effects for tempo swings

That means every match feels a little different, especially as you tweak chaos/speed/seed.

## Controls

- **Seed**: deterministic variation source for match behavior
- **Chaos**: aggression and unpredictability tuning
- **Game Speed**: tempo control for simulations
- **New Match**: reset and reroll battle
- **Pause/Resume**: freeze action to inspect state

## Run locally

```bash
cd ~/projects/bio-arena-duel
npm install
npm run dev
```

Then open:

- `http://localhost:4690`
- or LAN: `http://<your-lan-ip>:4690`

## Tech

- Node.js + Express (simple static app host)
- Canvas 2D renderer (fast and portable)
- Browser-side AI simulation loop

## Current status

Experimental and rapidly evolving. Built for speed, spectacle, and emergent behavior.

## Next ideas

- item/shop system and hero builds
- jungle camps and neutral objectives
- ultimates + cooldown HUD overlays
- team draft phase
- replay/spectator camera mode

---

If you like emergent AI combat, fork it and tune the roster.
