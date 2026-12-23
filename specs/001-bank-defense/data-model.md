# Data Model: Bank Defense (First Playable Version)

**Plan**: [plan.md](./plan.md) | **File format**: [contracts/game-data.md](./contracts/game-data.md)

Distances are in map units, times in seconds. The simulation converts times to steps of 1/60 s.

## Content (fixed during a round)

| Entity | Fields |
|--------|--------|
| **TowerType** | id, name, description, price, range, cooldown, flightTime, effect, look |
| **Effect** | one of: damage (amount), blast (amount, radius), slow (factor, duration) |
| **BanditType** | id, name, health, speed, bounty, theft, look |
| **Wave** | list of groups: bandit type, count, interval, delay |
| **Map** | width, height, trail (list of points, the last one is the bank), spots (id, position) |
| **RoundSetup** | cash, vault, refundShare |

## State (changes during a round)

| Entity | Fields | Notes |
|--------|--------|-------|
| **Round** | step, phase, wave, cash, vault, towers, bandits, shots, pending arrivals | `wave` is 0 before the first wave |
| **Tower** | spot, type, step at which it is ready again | At most one per spot |
| **Bandit** | number, type, health, distance along the trail, slow factor, step at which the slowdown ends | The position is calculated from the distance |
| **Shot** | effect, target (bandit number), aim point (used by blasts), step at which it lands | Independent of its tower, so it survives a sale |

Pause and speed are **not** part of the round. They belong to the clock in the web layer.

## Phases of a round

```text
building ──start wave──▶ wave ──no bandits left, waves remain──▶ building
                          ├──no bandits left in the last wave──▶ won
                          └──vault empty──────────────────────▶ lost
```

- "No bandits left" means that none are on the trail and none are still to arrive.
- `won` and `lost` are final. Playing again creates a new round.
- Shots still in the air when a wave ends are removed. They have no target left.
- Towers can be built and sold in `building` and in `wave`.

## Order within one step

1. Bandits that are due appear at the start of the trail.
2. Expired slowdowns end, then all bandits move.
3. Bandits at the bank steal and leave. If the vault is empty, the phase becomes `lost` and the step
   ends.
4. Shots that are due land. Bandits without health leave and pay their bounty.
5. Towers that are ready aim at the bandit in range that is furthest along the trail, and shoot. If
   two are equally far, the one that appeared first is chosen.
6. If no bandits are left, the phase becomes `building` or, after the last wave, `won`.

This order settles the edge cases of the spec: a theft counts before a shot that lands in the same
step, and a bandit leaves the list when it is defeated, so its bounty is paid once.

## Rules for values

- The vault never falls below zero.
- Cash never falls below zero, because commands that cannot be paid for are rejected.
- The refund is `price x refundShare`, rounded down to whole dollars.
- A slowdown sets the factor and its end anew. It never multiplies with an existing one.
- Dynamite damages every bandit whose distance from the aim point is at most the blast radius.
