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
    "look": { "sprite": "gunslinger", "color": "#b5522b" },
    "upgrade": {
      "description": "Harder hits.",
      "price": 60,
      "range": 2.5,
      "cooldown": 0.7,
      "flightTime": 0.1,
      "effect": { "kind": "damage", "amount": 19 }
    },
    "specialisations": []
  }
]
```

`upgrade` holds the complete values of level 2. `specialisations` holds exactly two entries for level
3, with the fields of `upgrade` and also `id` and `name`. The example leaves them out.

Optional: `"healersFirst": true` makes a tower aim at healing bandits before all others.

Other effects: `{ "kind": "blast", "amount": 20, "radius": 1.2 }` and
`{ "kind": "slow", "factor": 0.5, "duration": 2 }`. Optional fields: `bountyFactor` on `damage`
multiplies the bounty of defeated bandits, `targets` on `slow` is the number of bandits caught at once.

## `bandits.json`

```json
[
  {
    "id": "bandit",
    "name": "Bandit",
    "description": "An ordinary outlaw.",
    "health": 40,
    "speed": 1.2,
    "bounty": 8,
    "theft": 50,
    "look": { "sprite": "bandit", "color": "#3b3b3b" }
  }
]
```

Optional traits:

| Field | Meaning |
|-------|---------|
| `"armour": 25` | Taken off every hit. At least 1 damage remains. |
| `"healing": { "amount": 40, "interval": 2, "radius": 1.7 }` | Heals others within the radius |
| `"passengers": { "bandit": "bandit", "count": 5 }` | Appear where it is defeated. They must not have passengers themselves. |
| `"boss": true` | Is announced when he appears, and always shows his health |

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
{ "cash": 550, "vault": 1000, "refundShare": 0.7, "interest": { "share": 0.1, "limit": 50 } }
```

`interest`: after every wave but the last, the player receives this share of the unspent cash, up to the
limit.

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
| Greater than 0 | range, cooldown, health, speed, radius, amount, duration, interval, armour, width, height |
| Whole number greater than 0 | price, count, theft, cash, vault, bountyFactor, targets, interest limit |
| Whole number of at least 0 | bounty |
| At least 0 | flightTime, delay |
| Between 0 and 1, both excluded | factor, refundShare, interest share |
| Interest share less than 1 - refundShare | round |
| The bandit type exists | waves, passengers |
| Exactly two specialisations | towers |
| At least one wave, and at least one group per wave | waves |
| At least two trail points, no two equal points in a row | map |
| Spots lie inside the map and at least 1.5 units apart | map |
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
