# The Mountain of Change · 易

A 3D exploration and study app for the I Ching. All 64 hexagrams hang in space as the
**Mountain of Change** — seven tiers by yang-line count, pure Earth (坤) at the base, pure
Heaven (乾) at the summit — with every single-line change a physical edge between adjacent
tiers. Select a hexagram to light its threads; drill in to study it.

## Run

```sh
npm install
npm run dev
```

## Verify the data layer

```sh
npx tsx scripts/verify.ts
```

Checks all 64 King Wen numbers, the King Wen inverse/complement pairing invariant,
relation math (inverse 綜, complement 錯, nuclear 互), and the 1·6·15·20·15·6·1 tier
structure.

## Design

Design decisions live in the mood-board artifacts (rounds 1–4, see project memory).
Locked: Mountain of Change layout · light + dark modes · theming as a first-class
feature (ten chords in `src/themes/themes.ts`, default **Ink Holds Five Colors** 墨分五色) ·
motion language of slow damped glides, breathing glow, no springy UI physics.

A theme is a set of semantic roles (`src/themes/types.ts`), not a bag of colors:
void/field/panel grounds, yang/yin figures, mark (selection & change — under 5% of any
screen), text/dim, and a glow budget. Switching themes crossfades every role at once.

## Architecture notes

- `src/data/` — hexagram data generated from the King Wen trigram matrix; relations
  computed from the 6-bit binary structure, never hand-listed.
- `src/three/Mountain.tsx` — the lattice, nodes, threads, atmosphere, and camera rig.
  All motion is frame-rate-independent damping (`maath/easing`); `prefers-reduced-motion`
  disables breath and auto-rotation.
- `src/content/source.ts` — pluggable study-content sources. Classical text (public
  domain) is the next content milestone; a personal-vault notes source is planned but
  intentionally not wired yet.
- `src/oracle/provider.ts` — LLM interpretation interface, strictly prompt-gated (the
  oracle never runs unasked). Default provider will shell out to the local `claude` CLI
  via a small sidecar; an Anthropic-API provider can drop in behind the same interface.

## Roadmap

1. ~~Scaffold, data layer, themes, 3D mountain, study shell~~ (v0.1)
2. Classical text content + hanzi for all 64 hexagrams
3. Cast flow (yarrow/coin) + transformation animation along the lattice
4. Oracle sidecar (`claude` CLI provider)
5. Vault notes source ("A Warrior's Guide to the I Ching")
