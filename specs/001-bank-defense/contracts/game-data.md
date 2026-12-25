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
        "effect": { "kind": "damage", "amount": 22, "targets": 3, "cone": 70 },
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
| `{ "kind": "damage", "amount": 10 }` | `targets`: bandits hit at once, each with the full amount. `cone`: in degrees, the others are only hit within this angle around the first. `bountyFactor`: multiplies the bounty of defeated bandits. |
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

Who attacks. `from` and `to` are the first and the last row of the overworld in which the gang can wait.
Each wave is a list of groups, which may overlap. `delay` counts from the start of the wave to the
first bandit of the group. A battle uses the first waves of its gang.

```json
[
  {
    "id": "drifters",
    "name": "Dusty Drifters",
    "look": { "sprite": "bandit", "color": "#3f3a44" },
    "from": 1,
    "to": 2,
    "waves": [[{ "bandit": "bandit", "count": 11, "interval": 1.73, "delay": 0 }]],
    "wanted": [{ "bandit": "dusty-dan", "count": 1, "interval": 1, "delay": 4 }]
  }
]
```

`look` is the picture in the overworld, with the same sprites as in `bandits.json`. A wanted gang shows its boss
instead.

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

`scenery` is `prairie`, `railway`, `mine`, `canyon`, `goldmine`, `fort`, `camp` or `graves`.

## `run.json`

```json
{
  "vault": 1000,
  "refundShare": 0.7,
  "interest": { "share": 0.1, "limit": 50 },
  "stops": [{ "cash": 175, "strength": 1.25, "health": 1, "bossHealth": 1, "bountyLoss": 0.03 }],
  "levels": [{ "power": 1.4, "range": 1.08 }, { "power": 1.9, "range": 1.16 }],
  "waveGrowth": 1.1,
  "finale": { "skirmish": [0.05, 0.4], "wanted": -0.3 },
  "minibosses": [{ "wave": 5, "bandit": "quickdraw-quinn" }],
  "skirmishStrength": 1.1,
  "wantedStrength": 1.33,
  "waves": { "skirmish": [8, 8], "wanted": [15, 15], "hideout": 15 },
  "gold": { "camp": 450, "doctor": 300 },
  "nuggets": { "skirmish": 40, "wanted": 90, "clean": 20, "instead": 40 },
  "prices": { "first": 90, "second": 140, "bonus": 70, "buff": 150, "doctor": 60 },
  "frequency": { "skirmish": 40, "wanted": 22, "town": 12, "camp": 10, "mystery": 16 },
  "ambush": 0.25,
  "stars": { "gold": 800, "wanted": 3 },
  "bonuses": [
    { "id": "purse", "name": "Fat purse", "description": "More cash.", "cash": 100 },
    { "id": "banker", "name": "Friendly banker", "description": "More interest.", "interest": 0.05 }
  ],
  "buffs": [{ "id": "calibre", "name": "Heavy calibre", "power": 1.3 }]
}
```

| Field | Meaning |
|-------|---------|
| `interest` | After every wave but the last, the player receives this share of the unspent cash, up to the limit. |
| `stops` | Exactly 15, one for each row of the overworld: the starting cash, the strength, `health`, which multiplies the health of all outlaws there, and `bossHealth`, which in addition multiplies that of a wanted boss and of minibosses. `bountyLoss` is the share of every bounty that is lost with each wave, at least 0 and less than 1. Bounties stay whole dollars and at least 1. The example shows only one. |
| `levels` | Exactly 2: what level 2 and level 3 of every tower are multiplied with, compared with level 1. `power` is for the damage, also of fire, or for the duration of slowing. Damage is rounded to whole numbers, range to one decimal. |
| `waveGrowth` | How much more health all outlaws, also bosses, have in the last wave than in the first. With 1, it is twice as much. In between it grows evenly. |
| `finale` | What is added to `waveGrowth` in the last wave, and much less in the waves before: for skirmishes at the first and at the last stop before the hideout, and for wanted gangs, where it can be negative |
| `minibosses` | Who rides in alone with which wave of every wanted gang, counted from 1. Must be a boss. Not in the last wave, which belongs to the gang's own boss. May be empty. |
| `skirmishStrength` | Multiplies the health of all outlaws in skirmishes and in ambushes at mystery stops |
| `wantedStrength` | Multiplies the health of all outlaws in wanted gangs, also of the boss |
| `buffs` | One goes to a random tower type when a wanted gang is beaten. Exactly one factor each: `power` for damage or how long it slows, `range`, or `cooldown`, where less is faster. |
| `waves` | The smallest and the largest number of waves |
| `gold` | What fills the vault: a camp, and the doctor in a town |
| `nuggets` | What the player earns: for a won skirmish or ambush, for a wanted gang, in addition if nothing was stolen (`clean`), and instead of an unlock that is already owned |
| `prices` | What a town asks in nuggets: for an upgrade of the second row, of the third row, a bonus, a buff and the doctor |
| `frequency` | How often each kind of stop is drawn compared with the others, before the rules of the overworld are applied |
| `stars` | What a won run needs for more than one star: `gold` left in the vault, and beaten `wanted` gangs |
| `ambush` | The share of mystery stops that hide a battle |
| `bonuses` | `cash` is added at the start of every battle, `interest` to the share and `limit` to the limit of the interest |

## `events.json`

What can happen at a mystery stop. The player takes one of the choices.

```json
[
  {
    "id": "cards",
    "name": "A game of cards",
    "text": "Two strangers shuffle their cards.",
    "choices": [
      { "name": "Play", "nuggets": -30, "bet": { "chance": 0.55, "nuggets": 80 } },
      { "name": "Pay for a lesson", "nuggets": -50, "gains": "unlock" },
      { "name": "Ride on" }
    ]
  }
]
```

| Field | Meaning |
|-------|---------|
| `nuggets` | For the player, or from them if it is negative. Optional. |
| `gold` | For the vault, or from it if it is negative. Optional. |
| `gains` | Optional: `unlock` for the next upgrade of this stop, or `bonus` for its bonus |
| `bet` | Optional: pays `nuggets` with this `chance`. What was paid for it is gone either way. |

## Validation

Validation runs in the tests, during the build and when the game starts. It reports **all** errors at
once, each in this form:

```text
data/towers.json, entry 2 ("sharpshooter"): "range" must be greater than 0, but is -3
```

| Rule | Applies to |
|------|------------|
| Required fields exist and have the right type. Unknown fields are errors, to catch typing mistakes. | all files |
| Ids are unique within their list, for towers within the whole tree | towers, bandits, maps, gangs, bonuses, events, spots of a map |
| Greater than 0 and at most 360 | cone |
| Greater than 0 | range, cooldown, health, bossHealth, speed, radius, amount, duration, interval, armour, width, height |
| Whole number greater than 0 | price, count, theft, cash, vault, bountyFactor, targets, interest limit, prices, pay in nuggets (`clean` may be 0) |
| Whole number of at least 0 | bounty |
| At least 0 | flightTime, delay |
| Between 0 and 1, both excluded | factor, refundShare, interest share, ambush, chance of a bet |
| Interest share with all bonuses less than 1 - refundShare | run |
| The bandit type exists | gangs, passengers |
| At least one entry, if the list exists | upgrades |
| At least one group per wave, and as many waves as the longest battle of the gang | gangs |
| Exactly one boss, and he comes alone | `wanted` of a gang |
| At least one gang for every stop | gangs |
| Exactly 15 stops | run |
| At least two choices, and one of them without a cost | events |
| Exactly two prices in `training`, and exactly 2 `levels` | towers, run |
| At least two trail points, no two equal points in a row | maps |
| Spots lie inside the map and at least 1.5 units apart | maps |
| The sprite name is known | look |

A file that is not valid JSON makes the build fail and is reported with its name and line, so it never
reaches a player.

## Rules for the shipped content

These are properties of this game version, not of the format. Tests check them:

- There are two base towers, seven bandit types, seven wanted bosses, two minibosses and at least seven maps.
- The tree is the one in User Story 2 of `003-overworld`.
- The gunslinger is cheaper and shoots faster than the dynamite thrower.
- The marksman and what he becomes have the longest ranges. The buffalo hunter has the hardest hit.
- Shotgun Pete and what he becomes hit several bandits, at a shorter range than the gunslinger.
- Every wave is harder than the one before, not counting minibosses. A wanted boss has at least five times the health of a brute,
  and steals more than any ordinary outlaw and less than the gang leader (`006-longer-battles`).
- Battles become harder with every stop, and only the gang at the hideout has the gang leader.
- The rider is faster and weaker than the bandit, and the brute slower and tougher (FR-007).
