# Feature Specification: Twin Forks, a Map with Two Trails

**Feature Directory**: `specs/013-twin-forks`

**Created**: 2026-12-27

**Status**: Approved by the owner on 2026-12-27

**Input**: "Add four plus twin forks", about this idea: "Two trails that meet just before the bank: defend both, or
only the last stretch?"

On all maps so far, everybody rides along the same trail. At Twin Forks, outlaws come from two sides. Their trails meet
after about a third of the way:

- **Spots at a fork** reach a lot of trail, but only half of the outlaws.
- **Three spots between the forks** reach both trails, but only a little of each.
- **Spots at the shared stretch** reach everybody, but late, and whoever gets past them is in the bank.

**Builds on**: `012-more-maps`, `005-placement`

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose where to stop them (Priority: P1)

The player decides whether to defend both forks, the middle or the last stretch.

**Why this priority**: This is the idea of the map.

**Independent Test**: Play one battle, once with towers only at the last stretch and once at both forks.

**Acceptance Scenarios**:

1. **Given** a wave, **When** it rides, **Then** the outlaws of each group take turns: one along the upper trail, the
   next one along the lower trail.
2. **Given** a tower that reaches both trails, **When** outlaws come on both, **Then** it aims at the one with the
   shortest way left to the bank, as on all other maps.
3. **Given** two outlaws side by side on different trails, **When** dynamite explodes between them, **Then** it hits
   both.

---

### User Story 2 - Know what comes from where (Priority: P1)

The player sees before the first wave that there are two trails, and before every wave which one a boss takes.

**Why this priority**: Losing to a boss because he came from the other side would feel unfair.

**Independent Test**: Open the preview of a wave with a boss and compare it with where he appears.

**Acceptance Scenarios**:

1. **Given** the next wave has a boss, **When** the player builds, **Then** the start of his trail is marked.
2. **Given** several waves with bosses, **When** they ride in, **Then** they do not always take the same trail.

### Edge Cases

- **A coach is destroyed**: Its passengers go on along the trail of the coach.
- **A doctor rides on one trail**: He heals everybody near him, also on the other trail.
- **A group has only one outlaw**: It takes the trail that the last outlaw before it did not take.
- **An upright phone**: The trails come from above, one left and one right.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A map MAY have two trails that end in the same stretch before the bank. Both MUST have the same length, so
  that no side is easier to miss.
- **FR-002**: Outlaws MUST take turns between the trails. The same battle MUST always go the same way.
- **FR-003**: The trail of the next boss MUST be marked on the map before his wave starts.
- **FR-004**: Aiming, healing, explosions, slowing and stealing MUST work across both trails by the same rules as on
  one.
- **FR-005**: The map MUST have at least three spots that reach both trails before they meet, at least two at each fork
  that reach only one, and at least two at the last stretch.
- **FR-006**: On all other maps, nothing MUST change. The same battle with the same decisions MUST end the same way as
  before.
- **FR-007**: The map MUST have its own scenery: a river valley with a signpost where the trails meet.

## Success Criteria *(mandatory)*

- **SC-001**: In the same battles, the gold stolen at Twin Forks lies between that of the easiest and the hardest other
  map, measured on at least 300 runs.
- **SC-002**: Towers only at the last stretch and towers only at the forks both lose more gold than a mix of both,
  measured with the same money and the same waves.
- **SC-003**: The game keeps its 60 frames per second at Twin Forks in the largest wave.
- **SC-004**: After a battle there, the owner says that they had to decide where to build.

## Assumptions

- Twin Forks is one map among all others, not a new kind of stop.
- The practice battle stays on the prairie, with one trail.
- If the map cannot be made fair by moving its spots and its trails, the owner is asked before any rule changes.
