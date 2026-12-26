# Feature Specification: Bank Defense (First Playable Version)

**Feature Branch**: none created yet (spec directory: `001-bank-defense`)

**Created**: 2026-12-23

**Status**: Approved by the owner on 2026-12-23. Changed on the same day with the owner's approval:
phones can be held upright as well (US5, FR-030, FR-031). On 2026-12-24 the owner added a 4x speed (US3,
FR-024). On 2026-12-25 the owner asked that updates no longer interrupt a run: "I want to include a non force
update so during runs it doesn't force the update." (FR-034)

**Input**: User description, collected through questions: "Bandits rob the town bank. Each one that
gets through steals gold, and the game is lost when the vault is empty. Towers go on fixed building
spots. Towers: gunslinger, dynamite thrower, sharpshooter and lasso cowboy. One map with 10 waves,
one complete round of about 10 to 15 minutes with a win and a loss. Tower upgrades and more maps
come later." Added afterwards: "Web first with mobile support."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Defend the bank for a full round (Priority: P1)

The player sees a frontier town with a trail leading to the bank. They spend cash to place
gunslingers on building spots, start a wave and watch the gunslingers shoot the bandits. Shot
bandits pay a bounty, which buys more towers. Bandits that reach the bank steal gold from the vault.
The player wins by surviving wave 10 and loses when the vault is empty.

**Why this priority**: This is the whole game loop. With a single tower type it is already a
complete, playable game.

**Independent Test**: Play one round with gunslingers only. Building, waves, bounties, theft, a win
and a loss can all be observed.

**Acceptance Scenarios**:

1. **Given** a new round, **When** it begins, **Then** the player sees the map, the empty building
   spots, their starting cash, a full vault and "wave 0 of 10", and no bandits appear until the
   player starts the first wave.
2. **Given** an empty building spot and enough cash, **When** the player builds a gunslinger there,
   **Then** the gunslinger appears on the spot and its price is deducted from the cash.
3. **Given** less cash than a tower costs, **When** the player looks at the build choices, **Then**
   that tower is shown as unaffordable and cannot be built.
4. **Given** a running wave, **When** a bandit is within a gunslinger's range, **Then** the
   gunslinger shoots at it until it is defeated or out of range.
5. **Given** a bandit with little health left, **When** a shot reduces its health to zero, **Then**
   it disappears and its bounty is added to the cash exactly once.
6. **Given** a bandit on the trail, **When** it reaches the bank, **Then** it steals its amount of
   gold from the vault, disappears and pays no bounty.
7. **Given** any wave, **When** the vault reaches zero, **Then** the round ends at once as a loss and
   the player sees the wave they reached.
8. **Given** wave 10 with gold left in the vault, **When** the last bandit is defeated or has reached
   the bank without emptying the vault, **Then** the round ends as a win and the player sees how much
   gold was saved.
9. **Given** a finished round, **When** the player chooses to play again, **Then** a new round begins
   with the original starting state.

---

### User Story 2 - Combine four different towers (Priority: P2)

The player chooses between four towers with clear strengths and matches them to the bandits they
face: ordinary bandits, fast riders and tough brutes.

**Why this priority**: The choice of tower and spot is where the tactics come from, but the game
already works without it.

**Independent Test**: Build each tower on its own, send each bandit type past it and compare the
effect with the description of the tower.

**Acceptance Scenarios**:

1. **Given** a tight group of bandits, **When** a dynamite thrower hits one of them, **Then** every
   bandit within the blast area takes damage.
2. **Given** a sharpshooter and a gunslinger on neighbouring spots, **When** a brute approaches,
   **Then** the sharpshooter opens fire first and takes more health per shot.
3. **Given** a bandit in range of a lasso cowboy, **When** it is caught, **Then** it moves more slowly
   for a limited time, takes no damage from the lasso and then returns to its normal speed.
4. **Given** a bandit that is already slowed, **When** a second lasso catches it, **Then** the
   slowdown starts over but does not become stronger.
5. **Given** the build choices, **When** the player selects a tower type, **Then** they see its price,
   a short description of its strength and its range on the map before they buy it.

---

### User Story 3 - Control the pace (Priority: P3)

The player pauses to think, speeds up quiet stretches and decides when the next wave comes.

**Why this priority**: It makes repeated rounds more pleasant but changes nothing about the rules.

**Independent Test**: Pause, build, resume and switch speed during a wave, and check that the wave
continues correctly.

**Acceptance Scenarios**:

1. **Given** a running wave, **When** the player pauses, **Then** bandits, shots and effects stop,
   and the player can still inspect, build and sell towers.
2. **Given** a running wave, **When** the player taps the speed button, **Then** the speed goes from 1x
   to 2x, then to 4x and back to 1x. The button shows the current speed, and the outcome is the same as
   at normal speed for the same player actions at the same moments of the game.
3. **Given** a wave with no bandits left, **When** the player has not started the next wave, **Then**
   the game waits without a time limit.

---

### User Story 4 - Correct a mistake (Priority: P3)

The player sells a tower to free its spot and get part of the price back.

**Why this priority**: Building spots are limited, so one misplaced tower would otherwise block a
spot for the whole round.

**Independent Test**: Build a tower, sell it, check the refund and build a different tower there.

**Acceptance Scenarios**:

1. **Given** a tower, **When** the player selects it, **Then** they see its range and its refund.
2. **Given** a selected tower, **When** the player sells it, **Then** the tower disappears, the refund
   is added to the cash and the spot can be built on again.

---

### User Story 5 - Play on the phone (Priority: P2)

The player opens a link on their phone, plays the full round by touch and adds the game to the home
screen, where it also starts without a connection.

**Why this priority**: Playing on the phone is the reason for making a web game. Touch and small
screens shape every part of the display, so they have to be considered from the first story on.

**Independent Test**: Open the link on an iPhone, play a round by touch, add the game to the home
screen, switch on flight mode and play again.

**Acceptance Scenarios**:

1. **Given** a phone held upright or in landscape, **When** a round is running, **Then** the whole map,
   the cash, the vault gold, the wave and the controls are visible without scrolling or zooming.
2. **Given** a phone, **When** the player taps an empty building spot, **Then** the build choices
   appear without covering that spot, and nothing is bought until the player confirms a tower.
3. **Given** a running wave, **When** the player switches to another app or locks the phone, **Then**
   the game pauses and is still paused when they return.
4. **Given** a running round, **When** the player turns the phone, **Then** the map turns with it, so
   that the trail runs from top to bottom on an upright phone, and the round continues unchanged.
5. **Given** a game that was opened once and added to the home screen, **When** the player starts it
   without a connection, **Then** a full round can be played.

### Edge Cases

- **Last bandit empties the vault in wave 10**: the round is a loss.
- **A theft exceeds the remaining gold**: the vault shows zero, never a negative amount.
- **Two towers hit the same bandit at the same moment**: the bounty is paid only once.
- **A target is defeated or reaches the bank before a shot lands**: a single shot has no effect, and
  dynamite still explodes where it was aimed.
- **A tower is sold while its shot is in the air**: the shot still takes effect.
- **Several bandits are in range**: the tower aims at the one furthest along the trail.
- **The player selects an occupied spot**: the existing tower is selected and nothing is built.
- **The player tries to start a wave while one is running**: nothing happens.
- **The player closes the game during a round, or the phone ends it in the background**: the round is
  lost, and the next start begins anew.
- **The player taps twice quickly or touches with several fingers**: the page does not zoom or
  scroll, and no tower is bought or sold by accident.
- **A new version is published during a run**: the run keeps its version until its end, also when the
  game is closed and opened again, unless the player updates earlier (FR-034).
- **A game data file contains an error**: the game does not start a round, and shows the file and the
  faulty entry.

## Requirements *(mandatory)*

### Functional Requirements

**Round and waves**

- **FR-001**: The game MUST offer one map with one fixed trail that leads to the bank.
- **FR-002**: A round MUST consist of 10 waves, each with a defined order and timing of bandits.
- **FR-003**: Each wave MUST start only when the player starts it, and only when no wave is running.
- **FR-004**: The round MUST end as a loss as soon as the vault is empty.
- **FR-005**: The round MUST end as a win when no bandits remain in wave 10 and the vault is not empty.
- **FR-006**: After a win or a loss, the player MUST see the result and be able to start a new round.

**Bandits**

- **FR-007**: The game MUST have three bandit types: the bandit (standard), the rider (faster than the
  bandit, with less health) and the brute (slower than the bandit, with more health).
- **FR-008**: Each bandit type MUST have its own health, speed, bounty and amount stolen.
- **FR-009**: A bandit that reaches the bank MUST steal its amount from the vault and leave the round.
- **FR-010**: Bandits MUST NOT attack or block towers.

**Towers and building**

- **FR-011**: Towers MUST be built only on the map's building spots, with at most one tower per spot.
- **FR-012**: The player MUST be able to build and sell both between and during waves.
- **FR-013**: The gunslinger MUST be the cheapest tower and hit one bandit per shot.
- **FR-014**: The dynamite thrower MUST damage every bandit in its blast area and attack less often
  than the gunslinger.
- **FR-015**: The sharpshooter MUST have the longest range and the highest damage per shot against a
  single bandit, and attack less often than the gunslinger.
- **FR-016**: The lasso cowboy MUST slow one bandit at a time for a limited time and cause no damage.
  Slowdowns MUST NOT add up.
- **FR-017**: Towers MUST act on their own and aim at the bandit in range that is furthest along the
  trail.
- **FR-018**: Selling a tower MUST refund a fixed share of its price that is below the full price.

**Money**

- **FR-019**: The player MUST start each round with a fixed amount of cash and earn a bounty for each
  defeated bandit.
- **FR-020**: Cash for building and gold in the vault MUST be separate. Building MUST NOT use vault
  gold, and theft MUST NOT reduce cash.

**Controls and display**

- **FR-021**: Cash, vault gold and the current wave MUST be visible at all times during a round.
- **FR-022**: Damaged bandits MUST show their remaining health, and slowed bandits MUST be
  recognisable.
- **FR-023**: Every action MUST be possible by touch alone and with the mouse alone. No information
  may depend on hovering. On a desktop computer, pausing MUST also have a key.
- **FR-024**: The player MUST be able to pause, resume and switch between 1x, 2x and 4x speed
  with a single button. The speed stays until the player changes it. *On 2026-12-24 the owner doubled
  all three: 1x is as fast as 2x was before.*
- **FR-025**: Tower types, bandit types and building spots MUST be distinguishable by shape, not only
  by colour.
- **FR-028**: Building and selling MUST each take two steps, so that a single accidental tap never
  buys or sells a tower.
- **FR-029**: Building spots and controls MUST have a touch area of at least 7 by 7 millimetres on
  the smallest supported phone.
- **FR-030**: The game MUST fit phone screens held upright and in landscape as well as desktop windows
  without scrolling, and show the whole map at all times. On an upright screen, the trail MUST run
  from top to bottom, with the controls below the map.
- **FR-031**: The game MUST pause by itself when it is no longer in the foreground. Only the player may
  resume it. Turning the phone MUST NOT pause or change the round.

**Access**

- **FR-032**: The game MUST start from a link, without an installation or an account.
- **FR-033**: The game MUST be startable from the phone's home screen and, after the first visit, be
  fully playable without a connection.
- **FR-034**: During a run, the game MUST NOT change to a new version by itself, not even when it is closed and
  opened again. The overworld MUST offer the new version, and say that the run may not fit it. Before the first
  stop of a run, the game MUST change to a new version by itself.
- **FR-035**: The map MUST be visible at every screen size. The number of its pixels MUST NOT change the size of its
  frame.
- **FR-037**: A version in which players cannot reach the update MUST be replaced the next time the game is opened,
  also during a run. The run goes on if it fits the new version.
- **FR-036**: On a phone that shows the "desktop site", everything MUST have the same size as in the normal view.
  Turning the phone MUST NOT change the size either.
  Browsers MUST NOT translate the game by themselves, as this rewrites its texts while it runs.

**Content**

- **FR-026**: All values of towers, bandits, waves, the map and the starting state MUST be changeable
  without changing code.
- **FR-027**: Faulty game data MUST be reported with the file and the faulty entry before a round
  starts.

### Key Entities

- **Round**: one play-through, with its current wave, cash, vault gold, speed and result.
- **Map**: the trail, the position of the bank and the building spots.
- **Building spot**: a fixed place that is empty or holds one tower.
- **Tower type**: name, price, range, attack rate and effect (damage, blast area or slowdown).
- **Tower**: a tower of one type on one building spot.
- **Bandit type**: name, health, speed, bounty and amount stolen.
- **Bandit**: one attacker, with its remaining health, progress along the trail and any slowdown.
- **Wave**: the ordered list of bandits and when each one appears.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A complete winning round at normal speed takes 10 to 15 minutes, including building.
- **SC-002**: A round in which nothing is built is lost before wave 10.
- **SC-003**: At least two clearly different combinations of towers can win the round.
- **SC-004**: No strategy that uses only one tower type wins the round when the finished set of four
  towers is balanced.
- **SC-005**: The game holds 60 frames per second at normal speed during its largest wave on the
  owner's development PC and on the owner's iPhone.
- **SC-006**: A friend who has never seen the game can build a tower and start the first wave within
  one minute without help, on a phone as well as on a desktop computer.
- **SC-007**: A friend who opens the link on a phone with a mobile connection sees the playable map
  within 5 seconds.
- **SC-008**: A complete round can be won on a phone without a single unintended purchase or sale.

## Assumptions

**Chosen as defaults, open to change by the owner**

- Cash and vault gold are separate, so losing gold never makes building harder.
- Three bandit types are enough to give each of the four towers a purpose. There is no boss.
- The map has about 10 to 12 building spots. The exact number is settled by balancing.
- Waves are started by the player, without a countdown or a bonus for starting early.
- Bounties are the only income during a round.
- Selling refunds 70 percent of the price.
- Prices, damage and other balancing values are set during implementation and measured against
  SC-001 to SC-004.
- The smallest supported phone screen is that of an iPhone SE. Tablets work, but get no layout of
  their own.
- Art is simple and self-made or free to share. The text in the game is in English.

**Out of scope for this version**

- Native apps and app stores
- Tower upgrades, further maps, map selection, difficulty levels and an endless mode
- Saving a round, high scores and achievements
- Choosing targets by hand and a player-controlled hero
- Music. Simple sound effects are optional and not needed for acceptance.

**Dependencies**

- The game needs a place to host its files that can be reached by link. The plan chooses it.
- The constitution requires the plan to name the supported browsers. Safari on the iPhone is one of
  them.
