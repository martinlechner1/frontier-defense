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
    "training": [30, 45],
    "range": 2.5,
    "cooldown": 0.8,
    "flightTime": 0.1,
    "effect": { "kind": "damage", "amount": 10 },
    "look": { "sprite": "gunslinger", "color": "#b5522b" },
    "upgrades": [
      {
        "id": "shotgun-pete",
        "name": "Shotgun Pete",
        "description": "Every shot hits three bandits. Short range.",
        "price": 110,
        "training": [95, 145],
        "range": 2.1,
        "cooldown": 1.1,
        "flightTime": 0.1,
        "effect": { "kind": "damage", "amount": 22, "targets": 3 },
        "look": { "sprite": "shotgun", "color": "#7a3b2e" }
      }
    ]
  }
]
```

The outer list holds the towers that can be built on an empty spot. `upgrades` lists what a tower can
become, in the same format and to any depth. The player chooses one of them and pays its `price` on
top. A tower without `upgrades` is final.

`training` holds what level 2 and level 3 of this type cost. All values are those of level 1. `levels` in
`run.json` says how much stronger the other two are.

| Effect | Optional fields |
|--------|-----------------|
| `{ "kind": "damage", "amount": 10 }` | `targets`: bandits hit at once, each with the full amount. `bountyFactor`: multiplies the bounty of defeated bandits. |
| `{ "kind": "blast", "amount": 20, "radius": 1.2 }` | `ignoresArmour`: true. `fire`: `{ "amount": 10, "interval": 0.5, "duration": 3 }` lets the ground within the radius burn. |
| `{ "kind": "slow", "factor": 0.5, "duration": 2 }` | `targets`: bandits caught at once |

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

## `gangs.json`

Who attacks. `from` and `to` are the first and the last stop of a path at which the gang can wait.
Each wave is a list of groups, which may overlap. `delay` counts from the start of the wave to the
first bandit of the group. A battle uses the first waves of its gang.

```json
[
  {
    "id": "drifters",
    "name": "Dusty Drifters",
    "from": 1,
    "to": 2,
    "waves": [[{ "bandit": "bandit", "count": 11, "interval": 1.73, "delay": 0 }]],
    "wanted": [{ "bandit": "dusty-dan", "count": 1, "interval": 1, "delay": 4 }]
  }
]
```

`wanted` is optional: a gang without it is never wanted before the hideout. Its groups join the last wave
of a wanted battle: exactly one boss, and others as his escort.

The strength of a stop multiplies `count`, except for bosses. With four times as many bandits, they
come twice as close together and for twice as long.

## `maps.json`

```json
[
  {
    "id": "prairie",
    "name": "Prairie Crossing",
    "look": { "ground": "#dca866", "trail": "#c99257", "scenery": "prairie" },
    "width": 16,
    "height": 9,
    "trail": [[0, 2], [6, 2], [6, 6], [15, 6]],
    "spots": [{ "id": "north-1", "x": 4, "y": 3.2 }]
  }
]
```

`scenery` is `prairie`, `railway`, `mine` or `canyon`.

## `run.json`

```json
{
  "vault": 1000,
  "refundShare": 0.7,
  "interest": { "share": 0.1, "limit": 50 },
  "stops": [{ "cash": 400, "strength": 1.4, "bossHealth": 1 }],
  "levels": [{ "power": 1.4, "range": 1.08 }, { "power": 1.9, "range": 1.16 }],
  "wantedStrength": 1.15,
  "waves": { "skirmish": [6, 6], "wanted": [8, 8], "hideout": 10 },
  "gold": { "wanted": 350, "town": 450, "instead": 100 },
  "bonuses": [
    { "id": "purse", "name": "Fat purse", "description": "More cash.", "cash": 100 },
    { "id": "banker", "name": "Friendly banker", "description": "More interest.", "interest": 0.05 }
  ]
}
```

| Field | Meaning |
|-------|---------|
| `interest` | After every wave but the last, the player receives this share of the unspent cash, up to the limit. |
| `stops` | Exactly 6: the starting cash, the strength and `bossHealth`, which multiplies the health of a wanted boss, at each stop of a path. The example shows only one. |
| `levels` | Exactly 2: what level 2 and level 3 of every tower are multiplied with, compared with level 1. `power` is for the damage, also of fire, or for the duration of slowing. Damage is rounded to whole numbers, range to one decimal. |
| `wantedStrength` | Multiplies the strength for wanted gangs |
| `waves` | The smallest and the largest number of waves |
| `gold` | For the vault: for a wanted gang, offered in towns, and instead of an unlock that is already owned |
| `bonuses` | `cash` is added at the start of every battle, `interest` to the share |

## Validation

Validation runs in the tests, during the build and when the game starts. It reports **all** errors at
once, each in this form:

```text
data/towers.json, entry 2 ("sharpshooter"): "range" must be greater than 0, but is -3
```

| Rule | Applies to |
|------|------------|
| Required fields exist and have the right type. Unknown fields are errors, to catch typing mistakes. | all files |
| Ids are unique within their list, for towers within the whole tree | towers, bandits, maps, gangs, bonuses, spots of a map |
| Greater than 0 | range, cooldown, health, bossHealth, speed, radius, amount, duration, interval, armour, width, height |
| Whole number greater than 0 | price, count, theft, cash, vault, bountyFactor, targets, interest limit |
| Whole number of at least 0 | bounty |
| At least 0 | flightTime, delay |
| Between 0 and 1, both excluded | factor, refundShare, interest share |
| Interest share with all bonuses less than 1 - refundShare | run |
| The bandit type exists | gangs, passengers |
| At least one entry, if the list exists | upgrades |
| At least one group per wave, and as many waves as the longest battle of the gang | gangs |
| Exactly one boss, and he comes alone | `wanted` of a gang |
| At least one gang for every stop | gangs |
| Exactly 6 stops | run |
| Exactly two prices in `training`, and exactly 2 `levels` | towers, run |
| At least two trail points, no two equal points in a row | maps |
| Spots lie inside the map and at least 1.5 units apart | maps |
| The sprite name is known | look |

A file that is not valid JSON makes the build fail and is reported with its name and line, so it never
reaches a player.

## Rules for the shipped content

These are properties of this game version, not of the format. Tests check them:

- There are two base towers, seven bandit types, seven wanted bosses and at least four maps.
- The tree is the one in User Story 2 of `003-overworld`.
- The gunslinger is cheaper and shoots faster than the dynamite thrower.
- The marksman and what he becomes have the longest ranges. The buffalo hunter has the hardest hit.
- Shotgun Pete and what he becomes hit several bandits, at a shorter range than the gunslinger.
- Every wave is harder than the one before. A wanted boss has at least five times the health of a brute,
  and steals more than any ordinary outlaw and less than the gang leader (`006-longer-battles`).
- Battles become harder with every stop, and only the gang at the hideout has the gang leader.
- The rider is faster and weaker than the bandit, and the brute slower and tougher (FR-007).
