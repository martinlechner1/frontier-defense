# Feature Specification: Placement That Matters

**Feature Branch**: none created yet (spec directory: `005-placement`)

**Created**: 2026-12-24

**Status**: Approved by the owner on 2026-12-24, with one change: the trail does not light up, and the
tower ranges make both kinds of spots usable instead

**Input**: User description: "Let's make tower placement more important. We want long pass and two pass
placements."

**Builds on**: `002-upgrades-and-outlaws`. Applies to every battle map of `003-overworld` as well.

## Kinds of spots

Measured with the range of a gunslinger at level 1. "In range" is the length of trail it covers, in map
units. A bandit walks about one unit per second.

| Kind | Meaning | In range |
|------|---------|----------|
| **Long pass** | One long, uninterrupted stretch, for example inside a bend | At least 6.5 in one stretch |
| **Two pass** | The trail comes past twice, with a break in between | Two stretches of at least 2.5 each |
| **Ordinary** | One short stretch | At most 4.5 |

On the map until now, all spots cover between 3.6 and 6.6. Where a tower stands makes little
difference.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Look for the strong spots (Priority: P1)

The trail doubles back on itself, so that some spots are much stronger than others. The player decides
which tower deserves them.

**Why this priority**: This is the idea of the feature.

**Independent Test**: Play the same towers once on the strongest and once on the weakest spots.

**Acceptance Scenarios**:

1. **Given** a map, **When** its spots are measured, **Then** it has at least two long-pass, at least
   three two-pass and at least four ordinary spots.
2. **Given** a two-pass spot, **When** a bandit has passed it, **Then** it comes back into range later
   on its way to the bank.
3. **Given** the same towers and upgrades, **When** they stand on the strongest spots, **Then** they
   win a round that they lose on the weakest spots.

---

### User Story 2 - Reach both passes with every tower (Priority: P1)

The ranges fit the map: from a two-pass spot, every tower reaches both passes, and from a long-pass
spot it covers a long stretch. The range circle is enough to see this.

**Why this priority**: A two-pass spot is worth nothing if the range ends before the second pass.

**Independent Test**: Select a two-pass spot, choose each tower in turn and look at the range circle.

**Acceptance Scenarios**:

1. **Given** a two-pass spot, **When** any tower at any level stands there, **Then** it can shoot at
   bandits on both passes.
2. **Given** a long-pass spot, **When** any tower at any level stands there, **Then** it covers more
   trail than on any ordinary spot.

### Edge Cases

- **A longer range turns a spot into another kind**, for example two passes into one long one: this is
  wanted, as it makes the choice of tower and spot depend on each other.
- **A strong spot has a neighbour close by**: the smallest distance of 1.5 units between spots stays.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every battle map MUST have at least two long-pass, three two-pass and four ordinary
  spots, as defined above.
- **FR-002**: The strongest spot of a map MUST cover at least twice as much trail as its weakest.
- **FR-003**: On a two-pass spot, every tower at every level MUST cover at least 2.5 units of each of
  the two passes. On a long-pass spot, it MUST cover more trail than on any ordinary spot.
- **FR-004**: The rules for spots, building and targeting stay as they are.
- **FR-005**: The map MUST still fit all supported screens upright and in landscape, without scrolling.

### Key Entities

- **Map**: a new trail and new spots. No new kinds of data.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least three winning combinations lose when the same towers are moved to the weakest
  spots first.
- **SC-002**: The game stays about as hard as before: between 5 and 15 percent of random build orders
  win in simulation.
- **SC-003**: After playing, the owner says that they thought about where to build.

## Assumptions

**Chosen as defaults, open to change by the owner**

- The new map replaces the current one.
- The kind of a spot is not named in the game. The range circle shows it.
- Balancing happens together with `004-interest`, as both change the same numbers.

**Out of scope**

- Highlighting the trail within range (decided by the owner)
- Bonuses that belong to a spot, such as a hill with more range
- Free placement on the map
