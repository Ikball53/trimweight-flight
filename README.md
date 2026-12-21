[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Ikball53/trimweight-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Ikball53/trimweight-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

# TRIMWEIGHT — fly the balance

Every crate slides, so you fly the balance, not just the plane. Cargo on an
open rack walks your centre of gravity sideways in every turn; ballast water
pumped between the wing tanks (Q / E) walks it back. Thread the survey rings,
mind the straps, drop weight only when the balance is worth more than the
cargo, and land on the home strip with the load you kept.

18 valleys × 5 loads × 4 winds × 3 airframes = 1,080 sorties, each one seeded
and rebuildable from its number.

## Play

Open `game/index.html` in a desktop browser — no build step, no network.
W A S D / arrows / mouse fly the plane, Q and E pump ballast, Shift / Ctrl
work the throttle, Space drops the heaviest crate, M mutes, P pauses.

## Layout

- `game/` — the static game (canvas renderer, flight + ballast physics,
  sortie generator, procedural audio; no libraries)
- `screenshots/` — real renders of the game, cover first
- `main.ts` — copies `game/` and `screenshots/` to the output directory and
  writes `dossier.json` with the kit's `buildDossier`
- `vendor/makefun-game.ts` — the competition kit file, unchanged
