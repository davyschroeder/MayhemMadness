# Mayhem Madness balance check.

All ten fighters won between **47.5% and 53.8%** of their matches in 3,600 simulated fights. The Normal CPU controlled both seats. Each fighter played 720 matches, including 180 in each arena.

| Fighter | Wins | Overall | Sky Dock | Frost Peak | Ember Core | Moon Grove |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pip | 361 | 50.1% | 50.6% | 50.6% | 53.3% | 46.1% |
| Bolt | 356 | 49.4% | 47.8% | 47.2% | 46.1% | 56.7% |
| Roxy | 359 | 49.9% | 49.4% | 49.4% | 47.8% | 52.8% |
| Kiko | 387 | 53.8% | 55.0% | 53.3% | 57.8% | 48.9% |
| Vex | 352 | 48.9% | 48.3% | 41.1% | 51.7% | 54.4% |
| Toro | 348 | 48.3% | 45.6% | 48.3% | 49.4% | 50.0% |
| Inky | 367 | 51.0% | 51.1% | 53.3% | 46.7% | 52.8% |
| Lux | 356 | 49.4% | 52.8% | 46.7% | 48.3% | 50.0% |
| Cinder | 342 | 47.5% | 49.4% | 52.8% | 47.2% | 40.6% |
| Moss | 372 | 51.7% | 50.0% | 57.2% | 51.7% | 47.8% |

## What changed.

Bolt and Toro each won over 82% in the initial 1,080 matches. The revised [fighter tables](src/combat.asm) give opponents more time to react to their specials, reduce their resistance to launches and shorten recovery after Inky lands a hook. The [combat guide](COMBAT.md) lists the resulting values.

The largest remaining matchup difference was Kiko against Toro, with 51 wins in 80 fights. Cinder won 40.6% on Moon Grove. These are useful matchups for human playtesting. A CPU can miss player strategies such as repeated edge pressure or carefully timed counters.

## Method and reproduction.

Snes9x 1.63 ran a test ROM with the regular combat, CPU and scoring routines. It skipped rendering and audio and advanced simulation ticks without waiting for the display. Each of the 45 distinct fighter pairs played both starting positions with ten seeds in each of four arenas. The first five sweeps also informed tuning. The other five gave a separate check, with win rates from 46.4% to 54.2%.

Player one won 1,827 times and player two won 1,773 times. All 3,600 matches ended before the two-minute timer expired. The game clock showed an average of about 45 seconds elapsed. Each winner agreed with the final stock and damage values.

With Node.js, 64tass, a C compiler and a local Snes9x libretro core, run the following from the project root. Replace the core path with the absolute path on your machine.

```sh
node tools/rom.cjs --test
cc -std=c99 -O2 tests/matchups.c /absolute/path/snes9x_libretro.so -o build/matchups
for arena in 0 1 2 3
do
  build/matchups build/test.sfc "build/matches-${arena}.csv" "$arena" 10
done
```

The [test harness](tests/matchups.c) records the seed, seats, result, time left, stocks and damage. CSV fighter IDs follow the table starting at zero. Winning seat 1 or 2 identifies the winner and 0 indicates a draw. The frames column counts emulator frames during accelerated simulation.

The [recorded matches](tests/matches.csv) contain all 3,600 results, sorted by stage, trial and fighter IDs.
