# Mayhem Madness combat.

Each fighter starts with three lives. Damage raises the distance of the next launch. Land quick hits to build damage, then aim a heavy attack toward a nearby edge. You win by taking the last life. If time runs out, remaining lives come first, then lower damage. Equal lives and damage produce a draw.

## SNES controls.

| Input | Action |
| --- | --- |
| D-pad left or right | Run, turn or steer in the air. Release both directions on the ground to turn toward the opponent. |
| B or D-pad up | Jump. Tap again in flight for a second jump. |
| D-pad down | Tap to drop through an upper platform. Hold while descending to fall faster. |
| Y | Quick strike. Useful for interrupting a slower move. |
| Tap A | Heavy strike. Six pixels more reach than a quick strike and stronger launch scaling. |
| Hold A, then release | Power Strike. Watch the meter below your name and let go to strike. |
| Down + Y | Low Sweep. Slide into a low strike. |
| Down + A | Ground Slam on a platform, Meteor Dive in the air. |
| Up + A | Sky Break. Catch a jumping rival overhead. |
| X | Character special. Each fighter has an individual cooldown. |
| L or R | Hold on the ground to guard from either direction. Release to recharge. |
| Start on pad one | Pause or resume. While paused, X restarts the match and Select returns to the title. |
| Select in training | Restore both fighters to their starting positions and clear damage. |

Walking off an edge leaves a four-frame grace period for a ground jump. After that, one air jump remains. Save the air jump to recover from a launch. Aim a rush back toward the platform when recovering. A rush toward the outside edge can cost you a life.

## Power Strike.

Hold A without Up or Down. The startup freezes just before the swing while your opponent can still move or interrupt you. Release to strike immediately once charging has started. Keep holding to fire automatically when the meter turns gold. Guard or parry an incoming Power Strike with L or R. A well-timed quick strike can interrupt the windup.

| Extra frames held | Damage bonus | Extra reach |
| ---: | ---: | ---: |
| 0–7 | 0 | 0 px |
| 8 | +1 | 1 px |
| 32 | +4 | 4 px |
| 56–59 | +7 | 7 px |
| 60 | +10 | 7 px |

Each eight extra frames add one point of damage and one pixel of reach until the final bonus. Each two add one unit of launch force. The maximum adds about one second to the normal windup and brings total damage to 22–26% depending on the fighter. Releasing early and tapping A again cannot restart the charge mid-swing. Up + A and Down + A keep their directional attacks even when held.

## Directional attacks.

Press both inputs together. On an upper platform, pressing Down first will drop you through it. Pressing Up first will start a jump. Pressing Up and A together keeps your jump available. The direction is stored with the attack during the six-frame input buffer. For Down + A, your footing when the attack begins decides which move comes out.

| Move | Damage | Active frames | Ends at | Best use |
| --- | ---: | --- | ---: | --- |
| Low Sweep | 8% | 4–9 | 21 | Close a small gap. A jump can clear the low hit. You can also sweep in the air. |
| Ground Slam | 12% | 10–14 | 34 | Catch a rival on either side within 31 pixels. A miss leaves a long opening. |
| Sky Break | 11% | 6–11 | 27 | Strike up to 39 pixels above you. The narrow arc rewards good positioning. |
| Meteor Dive | 13% | 4–21 | 34 | Stall briefly, then plunge. Hit an airborne opponent to send them down or a grounded one to launch them upward. |

An early landing advances Meteor Dive to frame 19. The landing can still hit through frame 21 if the dive has not connected. Aim over solid ground because a miss over the edge can cost you a life.

In Training, the last directional attack appears below the arena. **HIT** confirms contact. Start with Low Sweep, close the remaining gap, then try Sky Break as your rival lands. Press Select to try again.

## Fighter stats.

Speed and jump are the maximum running speed and initial upward impulse in sixteenths of a pixel per simulation frame. Weight is the amount subtracted from the launch impulse. Higher values resist knockback. Y, A and X show added damage. Reach is the forward quick-strike check in pixels. Start and cooldown count simulation frames from the special input.

<!-- stats-start -->

| Fighter | Speed | Jump | Weight | Y | A | X | Reach | Start | Cooldown |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Pip | 46 | 91 | 7 | 7 | 14 | 15 | 25 | 4 | 65 |
| Bolt | 40 | 87 | 10 | 6 | 14 | 14 | 26 | 9 | 82 |
| Roxy | 54 | 91 | 5 | 6 | 13 | 12 | 26 | 5 | 65 |
| Kiko | 49 | 101 | 3 | 7 | 14 | 13 | 26 | 4 | 84 |
| Vex | 51 | 95 | 3 | 5 | 12 | 10 | 24 | 6 | 78 |
| Toro | 36 | 83 | 12 | 7 | 15 | 14 | 24 | 12 | 108 |
| Inky | 39 | 88 | 8 | 6 | 14 | 10 | 30 | 6 | 70 |
| Lux | 42 | 93 | 7 | 6 | 14 | 11 | 26 | 8 | 83 |
| Cinder | 37 | 85 | 13 | 8 | 16 | 16 | 26 | 10 | 78 |
| Moss | 48 | 94 | 6 | 6 | 13 | 8 | 27 | 5 | 50 |

<!-- stats-end -->

## Special moves.

| Fighter | Move | Use |
| --- | --- | --- |
| Pip | Fire uppercut | Rise through a jumping rival and launch upward. The lift also helps recover. |
| Bolt | Electric piston | Strike horizontally from just beyond ordinary punching range. |
| Roxy | Roller kick | Close a gap at high speed. Choose the starting distance carefully. |
| Kiko | Frog leap | Jump up and forward to intercept a fighter on a higher platform. |
| Vex | Wing blink | Phase forward 27 pixels, then slash on either side. The crossing grants five frames of protection. |
| Toro | Bull charge | Commit to a long rush with a strong finish. Leave room to stop. |
| Inky | Tentacle hook | Pull a distant target inward for a follow-up. Stay level with the opponent. |
| Lux | Ice shard | Send a slow projectile across the stage. A hit adds nine frames of stun. |
| Cinder | Lava smash | Launch nearby rivals upward on either side. Anticipate their landing. |
| Moss | Swift arrow | Fire a fast horizontal projectile to cover an approach. |

## Timing and defense.

The simulation counts the input frame as zero. A quick strike can hit on frames 3 through 6 and ends on frame 16. A heavy strike can hit on frames 9 through 13 and ends on frame 31. Charging holds the heavy attack at age 8, delaying its active and recovery frames by the time held. Attacks connect once. Both contact checks run before either hit resolves, so simultaneous hits can trade. A six-frame input buffer can carry a tap through the end of recovery. The simulation pauses briefly on impact.

Guard starts with 60 energy and costs one per held frame. During the first four frames, a block costs no additional energy and has little pushback. A later block costs twice the incoming damage. If that empties the meter, the defender is stunned for 23 frames and cannot guard for 58 frames. Simply holding until empty locks guard for 45 frames. Free movement recharges the meter.

The main floor spans pixels 28 through 227 at height 176. The upper platforms can be crossed from below. In the five arenas starting with Neon Rush, both upper platforms move. A rider keeps their position relative to the ledge, including while guarding or charging. Jump to leave it or tap Down to drop. A pause or the brief freeze on impact stops both platforms. The countdown and a Training reset return them to their starting positions. A fighter loses a life past the horizontal blast limits, above the ceiling or below the screen. A surviving fighter returns after 46 simulation frames with 85 frames of protection. Attacking ends that protection early. Training keeps all three lives and disables the clock.

## Implementation notes.

The simulation is in [src/combat.asm](src/combat.asm). The paired actor fields in [src/ram.asm](src/ram.asm) use offsets zero and two. The CPU supplies the same held and newly pressed buttons as a controller. Position and velocity use signed 16-bit integers with four fractional bits. The tuning tables at the end of the combat source follow the fighter atlas order. Damage is displayed up to 999 percent. The launch formula caps the contribution from damage at 180 before move-specific scaling.
