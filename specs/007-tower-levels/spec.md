# Feature Specification: Tower Levels and Visible Stats

**Feature Directory**: `specs/007-tower-levels`

**Created**: 2026-12-24

**Status**: Approved by the owner on 2026-12-24, with these decisions: training is always available for
cash, a new type starts at level 1 again, levels are shown as stars, and cash still does not carry over.

**Input**: "I also want to introduce upgrades for the towers so they can get level 2 / 3 with higher
damage & range. For that we also need to show the stats on the towers."

Until now a tower becomes stronger only by turning into another type, and that has to be unlocked first.
With this feature every tower can also be trained, and the player sees in numbers what that brings.

## Words

- **Level**: 1 to 3, how well trained a tower is. Every type of tower has levels.
- **Type**: what a tower is, for example gunslinger or marksman. The tree of types stays as it is in
  `003-overworld`, where its three rows were called levels too. They are now called rows.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Train a tower (Priority: P1)

The player selects a tower and pays to raise it to level 2 and later to level 3. It does more damage and
reaches further.

**Why this priority**: There is always something useful to buy, also on paths with few unlocks.

**Independent Test**: Train a gunslinger twice in the first battle and compare its hits.

**Acceptance Scenarios**:

1. **Given** a tower of level 1 or 2 and enough cash, **When** the player trains it, **Then** it has the
   next level at once, with more damage and range, on the same spot.
2. **Given** a tower of level 3, **When** it is selected, **Then** no training is offered.
3. **Given** a lasso tower, **When** it is trained, **Then** it slows for longer and reaches further, as it
   does no damage.
4. **Given** a trained tower, **When** it becomes another type, **Then** it starts at level 1 of the new type.
5. **Given** a trained tower, **When** it is sold, **Then** the usual share of all cash paid for it comes
   back, including the training.

---

### User Story 2 - See the stats (Priority: P1)

Before spending cash, the player sees what a tower does now and what it will do afterwards.

**Why this priority**: Without numbers nobody can tell whether training or a new type is worth more.

**Independent Test**: Select a tower, choose the training and compare the numbers with the hits.

**Acceptance Scenarios**:

1. **Given** a selected tower, **When** nothing is chosen, **Then** the panel shows its level, damage,
   shots per second and range, and what is special about it, for example the number of targets.
2. **Given** a chosen training or new type, **When** the panel shows it, **Then** every number that
   changes is shown as before and after, for example "Damage 10 → 14".
3. **Given** an empty spot, **When** a tower is chosen to build, **Then** its stats are shown as well.
4. **Given** the map, **When** a tower has level 2 or 3, **Then** the tower shows as many sheriff's
   stars.

### Edge Cases

- **A trained tower becomes another type**: the panel shows before the purchase that the level is lost.
- **Small phones**: up to three new types, training and selling fit into the panel without covering the
  selected tower.
- **Not enough cash**: the stats are still shown, together with the missing amount.
- **Training during a wave**: possible, like building. Shots in the air keep their old damage.

## Requirements *(mandatory)*

- **FR-001**: Every tower type MUST have three levels. A new tower and a tower that has become another
  type start at level 1.
- **FR-002**: Each level MUST raise damage and range, or for towers that slow, duration and range.
- **FR-003**: Training MUST be possible from the first battle on, between and during waves, and take two
  steps like building.
- **FR-004**: The panel MUST show level, damage, shots per second, range and special abilities, and the
  change before the player confirms. Shots per second are those at 1x speed.
- **FR-005**: The level MUST be visible on the map and in the panel as one to three sheriff's stars.
- **FR-006**: Neither training nor changing the type may always be the better choice for the cash.
- **FR-007**: Prices and gains of the levels MUST be changeable without changing code.
- **FR-008**: After training or changing the type, the panel MUST stay open, so that several upgrades can follow
  each other. Each still takes two steps, so that a double tap never buys the next one.
- **FR-009**: Every button MUST show the price of the selected tower, and the sell button what the player gets back.

## Success Criteria *(mandatory)*

- **SC-001**: The difficulty stays as it is: 35 to 55 percent of simulated runs win, and no single line
  of upgrades wins at the hideout.
- **SC-002**: In simulated won runs, both trained towers and towers of the third row are used.
- **SC-003**: The owner can say after one look at the panel what an upgrade changes.

## Assumptions

- Training makes every defence stronger, so later waves become tougher to keep the difficulty.
