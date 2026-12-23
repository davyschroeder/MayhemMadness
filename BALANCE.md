# Mayhem Madness balance check.

Normal CPU fighters played **16,200 matches** across nine arenas. Each fighter played 3,240 matches, including 360 on each stage. Overall win rates ranged from **46.0% to 54.3%**.

| Fighter | Wins | Overall | Sky Dock | Frost Peak | Ember Core | Moon Grove | Neon Rush | Tide Ruins | Dune Vault | Gear Keep | Star Fall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pip | 1,543 | 47.6% | 48.9% | 47.2% | 52.2% | 47.5% | 44.4% | 47.8% | 45.3% | 48.1% | 47.2% |
| Bolt | 1,582 | 48.8% | 47.5% | 48.9% | 49.7% | 49.7% | 45.6% | 46.1% | 51.9% | 49.4% | 50.6% |
| Roxy | 1,754 | 54.1% | 58.6% | 53.3% | 50.3% | 58.6% | 52.2% | 58.1% | 48.1% | 53.9% | 54.2% |
| Kiko | 1,759 | 54.3% | 53.3% | 58.9% | 50.8% | 54.2% | 56.9% | 56.9% | 51.9% | 51.4% | 54.2% |
| Vex | 1,637 | 50.5% | 51.4% | 46.9% | 50.0% | 49.4% | 58.1% | 51.4% | 49.2% | 51.7% | 46.7% |
| Toro | 1,591 | 49.1% | 47.2% | 49.2% | 52.2% | 48.1% | 46.1% | 48.1% | 51.9% | 48.3% | 50.8% |
| Inky | 1,624 | 50.1% | 50.6% | 52.2% | 48.6% | 49.7% | 51.7% | 45.6% | 50.6% | 51.7% | 50.6% |
| Lux | 1,628 | 50.2% | 48.1% | 51.7% | 51.9% | 50.3% | 47.5% | 50.0% | 53.3% | 51.4% | 48.1% |
| Cinder | 1,490 | 46.0% | 48.1% | 43.3% | 46.7% | 45.3% | 45.6% | 44.7% | 48.3% | 45.8% | 46.1% |
| Moss | 1,592 | 49.1% | 46.4% | 48.3% | 47.5% | 47.2% | 51.9% | 51.4% | 49.4% | 48.3% | 51.7% |

## Charging a heavy attack.

The [CPU](src/cpu.asm) can charge against a guard or an opponent just outside heavy range. On Normal and Expert it can wait up to 32 extra frames. Easy uses the ordinary swing. All fighters on human controllers can hold for 60 extra frames. The automated matches therefore cover only part of the strategy available in a local duel.

## What to try in a local duel.

The largest matchup difference was Kiko against Bolt, with 228 wins in 360 fights for Kiko. The lowest individual arena win rate was Cinder on Frost Peak with 156 wins in 360 matches (43.3%). Try these matchups near a platform edge. Human players may exploit openings or time their guards differently.

## Method and reproduction.

Snes9x 1.63 ran a test ROM with the regular [combat](src/combat.asm), CPU and scoring routines. It skipped rendering and audio and advanced simulation ticks without waiting for the display. Each of the 45 distinct fighter pairs played both starting positions with 20 seeds in each of nine arenas.

The 7,200 matches on the original four stages reproduced every previous winner, game clock, stock count and damage value. The accelerated harness takes a different number of emulator frames to run the simulation.

Player one won 8,182 times and player two won 8,018 times. All 16,200 matches ended before the two-minute timer expired. The game clock showed an average of about 46 seconds elapsed. Each winner agreed with the final stock and damage values.

With Node.js, 64tass, a C compiler and a local Snes9x libretro core, run the following from the project root. Replace the core path with the absolute path on your machine.

```sh
node tools/rom.cjs --test
cc -std=c99 -O2 tests/matchups.c /absolute/path/snes9x_libretro.so -o build/matchups
for arena in 0 1 2 3 4 5 6 7 8
do
  build/matchups build/test.sfc "build/matches-${arena}.csv" "$arena" 20
done
```

The [test harness](tests/matchups.c) records the seed, seats, result, time left, stocks and damage. CSV fighter IDs follow the table starting at zero. Winning seat 1 or 2 identifies the winner and 0 indicates a draw. The frames column counts emulator frames during accelerated simulation.

The [recorded matches](tests/matches.csv) contain all 16,200 results, sorted by stage, trial and fighter IDs.
