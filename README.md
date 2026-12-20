# Northlight Post

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/shieui/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/shieui/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

An aurora flight game for the desktop browser. You fly the NP-3 "Posthorn",
a ski-equipped mail plane, up a frozen fjord under the northern lights:
take off from the Home Ice runway, thread every glowing aurora ring to
deliver its parcel, ride thermals to save fuel, then land back on the ice
for your grade — before the fuel, or the dawn, runs out.

Everything is original and generated in code: the projected fjord terrain,
the aurora curtains, the aircraft, the lit instruments and the WebAudio
engine, wind and chime sounds. There are no images, no libraries and no
network requests; the game is plain static files under `game/`.

## How to play

- Press **Enter** or click **Take Off**; **1** / **2** choose the route
  (Aurora Dawn: 8 wide rings; Whiteout Post: 12 tight rings, gusting
  crosswind, less fuel).
- Throttle up with **W**, rotate with **↑** at about 165 km/h, and follow
  the amber beacon, compass diamond and fjord chart to each ring. Centred
  rings score more.
- After the last parcel, turn for home, ease the throttle back, flare,
  touch down gently on the runway and roll to a stop. Score rewards ring
  accuracy, a soft landing, fuel left, hull intact and a fast route.
- Flying too slowly stalls the wing; hard arrivals bend the hull; boost
  burns fuel fast. Run out of fuel and you glide home — or ditch in the snow.

## Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ | pitch (climb / descend) |
| ← / → | bank and turn |
| W / S | throttle up / down |
| Shift or Space | boost |
| C | brake / airbrake |
| Mouse drag | steer |
| P | pause |
| M | mute |
| R | restart route |

The lit instrument panel shows airspeed, attitude, altitude and climb rate,
with throttle, fuel and hull bars; the compass tape and fjord chart track
the next ring.

## Run it

```sh
node serve.ts
```

Then open the printed address (http://localhost:8080) in a desktop browser.
Any static file server pointed at `game/` works just as well.

Screenshot scenes are built in for reproducible captures:
`?shot=cover`, `?shot=ring`, `?shot=landing`, `?shot=title`
(see `shots.json`).

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — routes, palette, helpers
- `game/src/world.js` — fjord heightfield, rings, thermals, scatter
- `game/src/physics.js` — flight model: lift, stall, fuel, landings
- `game/src/render.js` — chase-view renderer: sky, terrain, rings, aircraft
- `game/src/hud.js` — instruments, compass, fjord chart, screens
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/input.js` — keyboard and mouse steering
- `game/src/main.js` — game state, scoring, main loop
- `main.ts` — make.fun hand-in: copies `game/` + `screenshots/` and writes
  `dossier.json` with the vendored library

MIT licensed — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
