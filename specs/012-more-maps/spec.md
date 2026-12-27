# Feature Specification: Four New Maps

**Feature Directory**: `specs/012-more-maps`

**Created**: 2026-12-27

**Status**: Approved by the owner on 2026-12-27, with up to 8 spots for Bayou

**Input**: "We need some more maps, any ideas?" and, after the ideas: "Add four plus twin forks". Twin Forks has its own
spec, `013-twin-forks`, because it changes rules.

The eight maps so far differ in their looks more than in how they are played. Six have a similar winding trail, all
have 10 or 11 spots, and nearly all are the color of sand. Each new map asks for a different way of building:

| Map | Looks | Trail | Spots |
|-----|-------|-------|-------|
| **Frozen Pass** | Snow, fir trees, icy rocks | A sharp zigzag, about 34 long | 10 |
| **Bayou** | Swamp, dead trees with moss, reeds | Winding, with a loop, 35 long | 8 |
| **Main Street** | Saloon, sheriff's office, water tower | Two long straights, only about 28 long | 11 |
| **Cattle Ranch** | Green pasture, fences, cows | Two loops with two crossings, about 40 long | 9 |

- **Frozen Pass**: Four spots inside the bends reach the trail twice, but none sees a long stretch.
- **Bayou**: Few spots, so the player upgrades and trains instead of building more.
- **Main Street**: Little time, but a whole row of spots sees both straights.
- **Cattle Ranch**: Two excellent spots inside the loops. Which towers get them?

**Builds on and changes**: `003-overworld` (FR-015, FR-028), `005-placement` (FR-001)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Build differently on every map (Priority: P1)

The player recognizes a new map at once and has to build differently there than on the maps they know.

**Why this priority**: This is the reason for new maps. New looks alone would wear off quickly.

**Independent Test**: Play one battle on each of the four maps.

**Acceptance Scenarios**:

1. **Given** Bayou, **When** the battle opens, **Then** there are 8 spots. No other map has so few.
2. **Given** Main Street, **When** a wave rides, **Then** ordinary outlaws reach the bank sooner than on any other
   map with a single trail.
3. **Given** Cattle Ranch, **When** the spots are measured, **Then** the two inside the loops reach more than 12
   units of trail each. Every other map has at most one such spot.
4. **Given** Frozen Pass, **When** outlaws ride through the zigzag, **Then** they turn around at each bend and stay on
   the trail, and every spot between two bends reaches both sides.

---

### User Story 2 - Fair in every run (Priority: P1)

The new maps come up like all others. None of them decides a run by itself.

**Why this priority**: A map that is much harder than the others would be bad luck instead of a decision.

**Independent Test**: Let the simulated player fight the same battles on all maps and compare the stolen gold.

**Acceptance Scenarios**:

1. **Given** the same battles on every map, **When** they are compared, **Then** no new map is easier or harder than the
   easiest and the hardest map so far.
2. **Given** many runs, **When** their battles are counted, **Then** every map comes up about equally often.

### Edge Cases

- **A run that was saved before the new maps**: It goes on with the maps it was drawn with.
- **An upright phone**: The trail is turned as on all maps. Zigzags and loops stay easy to follow.
- **Snow is bright**: White trails, texts over the map and the range circle stay easy to see.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The game MUST have the four maps of the table, each with its own scenery.
- **FR-002**: Every map MUST have at least four strong spots (long pass or two pass) and at least three ordinary ones,
  as `005-placement` defines them. *(Until now: two long-pass, three two-pass and four ordinary spots on every map,
  which made the maps so similar. The eight maps so far still keep to that.)*
- **FR-003**: The other rules of `005-placement` MUST hold on the new maps as well: the best spot reaches at least twice
  as much as the worst, and every tower reaches both passes from a two-pass spot.
- **FR-004**: The rules of battles, prices, waves and rewards MUST stay as they are.
- **FR-005**: The maps MUST be drawn by the game itself, without pictures from others.
- **FR-006**: Everything on a map MUST be easy to tell apart on all supported screens, also outlaws and texts on snow.

## Success Criteria *(mandatory)*

- **SC-001**: In the same battles, the gold stolen on each new map lies between that of the easiest and the hardest
  map so far, measured on at least 300 runs. If not, its spots or its trail are changed, not the rules.
- **SC-002**: The trained player still wins about as many runs as before (at most 4 points more or less).
- **SC-003**: The game keeps its 60 frames per second on the new maps.
- **SC-004**: After a few runs, the owner says that the new maps are played differently.

## Assumptions

- The exact places of the spots may still change to meet SC-001.
- Looks and names are the owner's to change. The town has no people on the street, only houses.
- The new AI of `010-strategy-ai` has to be trained again, as it has never seen these maps.
