# Mayhem Madness balance check.

The Normal CPU controlled both fighters in **7,200 matches** with Power Strike and the directional attacks enabled. Overall win rates ranged from **45.8% to 55.2%**. Each fighter played 1,440 matches, including 360 in each arena.

| Fighter | Wins | Overall | Sky Dock | Frost Peak | Ember Core | Moon Grove |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pip | 705 | 49.0% | 48.9% | 47.2% | 52.2% | 47.5% |
| Bolt | 705 | 49.0% | 47.5% | 48.9% | 49.7% | 49.7% |
| Roxy | 795 | 55.2% | 58.6% | 53.3% | 50.3% | 58.6% |
| Kiko | 782 | 54.3% | 53.3% | 58.9% | 50.8% | 54.2% |
| Vex | 712 | 49.4% | 51.4% | 46.9% | 50.0% | 49.4% |
| Toro | 708 | 49.2% | 47.2% | 49.2% | 52.2% | 48.1% |
| Inky | 724 | 50.3% | 50.6% | 52.2% | 48.6% | 49.7% |
| Lux | 727 | 50.5% | 48.1% | 51.7% | 51.9% | 50.3% |
| Cinder | 660 | 45.8% | 48.1% | 43.3% | 46.7% | 45.3% |
| Moss | 682 | 47.4% | 46.4% | 48.3% | 47.5% | 47.2% |

## Charging a heavy attack.

The [CPU](src/cpu.asm) can charge against a guard or an opponent just outside heavy range. On Normal and Expert it can wait up to 32 extra frames. Easy uses the ordinary swing. All fighters on human controllers can hold for 60 extra frames. The automated matches therefore cover only part of the strategy available in a local duel.

## What to try in a local duel.

The largest matchup difference was Roxy against Vex, with 107 wins in 160 fights for Roxy. The lowest individual arena win rate was Cinder on Frost Peak with 156 wins in 360 matches (43.3%). Try these matchups near a platform edge. Human players may exploit openings or time their guards differently.

## Method and reproduction.

Snes9x 1.63 ran a test ROM with the regular [combat](src/combat.asm), CPU and scoring routines. It skipped rendering and audio and advanced simulation ticks without waiting for the display. Each of the 45 distinct fighter pairs played both starting positions with 20 seeds in each of four arenas.

A separate check sampled the current attack in SNES memory during the first 90 matches in each arena. All ten fighters used all four directional attacks. We also observed the CPU charging heavy attacks. These 360 replays matched the corresponding results in the table and count only once.

Player one won 3,677 times and player two won 3,523 times. All 7,200 matches ended before the two-minute timer expired. The game clock showed an average of about 46 seconds elapsed. Each winner agreed with the final stock and damage values.

With Node.js, 64tass, a C compiler and a local Snes9x libretro core, run the following from the project root. Replace the core path with the absolute path on your machine.

```sh
node tools/rom.cjs --test
cc -std=c99 -O2 tests/matchups.c /absolute/path/snes9x_libretro.so -o build/matchups
for arena in 0 1 2 3
do
  build/matchups build/test.sfc "build/matches-${arena}.csv" "$arena" 20
done
```

The [test harness](tests/matchups.c) records the seed, seats, result, time left, stocks and damage. CSV fighter IDs follow the table starting at zero. Winning seat 1 or 2 identifies the winner and 0 indicates a draw. The frames column counts emulator frames during accelerated simulation.

The [recorded matches](tests/matches.csv) contain all 7,200 results, sorted by stage, trial and fighter IDs.
