# Sky Courier — A Bush-Pilot Mail Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/luok5648-sudo/sky-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/luok5648-sudo/sky-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

An original entry for make.fun bounty
[best-flight-game-20261126-0057](https://make.fun/bounty/best-flight-game-20261126-0057)
($500, 50 places paid, ends Sat Nov 28, 2026 08:57 CST).

## The game

A chase-view pseudo-3D flight game, pure static HTML/CSS/JS, no network requests,
no libraries, no image or audio files. All art is drawn on canvas; all sound is
synthesised with WebAudio.

You are a bush pilot flying the mail in a little red prop plane, "Sky-7". Three
legs: a morning ring run down Green Valley, a dusk crossing of the High Pass with
wind gusts, and a night mail run ending in a lit-runway landing.

- **Take off** from the runway: throttle up, hold ↑ to rotate at 58 kt.
- **Fly the rings** (↑/W pitch, ←/→ or A/D bank and turn, SHIFT/CTRL throttle,
  or hold the mouse and steer). Rings pay 100 points, dead centre up to +50 more,
  and +4 fuel each.
- **Mind your fuel and speed**: full throttle drinks fuel, climbing bleeds speed,
  below 48 kt you stall and sink. Run dry and you glide — land or crash.
- **Land**: on the far runway, low, slow and gentle. A hard landing or a
  terrain strike costs a plane; you have three.
- HUD: score, leg, rings, distance to the runway, timer and lives on top; a lit
  instrument panel below with artificial horizon, altimeter, airspeed, a heading
  tape, fuel and throttle gauges, stall and low-fuel warnings.

## Play it locally

```sh
node serve.ts        # serves game/ at http://localhost:8080
# or: python3 -m http.server 8123 --directory game
```

`?seed=N` fixes the valley, the rings and the gusts; `?shot=start|play|end&seed=N`
stages a screenshot scene instead of the loop and sets `window.__shotReady`.

## Hand it in (what main.ts does)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

`main.ts` and `vendor/makefun-game.ts` are the kit's files, kept unchanged.
`screenshots/` holds 3 real renders of the game's own code (1280x720 JPEG,
first by name is the cover). The layout is the kit starter's layout.
