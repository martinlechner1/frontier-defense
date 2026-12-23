# Feature Specification: Upgrades and New Outlaws

**Feature Branch**: none created yet (spec directory: `002-upgrades-and-outlaws`)

**Created**: 2026-12-23

**Status**: Approved by the owner on 2026-12-23

**Input**: User description: "It's not yet fun, we need to build this out a bit further with upgrades
and different enemy types." Chosen in questions: the problem is too few decisions. Towers have three
levels, with a choice between two specialisations at level 3. New enemies are a gang leader (boss) in
waves 5 and 10, an armoured outlaw, a snake oil doctor and a stagecoach. Added: "I think we want to have
slow unlock of new enemies / upgrades / towers. Every level add something new."

**Builds on**: `001-bank-defense` with its four towers, the rider and the brute (US2) and selling (US4)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Upgrade and specialise towers (Priority: P1)

The player selects one of their towers and spends cash to raise it to level 2. At level 3 they choose
one of two specialisations, which changes how the tower is best used. With every bounty they decide
anew: another tower, or a better one?

**Why this priority**: This is the decision the game lacks most, and it gives cash a use for the whole
round.

**Independent Test**: Raise each tower through both specialisations and compare the effect with its
description.

| Tower | Specialisation A | Specialisation B |
|-------|------------------|------------------|
| Gunslinger | **Fan shooter**: shoots very fast at short range | **Marksman**: hits harder and much further |
| Dynamite thrower | **Powder keg**: a much larger blast | **Nitro**: far more damage in a small blast |
| Sharpshooter | **Buffalo hunter**: enormous damage, very slow | **Bounty hunter**: bandits it defeats pay double |
| Lasso cowboy | **Rodeo star**: catches three bandits at once | **Iron grip**: slows much more and for longer |

**Acceptance Scenarios**:

1. **Given** a level 1 tower and enough cash, **When** the player selects it and confirms the upgrade,
   **Then** it becomes level 2, the price is deducted, and its new values apply from its next shot.
2. **Given** a level 2 tower, **When** the player selects it, **Then** they see both specialisations
   with name, description, price and resulting range before they buy one.
3. **Given** a level 3 tower, **When** the player selects it, **Then** they see its specialisation and
   no further upgrade.
4. **Given** too little cash, **When** the player selects a tower, **Then** the upgrade is shown with
   its price and cannot be bought.
5. **Given** a tower on the map, **When** the player looks at it, **Then** its level and
   specialisation are recognisable without selecting it.
6. **Given** an upgraded tower, **When** the player sells it, **Then** the refund is the usual share of
   everything paid for it, including upgrades.

---

### User Story 2 - Discover something new in every wave (Priority: P1)

The round starts small, with gunslingers against ordinary bandits. Each wave then brings something
new: a new outlaw, a new tower or a new kind of upgrade. The player learns one thing at a time and
always has a reason to play the next wave.

**Why this priority**: The owner asked for it, and it keeps the many new parts from overwhelming new
players.

**Independent Test**: Play a round and compare each wave with the table.

| Wave | New outlaw | New for the player |
|------|------------|--------------------|
| 1 | Bandit | Gunslinger |
| 2 | Rider | Lasso cowboy |
| 3 | | Dynamite thrower |
| 4 | Brute | Upgrades to level 2 |
| 5 | Gang leader | Sharpshooter |
| 6 | Armoured outlaw | |
| 7 | | Specialisations (level 3) |
| 8 | Snake oil doctor | |
| 9 | Stagecoach | |
| 10 | The gang leader returns with doctors and armoured outlaws at his side | |

**Acceptance Scenarios**:

1. **Given** a wave has just ended, **When** the next wave unlocks something, **Then** it is announced
   and can be used at once, before that wave starts.
2. **Given** a tower that is still locked, **When** the player opens the build choices, **Then** it is
   shown as locked, with the wave that unlocks it, and cannot be built.
3. **Given** upgrades that are still locked, **When** the player selects a tower, **Then** they see
   from which wave on it can be upgraded.
4. **Given** a new round, **When** it begins, **Then** everything is locked again as in wave 1.

---

### User Story 3 - Face outlaws that need different answers (Priority: P1)

Armoured outlaws shrug off weak shots, snake oil doctors heal the gang, and stagecoaches release more
bandits when destroyed. A defence that beat the last wave may fail in the next.

**Why this priority**: Without different threats there is no reason to combine towers and
specialisations.

**Independent Test**: Send each type on its own and with others past suitable and unsuitable towers.

**Acceptance Scenarios**:

1. **Given** an armoured outlaw, **When** it is hit, **Then** its armour takes a fixed amount off the
   damage of every hit, but at least 1 damage always remains.
2. **Given** a snake oil doctor near wounded bandits, **When** his healing is due, **Then** each of
   them regains health, but never more than it started with, and he does not heal himself.
3. **Given** a doctor within range of a sharpshooter, **When** it picks a target, **Then** it aims at
   the doctor first. All other towers still aim at the bandit furthest along the trail.
4. **Given** a stagecoach, **When** it is destroyed, **Then** its passengers continue from that place
   as ordinary bandits, each with its own bounty.
5. **Given** a stagecoach that reaches the bank, **When** it arrives, **Then** it steals at least as
   much as all its passengers would have.

---

### User Story 4 - Stop the gang leader (Priority: P2)

In waves 5 and 10 the gang leader rides in: a boss with a great deal of health who takes a large part
of the vault if he gets through.

**Why this priority**: Two highlights give the round a goal to prepare for, but the other stories work
without them.

**Independent Test**: Start wave 5 with a weak and with a strong defence.

**Acceptance Scenarios**:

1. **Given** wave 5 or 10, **When** the gang leader appears, **Then** he is announced, and he is
   clearly larger than all others.
2. **Given** a full vault, **When** the gang leader reaches the bank in wave 5, **Then** he steals a
   large part of it, but the round is not lost by this alone.
3. **Given** the gang leader, **When** he is defeated, **Then** he pays a large bounty.

---

### User Story 5 - See what is coming (Priority: P2)

Before starting a wave, the player sees which outlaws it brings and can prepare for them.

**Why this priority**: Decisions are only interesting if they can be made on purpose.

**Independent Test**: Compare the preview of each wave with what then appears.

**Acceptance Scenarios**:

1. **Given** the time between two waves, **When** the player looks at the preview, **Then** it shows
   each type of outlaw in the next wave and how many there are.
2. **Given** the preview, **When** the player selects a type, **Then** they see its name and a short
   description of its special trait.

### Edge Cases

- **A tower is upgraded while its shot is in the air**: the shot keeps its old effect.
- **A tower is upgraded while it reloads**: the current reload time ends as before.
- **Several doctors are near the same bandit**: each of them heals.
- **A doctor heals in the same moment as a bandit loses its last health**: the bandit is defeated.
- **A blast destroys a stagecoach**: the passengers are not hurt by the same blast.
- **The last bandit of a wave is a stagecoach**: the wave ends only when its passengers are gone.
- **A slowed stagecoach is destroyed**: its passengers walk at normal speed.
- **A bounty hunter destroys a stagecoach**: only the bounty of the coach is doubled.
- **The player starts a wave without reading an announcement**: it does not block the game.
- **A selected tower is upgraded or sold during a wave**: this works as it does between waves.

## Requirements *(mandatory)*

### Functional Requirements

**Upgrades**

- **FR-001**: Every tower MUST have three levels. Level 3 MUST be one of two specialisations.
- **FR-002**: A specialisation MUST be final. Only selling the tower undoes it.
- **FR-003**: Upgrading MUST be possible between and during waves, and take two steps like building.
- **FR-004**: Before buying, the player MUST see the price, the effect and the new range.
- **FR-005**: Each specialisation MUST act as described in the table of US1.
- **FR-006**: The refund MUST be the share defined in `001-bank-defense` of all cash paid for a tower.

**Unlocks**

- **FR-007**: Every wave MUST bring something new, as listed in the table of US2.
- **FR-008**: What a wave unlocks MUST be available as soon as the wave before it has ended.
- **FR-009**: New outlaws and unlocks MUST be announced with a name and a short description.
- **FR-010**: Locked towers and upgrades MUST be visible with the wave that unlocks them, and MUST NOT
  be available earlier.
- **FR-011**: Unlocks MUST apply to the current round only.

**Outlaws**

- **FR-012**: The armoured outlaw MUST take a fixed amount less damage from every hit, but at least 1.
- **FR-013**: The doctor MUST heal all other bandits near him at fixed intervals, up to their full
  health.
- **FR-014**: The sharpshooter, at every level, MUST aim at doctors in range first.
- **FR-015**: The stagecoach MUST release its passengers where it is destroyed.
- **FR-016**: The gang leader MUST appear in waves 5 and 10 and MUST be announced.
- **FR-017**: Lassos MUST work on all outlaws.
- **FR-018**: An outlaw type MUST NOT appear before the wave that introduces it.

**Display and content**

- **FR-019**: Before each wave, the player MUST be able to see the types and numbers it brings, with a
  short description of each type.
- **FR-020**: Level and specialisation of a tower and all outlaw types MUST be recognisable by shape,
  not only by colour.
- **FR-021**: All values of levels, specialisations and outlaws, and the wave of each unlock, MUST be changeable without changing
  code.
- **FR-022**: All requirements of `001-bank-defense` for touch, screen sizes and performance MUST hold
  for the new parts as well.

### Key Entities

- **Tower level**: price and complete values of a tower at this level. Level 3 exists twice, each with
  its own name and description.
- **Tower**: additionally its level, its specialisation and the cash paid for it.
- **Outlaw trait**: an optional special property of a bandit type: armour, healing or passengers.
- **Wave preview**: the types and numbers of the next wave.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least three clearly different combinations of towers and specialisations win the
  round.
- **SC-002**: Each of the eight specialisations is part of at least one winning combination.
- **SC-003**: A round without any upgrade is lost.
- **SC-004**: When wave 10 starts in a won round, no more than 20 percent of all cash received is
  unspent, provided the player buys whenever they can.
- **SC-005**: A won round still takes 10 to 15 minutes at normal speed.
- **SC-006**: The game still holds 60 frames per second in its largest wave on the owner's PC and
  iPhone.
- **SC-007**: After playing, the owner says that they had to make real decisions and want to play
  another round.

## Assumptions

**Chosen as defaults, open to change by the owner**

- The names and effects of the eight specialisations are proposals.
- "Every level" is understood as "every wave", as the game has one map with 10 waves.
- The order of the unlocks is a proposal: each new threat comes with or shortly before its answer.
- Unlocks start over with each round, because the game saves nothing yet.
- The wave preview (US5) was not requested. It is included because armour and doctors would otherwise
  feel unfair.
- Sharpshooters aim at doctors by themselves. Choosing targets by hand remains out of scope.
- The number of waves and the map stay as they are.
- Prices and values are set by balancing against SC-001 to SC-005.

**Out of scope**

- More than three levels, resetting a specialisation, upgrades that last beyond a round
- Outlaws that attack or disable towers
- More maps, sounds and music
