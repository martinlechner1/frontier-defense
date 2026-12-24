# Feature Specification: Overworld

**Feature Branch**: none created yet (spec directory: `003-overworld`)

**Created**: 2026-12-23

**Status**: Approved by the owner on 2026-12-24, including the tower tree (User Story 2, FR-007 to
FR-010 and FR-019 to FR-023), which was changed at the owner's request and approved the same day.

**Input**: User description: "Have an overworld between the maps in a roguelite style where there are
multiple choices with unlocks on every path." Chosen in questions: a run takes 30 to 40 minutes with 6
stops and short battles of 3 to 5 waves. Paths unlock towers, upgrades and specialisations, waves
bring new outlaws. Vault gold and unlocks carry over, cash and towers do not. Nothing remains after a
run.

**Change on 2026-12-24**: "I think we want to start with two towers types which can then upgrade into
various others which are unlocked. We need one small AOE tower and one shooting tower to start with."
"Upgrade paths should originate from base towers, i.e. gunslinger -> marksman or shotgun Pete with
multi hit."

**Second change on 2026-12-24**: "I think each map starts with too much money... that should be reduced
so every build / upgrade is a real decision." This added FR-024.

**Builds on**: `002-upgrades-and-outlaws`, `004-interest`, `005-placement`

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose a path through the frontier (Priority: P1)

The player sees a map of the frontier with their bank wagon at the start and the gang's hideout at the
end. From each stop, two or three trails lead on. Every stop shows what waits there and what it
unlocks, so the player weighs risk against reward.

**Why this priority**: The choice of the path is the idea of this feature.

**Independent Test**: Play a run from the start to the hideout and take a different path in a second
run.

| Stop | What happens | Reward |
|------|--------------|--------|
| **Skirmish** | A battle of 3 to 4 waves | One unlock |
| **Wanted gang** | A harder battle of 4 to 5 waves | A better unlock and gold for the vault |
| **Town** | No battle | A choice: refill part of the vault, or one unlock |
| **Hideout** | The last battle, against the gang leader | The run is won |

**Acceptance Scenarios**:

1. **Given** a new run, **When** it begins, **Then** the player sees the whole overworld with all
   stops, trails and rewards, and nothing of it is hidden.
2. **Given** a completed stop, **When** the player returns to the overworld, **Then** they can choose
   only among the stops connected to it, and each path has 6 stops including the hideout.
3. **Given** a selected stop, **When** the player looks at it, **Then** they see its kind, its number
   of waves, its outlaws and its reward before they confirm.
4. **Given** two runs, **When** their overworlds are compared, **Then** stops, trails and rewards
   differ.

---

### User Story 2 - Grow two towers into many (Priority: P1)

A run starts with two towers: the **gunslinger**, who shoots single bandits, and the **dynamite
thrower**, whose small blast hits groups. Only these two can be built on an empty spot. All others are
upgrades of them, and each has to be unlocked on the way through the frontier.

**Why this priority**: Two simple towers are easy to learn, and every unlock opens a new direction.

**Independent Test**: Take two different paths and compare what the two towers can become in the last
battle.

| Base tower | Level 2, unlocked on the way | Level 3, unlocked on the way |
|------------|------------------------------|------------------------------|
| **Gunslinger**: single shots | **Marksman**: hits hard and far, but slowly | **Buffalo hunter**: enormous damage, or **Bounty hunter**: more bounty |
| | **Shotgun Pete**: every shot hits several bandits, short range | **Double barrel**: hits even more, or **Fan shooter**: very fast |
| | **Lasso cowboy**: slows instead of shooting | **Rodeo star**: catches several, or **Iron grip**: slows more |
| **Dynamite thrower**: small blast | **Powder keg**: much larger blast | **Fire wagon**: the ground keeps burning for a while |
| | **Nitro**: strong, tiny blast | **Tunnel blaster**: ignores armour |

**Acceptance Scenarios**:

1. **Given** a new run, **When** the first battle begins, **Then** exactly the gunslinger and the
   dynamite thrower can be built, and neither can be upgraded yet.
2. **Given** an unlocked upgrade, **When** the player selects a tower it belongs to, **Then** they can
   upgrade it there for cash. The tower keeps its spot and becomes the new type.
3. **Given** two or three unlocked upgrades for the same tower, **When** the player upgrades, **Then**
   they choose one of them, and this choice is final for that tower.
4. **Given** an upgrade of level 3, **When** a stop offers it, **Then** the level 2 it builds on is
   already unlocked.
5. **Given** a won battle, **When** it unlocks something, **Then** this is shown with a description
   and is available in every later battle of the run.
6. **Given** an upgrade that is still locked, **When** the player selects a tower, **Then** it is not
   offered.

---

### User Story 3 - Protect the vault for the whole run (Priority: P1)

The vault travels along. Gold stolen in one battle is missing in the next, and an empty vault ends the
run.

**Why this priority**: It connects the battles and makes every mistake count.

**Independent Test**: Lose gold in one battle and check the vault at the start of the next one.

**Acceptance Scenarios**:

1. **Given** a won battle with gold stolen, **When** the next battle begins, **Then** the vault holds
   what was left, while cash and towers start afresh.
2. **Given** any battle, **When** the vault is empty, **Then** the run is over, and the player sees
   how far they came and what they had unlocked.
3. **Given** the gang leader is defeated or has left with gold still in the vault, **When** the last
   battle ends, **Then** the run is won.
4. **Given** a run that has ended, **When** the player starts again, **Then** nothing of the old run
   remains.

---

### User Story 4 - Continue a run later (Priority: P2)

The player closes the game and continues the run later from the last stop.

**Why this priority**: 30 to 40 minutes are too long to finish in one go on a phone.

**Independent Test**: Close the game in the overworld and in a battle, and open it again.

**Acceptance Scenarios**:

1. **Given** a run in the overworld, **When** the game is closed and opened again, **Then** the run
   continues with the same path, vault and unlocks.
2. **Given** a battle, **When** the game is closed and opened again, **Then** that battle starts from
   its beginning with the vault it began with.

---

### User Story 5 - Fight in different places (Priority: P2)

Battles take place on different maps, such as a canyon, a railway station and a mining town, with
different trails and building spots.

**Why this priority**: Six battles on the same map would feel the same, whatever the path.

**Independent Test**: Play a run and compare the maps.

**Acceptance Scenarios**:

1. **Given** a run, **When** the player fights two battles in a row, **Then** they take place on
   different maps.

### Edge Cases

- **All unlocks of a kind are already owned**: the stop offers gold for the vault instead.
- **The vault is full when gold is won**: it never holds more than at the start of the run.
- **The player selects a stop that is not connected**: they see what it offers but cannot go there.
- **A saved run comes from an older version of the game that no longer fits**: the player is told, and
  a new run starts.
- **The player wants to give up**: they can end the run from the overworld after confirming it.

## Requirements *(mandatory)*

### Functional Requirements

**Overworld**

- **FR-001**: Each run MUST have a new overworld with 6 stops on every path. The last stop MUST be the
  hideout.
- **FR-002**: Every stop before the last choice MUST lead to two or three next stops.
- **FR-003**: Every path MUST contain at least three battles before the hideout.
- **FR-004**: Every stop MUST show its kind, waves, outlaws and reward before it is chosen.
- **FR-005**: The same starting number MUST always create the same overworld.
- **FR-006**: Battles MUST become harder with every stop, and new outlaws MUST appear gradually.

**Unlocks**

- **FR-007**: A run MUST start with exactly two towers, one that shoots single bandits and one with a
  small blast, and without any upgrade.
- **FR-008**: Unlocks MUST be an upgrade of level 2, an upgrade of level 3 whose level 2 is unlocked, or
  a bonus such as more starting cash or higher interest.
- **FR-009**: On every path, the player MUST be able to unlock at least two upgrades of level 2 and one
  of level 3 before the hideout.
- **FR-010**: Unlocks MUST last until the end of the run and no longer.
- **FR-019**: An upgrade MUST turn a built tower into the new type on the same spot, for cash. Only the
  two base towers can be built on an empty spot.
- **FR-020**: Which tower can become which other MUST be changeable without changing code.
- **FR-022**: Every upgrade path MUST begin at one of the two base towers.
- **FR-023**: A shot of Shotgun Pete MUST hit several bandits in range at once, each with its full
  damage, but only within a cone around the first one. *(Cone added on 2026-12-24: "Shotgun Pete should only
  shoot like a shotgun in a cone.")*
- **FR-021**: No battle may depend on an upgrade that the path to it does not offer. Outlaws that need
  a certain answer, such as armour, MUST NOT appear before such an answer could be unlocked.

**Vault and run**

- **FR-011**: Vault gold MUST carry over between battles. Cash and towers MUST NOT.
- **FR-024**: The starting cash MUST be at most 40 percent of what a battle brings in starting cash
  and bounties together, and buy at most ten of the cheapest towers, so that most of it is earned and every purchase is a real decision.
- **FR-012**: An empty vault MUST end the run. Surviving the hideout MUST win it.
- **FR-013**: The run MUST be saved on the device after every stop and continue after a restart.
- **FR-014**: Only the current run MUST be saved. Nothing may carry over into later runs. *(Since 2026-12-24, the
  device also remembers that the player has seen the explanation, FR-030 of `008-branching-overworld`.)*

**Battles**

- **FR-028**: On at least one map the trail MUST cross itself, with at least three spots at the crossing. *(Added at
  the owner's request on 2026-12-24: "We can also have a map with a crossing".)*
- **FR-015**: There MUST be at least eight different battle maps, each with its own scenery. *(Four until
  2026-12-24, when the owner said: "We need more map styles. Goldmine, Fort Worth, native Americans camp come to
  mind". The camp shows tipis, horses and a fire, but no people, and the attackers are outlaws as everywhere.)*
- **FR-016**: A battle MUST have 3 to 5 waves. All other battle rules stay as they are. *Replaced by
  FR-001 of `006-longer-battles`: 6, 8 or 10 waves.*

**Display and content**

- **FR-017**: The overworld MUST be playable by touch and mouse on all supported screens, upright and
  in landscape.
- **FR-018**: Stops, rewards, battle maps and the difficulty MUST be changeable without changing code.

### Key Entities

- **Run**: the overworld, the path taken, vault gold, unlocks and state (running, won, lost).
- **Stop**: kind, position, connected next stops, battle and reward.
- **Battle**: map, waves and starting cash.
- **Unlock**: what becomes available for the rest of the run.
- **Tower tree**: the two base towers and the upgrades that each tower can become.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A won run takes 30 to 40 minutes at normal speed. *Replaced by SC-002 of
  `006-longer-battles`: 40 to 50 minutes.*
- **SC-002**: At least three clearly different sets of unlocks can win a run.
- **SC-003**: In 100 created overworlds, every path fulfils FR-001 to FR-003 and FR-009.
- **SC-004**: Neither always choosing wanted gangs nor always avoiding them wins every time.
- **SC-005**: A player who closes the game loses at most the battle they were in.
- **SC-006**: After two runs, the owner says that they chose their paths for a reason and want to play
  another run.

## Assumptions

**Chosen as defaults, open to change by the owner**

- The whole overworld is visible from the start, so that planning ahead is possible.
- The marksman and Shotgun Pete come from the owner. The other upgrades are proposals. Most of them
  exist already in `002-upgrades-and-outlaws`; Shotgun Pete, the double barrel, the fire wagon and the
  tunnel blaster are new.
- The sharpshooter becomes part of the marksman, as both shoot hard and far. The general level 2 of each
  tower disappears, as every upgrade now leads to a new type.
- The lasso cowboy grows out of the gunslinger, as he needs no explosives.
- Towns are the only stops without a battle. Random events with a story may follow later.
- Saving a running run does not contradict "nothing remains": it is deleted when the run ends.
- The run replaces the single round with 10 waves. There is no separate mode for it.

**Out of scope**

- Progress that lasts beyond a run, high scores, achievements
- Several difficulty levels
- Sharing overworlds with friends
