# Mayhem Madness balance check.

The Normal CPU controlled both fighters in **7,200 matches** with directional attacks enabled. Overall win rates ranged from **45.8% to 54.9%**. Each fighter played 1,440 matches, including 360 in each arena.

| Fighter | Wins | Overall | Sky Dock | Frost Peak | Ember Core | Moon Grove |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pip | 710 | 49.3% | 50.0% | 47.8% | 51.7% | 47.8% |
| Bolt | 704 | 48.9% | 47.2% | 47.8% | 50.0% | 50.6% |
| Roxy | 790 | 54.9% | 58.3% | 54.2% | 49.4% | 57.5% |
| Kiko | 784 | 54.4% | 53.3% | 59.2% | 50.3% | 55.0% |
| Vex | 718 | 49.9% | 51.7% | 47.5% | 50.3% | 50.0% |
| Toro | 697 | 48.4% | 46.4% | 48.6% | 51.7% | 46.9% |
| Inky | 719 | 49.9% | 50.0% | 51.7% | 48.1% | 50.0% |
| Lux | 729 | 50.6% | 48.6% | 53.1% | 50.8% | 50.0% |
| Cinder | 660 | 45.8% | 48.1% | 42.8% | 46.9% | 45.6% |
| Moss | 689 | 47.8% | 46.4% | 47.5% | 50.8% | 46.7% |

## Tuning and independent check.

The first [CPU](src/cpu.asm) test with directional attacks favoured Sky Break against a descending rival and often committed to Meteor. In 3,600 matches with that version, Kiko won 59.2% and Cinder won 39.3%. The revised CPU sometimes jumps instead of using Sky Break and attempts fewer risky dives. The [combat guide](COMBAT.md) explains how to use all four attacks.

We used the first ten seeds per pairing to choose the CPU settings, then repeated the test with ten fresh seeds per pairing. Each column covers 3,600 matches, or 720 per fighter. Replaying the first ten seeds reproduced the earlier results for the selected settings exactly.

| Fighter | Tuning set | Fresh seeds |
| --- | ---: | ---: |
| Pip | 51.1% | 47.5% |
| Bolt | 47.5% | 50.3% |
| Roxy | 55.3% | 54.4% |
| Kiko | 52.8% | 56.1% |
| Vex | 46.8% | 52.9% |
| Toro | 46.5% | 50.3% |
| Inky | 51.0% | 48.9% |
| Lux | 50.6% | 50.7% |
| Cinder | 49.0% | 42.6% |
| Moss | 49.4% | 46.2% |

## What to try in a local duel.

The largest matchup difference was Roxy against Vex, with 107 wins in 160 fights for Roxy. The lowest individual arena win rate was Cinder on Frost Peak with 154 wins in 360 matches (42.8%). Try these matchups near a platform edge. Human players may exploit openings or time their guards differently.

## Method and reproduction.

Snes9x 1.63 ran a test ROM with the regular [combat](src/combat.asm), CPU and scoring routines. It skipped rendering and audio and advanced simulation ticks without waiting for the display. Each of the 45 distinct fighter pairs played both starting positions with 20 seeds in each of four arenas.

A separate check sampled the current attack in SNES memory during the first 90 matches in each arena. All ten fighters used all four new attacks. These 360 replays matched the corresponding results in the table and count only once.

Player one won 3,657 times and player two won 3,543 times. All 7,200 matches ended before the two-minute timer expired. The game clock showed an average of about 46 seconds elapsed. Each winner agreed with the final stock and damage values.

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
