# Contract: Game Data Files

The files in `data/` contain all content and balancing values (FR-026). The values below only
illustrate the format. They are not balanced.

## `towers.json`

```json
[
  {
    "id": "gunslinger",
    "name": "Gunslinger",
    "description": "Cheap and steady. Hits one bandit at a time.",
    "price": 50,
    "range": 2.5,
    "cooldown": 0.8,
    "flightTime": 0.1,
    "effect": { "kind": "damage", "amount": 10 },
    "look": { "sprite": "gunslinger", "color": "#b5522b" }
  }
]
```

Other effects: `{ "kind": "blast", "amount": 20, "radius": 1.2 }` and
`{ "kind": "slow", "factor": 0.5, "duration": 2 }`.

## `bandits.json`

```json
[
  {
    "id": "bandit",
    "name": "Bandit",
    "health": 40,
    "speed": 1.2,
    "bounty": 8,
    "theft": 50,
    "look": { "sprite": "bandit", "color": "#3b3b3b" }
  }
]
```

## `waves.json`

A list of waves. Each wave is a list of groups, which may overlap. `delay` counts from the start of
the wave to the first bandit of the group.

```json
[
  [{ "bandit": "bandit", "count": 6, "interval": 1.5, "delay": 0 }]
]
```

## `map.json`

```json
{
  "width": 16,
  "height": 9,
  "trail": [[0, 2], [6, 2], [6, 6], [15, 6]],
  "spots": [{ "id": "north-1", "x": 4, "y": 3.2 }]
}
```

## `round.json`

```json
{ "cash": 150, "vault": 1000, "refundShare": 0.7 }
```

## Validation

Validation runs in the tests, during the build and when the game starts. It reports **all** errors at
once, each in this form:

```text
data/towers.json, entry 2 ("sharpshooter"): "range" must be greater than 0, but is -3
```

| Rule | Applies to |
|------|------------|
| Required fields exist and have the right type. Unknown fields are errors, to catch typing mistakes. | all files |
| Ids are unique within their list | towers, bandits, spots |
| Greater than 0 | range, cooldown, health, speed, radius, amount, duration, interval, width, height |
| Whole number greater than 0 | price, count, theft, cash, vault |
| Whole number of at least 0 | bounty |
| At least 0 | flightTime, delay |
| Between 0 and 1, both excluded | factor, refundShare |
| The bandit type exists | waves |
| At least one wave, and at least one group per wave | waves |
| At least two trail points, no two equal points in a row | map |
| Spots lie inside the map and at least 1.3 units apart | map |
| The sprite name is known | look |

A file that is not valid JSON makes the build fail and is reported with its name and line, so it never
reaches a player.

## Rules for the shipped content

These are properties of this game version, not of the format. Tests check them:

- There are exactly 10 waves, four tower types and three bandit types (FR-002, FR-007).
- The gunslinger is the cheapest tower (FR-013).
- The dynamite thrower and the sharpshooter have a longer cooldown than the gunslinger (FR-014, FR-015).
- The sharpshooter has the longest range and the highest damage per shot (FR-015).
- The rider is faster and weaker than the bandit, and the brute slower and tougher (FR-007).
