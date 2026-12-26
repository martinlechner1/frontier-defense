# Feature Specification: Guided Practice Battle

**Feature Directory**: `specs/011-guided-battle`

**Created**: 2026-12-26

**Status**: Approved by the owner on 2026-12-26, and changed at their request on the same day: "the guide should be run
from the start menu, not the first battle or be easily skippable"

**Input**: "New players report they feel a bit lost if they have not played a TD game, what can we hear?" The owner
then agreed to a guided first battle: one short hint at a time, right where the player has to tap.

Until now, new players read four pages before they had seen the game. In their first battle nobody told them where the
outlaws come from, or that they have to build before they start a wave, although "Start wave 1" is the button that
stands out most. This feature adds a short **practice battle** that shows the controls where they are needed. It is
started from the page that welcomes new players, never by itself, and has nothing to do with the run.

| Hint | Points at | Says, for example | Goes away when |
|------|-----------|-------------------|----------------|
| 1 | The trail to the bank | "Outlaws ride along here to your bank. Stop them." | The player taps anywhere |
| 2 | A good free spot | "Tap here to build a tower." | A free spot is chosen |
| 3 | The Gunslinger, then "Build" | "Take the Gunslinger." "Now build him." | A tower stands |
| 4 | A second good spot | "One is not enough. Build another one." | Two towers stand |
| 5 | "Start wave 1" | "Ready? Let them come." | The wave has started |
| 6 | A tower, in the wave | "Your towers shoot by themselves." | The first outlaw is stopped |
| 7 | The cash, in the wave | "Every outlaw you stop pays. You can also build now." | The wave is over |
| 8 | One of the towers | "Tap a tower to make it stronger." | A tower is chosen |
| 9 | "Level 2", then "Train" | "Choose Level 2." "Now train it." | A tower has been trained |

**Builds on and changes**: `008-branching-overworld` (FR-030, the pages for new players)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Learn by playing (Priority: P1)

Somebody who has never played a tower defense game taps "Show me how". A practice battle opens, and one hint after
another shows them what to tap, until they have built, fought one wave and trained a tower. Then their run begins.

**Why this priority**: This is what new players miss.

**Independent Test**: Open the game as a new player, choose the practice, and do only what the hints say.

**Acceptance Scenarios**:

1. **Given** the page that welcomes new players, **When** they tap "Show me how", **Then** the practice battle opens
   and shows where the outlaws come from and where they want to go.
2. **Given** a hint, **When** the player does what it says, **Then** the next one appears at once, and never two at
   the same time.
3. **Given** a player who only follows the hints, **When** the wave is over, **Then** nothing was stolen.
4. **Given** a hint for a spot, **When** the player builds on another spot or another tower, **Then** that counts too,
   and the hints go on from there.
5. **Given** a hint before the wave, **When** the player starts the wave anyway, **Then** the game lets them, and the
   hints go on with what fits.
6. **Given** the last hint, **When** it is done, **Then** the player is told that they are ready, and goes on to the
   overworld.

---

### User Story 2 - Get out of the way (Priority: P1)

Players who know such games are not held up.

**Why this priority**: The owner asked for it: "not the first battle or be easily skippable".

**Independent Test**: Open the game as a new player and skip the practice, once before and once during it.

**Acceptance Scenarios**:

1. **Given** the page that welcomes new players, **When** they tap "Skip", **Then** they are on the overworld, and no
   battle of the run ever shows a hint.
2. **Given** the practice battle, **When** the player taps "Skip practice", which is there at every moment, **Then**
   they are on the overworld at once.

---

### User Story 3 - Practice at any time (Priority: P2)

Friends who already felt lost count as players who know the game. Behind the "?" on the overworld, everybody finds the
practice battle and the pages about the game, also in the middle of a run.

**Why this priority**: It helps exactly those who reported the problem.

**Independent Test**: In the middle of a run, play the practice battle, and compare the run before and after.

**Acceptance Scenarios**:

1. **Given** a run, **When** the player plays, skips or loses a practice battle, **Then** the run is exactly as before.

### Edge Cases

- **The game is closed in the middle of the practice**: Nothing of it is saved. New players see the welcome page again.
- **A new version of the game is ready**: It waits until the practice is over.
- **The phone is turned, or the window changes its size**: The hint moves along with what it points at.
- **The tower is sold again before the wave**: The hint for a missing tower comes back.
- **There is not enough cash for what a hint says**: The hint is left out.
- **The player starts the second wave instead of training a tower**: They know enough. The practice ends.
- **The suggested spot is hidden by the building menu or the hint itself**: See FR-004.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The practice battle MUST be guided by the hints in the table above, one at a time and in this order.
  A hint whose goal has already been reached MUST be left out.
- **FR-002**: Every hint MUST point at the thing it is about, on the map or among the buttons, and have no more than
  12 words.
- **FR-003**: Hints MUST NOT block anything. Everything that is possible without them MUST be possible with them.
- **FR-004**: A hint MUST be completely visible and MUST NOT cover what it points at, on a phone in both directions
  and on a PC.
- **FR-005**: The hints MUST suggest the two free spots from which a Gunslinger reaches the most of the trail. Apart
  from that they MUST explain only the controls, and no strategy. *(The owner on 2026-12-24: "No poster with hints
  needed".)*
- **FR-006**: The practice MUST only start when the player asks for it, on the page that welcomes them or behind the "?"
  on the overworld. It MUST be possible to leave it at any moment with one tap.
- **FR-007**: Battles of a run MUST NOT show hints.
- **FR-008**: The practice MUST NOT change the run, its vault or its numbers, and MUST follow the same rules as every
  other battle.
- **FR-009**: New players MUST see a single page before their first stop. All pages MUST stay available behind the "?"
  on the overworld. *(Changes FR-030 of 008.)*
- **FR-010**: The hints MUST work offline. For players who prefer less motion they MUST stand still.

## Success Criteria *(mandatory)*

- **SC-001**: Whoever only follows the hints loses no gold in the practice. *(In the first wave of a run, one Gunslinger
  loses up to $350 of $1,000, and two at the suggested spots nothing, on all maps. So the hints teach to build two.)*
- **SC-002**: A new player gets from opening the game to the first wave of the practice with at most 10 taps, and
  past it with one.
- **SC-003**: Three people who have never played a tower defense game build two towers and start the first wave
  without asking for help.
- **SC-004**: The game keeps its 60 frames per second while a hint is visible.

## Assumptions

- Interest, buffs, towns and wanted gangs are not part of the practice. The pages behind the "?" explain
  them.
- The overworld already says "Tap a stop to see what waits there", so it gets no hints of its own for now. If new
  players still get stuck there, that would be the next step.
- The game stays in English.
