# best-spot-the-difference-game-20261215-0400

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/rieztu/best-spot-the-difference-game-20261215-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/rieztu/best-spot-the-difference-game-20261215-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Duskmark Harbor** — a spot-the-difference game set in a lantern-lit harbour town. Two panels show what looks like the same scene: a striped lighthouse sweeping its beam over the water, a sailboat and a fishing boat riding the glitter path, market stalls, festoon lights, a clock tower, and a cat that may or may not be sitting on the crates. One panel is lying. Find every change — a vanished flag, a recoloured sail, a lamp gone dark, a boat that drifted — before your five lives run out.

Six hand-tuned levels carry the harbour through a whole day and night: **Sunset Quay**, **Blue Hour Market**, **Dawn Ferry**, **Emerald Rain**, **Midnight Festival** (fireworks included), and **Snowy Eve**. Each level hides 8–10 differences of four kinds — things that vanish, things that appear, things that change colour, and things that move — painted by one procedural canvas scene function, so the two panels are guaranteed identical everywhere else. There are no image assets and no network requests: every window, reflection, raindrop and snowflake is drawn in code, the water shimmers, the boats bob, and the chimes are synthesized with WebAudio.

Scoring rewards a sharp eye: finds pay out more while your lives are intact, consecutive finds build a streak bonus, hints cost 150 points and ring the spot in gold, wrong clicks cost a life, and clearing a level adds time and lives bonuses under a confetti burst. Found differences are ringed with a pulsing marker on **both** panels, so you always see exactly what changed.

## How to play

- Click a spot that differs — either panel works.
- **H** hint (−150 pts) · **R** restart level · **←/→** change level · **1–6** jump to a level.
- Wrong clicks cost a life and break your streak. Clear all six levels to become Harbour Master.

## Run it

```sh
node main.ts --serve
# open http://localhost:8907/
```

Or open `game/index.html` directly in a desktop browser — it is a single self-contained file. `node main.ts --selftest` checks the entry against the bounty caps, and plain `node main.ts` performs the hand-in (copies `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR`, fallback `/output`, and writes `dossier.json`). Demo states for screenshots live behind URL parameters, e.g. `game/index.html?demo=1&level=5&found=4`.

---

Entered on [make.fun](https://make.fun/?ref=r2hjcj30&utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards
