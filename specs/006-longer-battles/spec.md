# Feature Specification: Longer Battles and Wanted Bosses

**Feature Branch**: none created yet (spec directory: `006-longer-battles`)

**Created**: 2026-12-24

**Status**: Approved by the owner on 2026-12-24

**Input**: User description: "Each map should have more stages. 4 is too few and they should get
successively harder. The wanted levels should have some kind of specific mini boss with a lot of health."

**Builds on**: `003-overworld`. Replaces the number of waves in its FR-016 and the run length in its
SC-001.

## Waves of a battle

| Stop | Waves until now | Waves |
|------|-----------------|-------|
| Skirmish | 3 to 4 | 6 |
| Wanted gang | 4 to 5 | 8, the last one with its boss |
| Hideout | 5 | 10, the gang leader in waves 5 and 10 |

Until now, some waves were easier than the one before, by up to 23 percent, and by 44 percent at the
hideout.

## Wanted bosses

Every gang has its own boss, who appears only when the gang is wanted.

| Gang | Boss | Special |
|------|------|---------|
| Dusty Drifters | Dusty Dan | Nothing but a lot of health |
| Coyotes | Coyote Kate | Fast, on horseback |
| Mule Gang | Big Mule | The most health, and very slow |
| Night Riders | Midnight Jack | On horseback, brings riders along |
| Iron Brothers | Iron Ike | Light armour |
| Stage Robbers | Stagecoach Sal | Her coach releases bandits when it is destroyed |
| Medicine Show | Doc Rattlesnake | Heals everyone around him |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Battles that build up (Priority: P1)

The player has time to build up a defence, and every wave puts it to a harder test than the last.

**Why this priority**: Battles end before a defence is finished, and some waves are a step back.

**Independent Test**: Play a battle and compare each wave with the one before.

**Acceptance Scenarios**:

1. **Given** any battle, **When** a wave starts, **Then** it is harder than every wave before it.
2. **Given** a stop on the overworld, **When** the player selects it, **Then** they see its number of
   waves.

### User Story 2 - A boss for every wanted gang (Priority: P1)

A wanted gang ends with a fight against its boss, whose name and face are on the poster.

**Why this priority**: Wanted gangs differ from skirmishes only by a few more outlaws until now.

**Independent Test**: Play one wanted gang and compare it with a skirmish against the same gang.

**Acceptance Scenarios**:

1. **Given** a wanted gang, **When** the player selects its stop, **Then** the poster shows its boss, and
   the details name the boss.
2. **Given** the last wave of a wanted gang, **When** its boss appears, **Then** the game announces the
   boss by name and always shows the boss's remaining health.
3. **Given** a skirmish against the same gang, **When** it is played, **Then** no boss appears.

### Edge Cases

- **A saved run from before this change**: it does not fit any more. A new run begins, with a message.
- **The boss is the last outlaw of a battle and gets through**: the battle is over, and it is won if
  gold is left.

## Requirements *(mandatory)*

- **FR-001**: Battles MUST have the number of waves in the table above.
- **FR-002**: Within a battle, every wave MUST be harder than the one before, measured by the total health
  of its outlaws, including passengers and bosses.
- **FR-003**: Every wanted gang MUST have its own boss, who appears once, in the last wave.
- **FR-004**: A boss MUST have at least five times the health of a brute at the same stop. The boss's
  health MUST grow with the stop.
- **FR-005**: Bosses MUST be recognisable by size and shape and differ from each other in at least one
  property.
- **FR-006**: No boss may leave a path without an answer. A gunslinger MUST do at least 40 percent of the
  damage of its shot to every wanted boss, and more than half from level 2 on. *(Was half at every level
  until the owner said on 2026-12-24: "Armor in general can be a bit stronger".)*
- **FR-007**: A wanted boss MUST steal more than any ordinary outlaw and less than the gang leader.
- **FR-008**: All values MUST be changeable without changing code.

## Success Criteria *(mandatory)*

- **SC-001**: The difficulty of a whole run stays as it is: 35 to 55 percent of simulated runs win, and
  no single line of upgrades wins at the hideout.
- **SC-002**: A won run takes 40 to 50 minutes at 1x speed and less than 30 minutes at 2x. *Since the
  owner doubled the speed on 2026-12-24, 1x is what 2x was: less than 30 minutes.*
- **SC-003**: The largest wave holds 60 frames per second on the owner's PC and iPhone.
- **SC-004**: After a run, the owner says that battles build up and that wanted gangs feel special.

## Assumptions

- "Stages" means the waves of a battle.
- The starting cash and bounties are balanced again, as longer battles bring more cash.
