# Feature Specification: Money Apart from the Vault

**Feature Directory**: `specs/009-separate-money`

**Created**: 2026-12-24

**Status**: Approved by the owner on 2026-12-24, with these decisions: battles pay a fixed amount and extra if
nothing was stolen, and towns also sell a buff of the player's choice and gold for the vault

**Input**: "I think we need to separate currency which can be earned from the life total. This makes shops
more meaningful and not just a buy all kind of thing." And before that: "I want to get the random player
winrate to 10% and the 'pro' player one closer to 100%."

Today the vault is both the life of a run and the money in town. A player with a full vault buys
everything, and a player in trouble can buy nothing. This feature adds **gold nuggets**, which are earned in
battles and spent on the overworld. The vault is only the life of the run.

| Money | Where | Kept until |
|-------|-------|------------|
| **Vault** ($) | The life of the run. Bandits steal from it. | The run ends |
| **Nuggets** | Earned by battles and events, spent in towns and events | The run ends |
| **Cash** ($) | Towers, upgrades and training in a battle. Unchanged. | The battle ends |

**Builds on and changes**: `008-branching-overworld` (FR-008, FR-009, the table of stops)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Earn nuggets by fighting well (Priority: P1)

Every won battle pays nuggets: a fixed amount, more for a wanted gang, and extra if nothing was stolen.

**Why this priority**: Without income there is nothing to decide in town. The extra for a clean battle
rewards skill instead of luck.

**Independent Test**: Win a skirmish with and without a loss and compare the nuggets.

**Acceptance Scenarios**:

1. **Given** a won skirmish in which something was stolen, **When** it ends, **Then** the player gets the
   fixed amount and sees it.
2. **Given** a won battle in which nothing was stolen, **When** it ends, **Then** they also get the extra
   amount, shown separately.
3. **Given** a wanted gang, **When** it is beaten, **Then** it pays clearly more than a skirmish, in addition
   to the buff. It no longer fills the vault.

### User Story 2 - Decide in town (Priority: P1)

A town sells five things, and the nuggets are enough for about two of them:

| Offer | What it does |
|-------|--------------|
| Two upgrades | Unlocked for the rest of the run |
| A bonus | More cash or interest in every battle |
| The gunsmith | A buff for a tower type **that the player chooses** |
| The doctor | Gold for the vault, once per town |

**Why this priority**: This is what the owner asked for.

**Independent Test**: Reach a town with typical nuggets. Not everything can be bought.

**Acceptance Scenarios**:

1. **Given** 250 nuggets and offers for 700 in total, **When** the player buys one, **Then** the nuggets go
   down, the vault stays the same, and what is too expensive now cannot be bought.
2. **Given** a full vault, **When** the player looks at the doctor, **Then** that offer cannot be bought.
3. **Given** the gunsmith, **When** the player buys, **Then** they choose one of the tower types they can use
   and see the buff before paying.
4. **Given** an almost empty vault and many nuggets, **When** the player is in town, **Then** they can still
   buy everything they can pay for.

### User Story 3 - Events with either kind of price (Priority: P2)

Events pay and cost nuggets. A few trade gold from the vault for nuggets, which is a risk the player takes
knowingly.

**Independent Test**: Play every event. Each choice shows which kind of money it uses.

### Edge Cases

- **A choice that would empty the vault** cannot be taken.
- **Nuggets left at the end** are worth nothing.
- **A run saved before this feature**: the player is told that it no longer fits, and a new run starts.

## Requirements *(mandatory)*

- **FR-001**: Nuggets MUST be a second kind of money that belongs to the run. They MUST have their own symbol
  and never be shown with a dollar sign.
- **FR-002**: Every won battle except the last MUST pay nuggets: a fixed amount for its kind, and an extra
  amount if nothing was stolen.
- **FR-003**: Towns MUST take only nuggets. This replaces FR-008 of `008-branching-overworld`.
- **FR-004**: A town MUST offer two upgrades, a bonus, a buff for a tower type of the player's choice, and
  gold for the vault.
- **FR-005**: The vault MUST only be filled by camps, the doctor and events. Wanted gangs MUST NOT fill it.
- **FR-006**: The nuggets MUST be visible on the overworld and in every dialog that uses them.
- **FR-007**: Every trail MUST pass a town right before the hideout and at least one before that, so that
  nuggets always have a use.
- **FR-009**: After a won battle, the player MUST see line by line what was stolen, what is left and what they
  earned, and the buff for a wanted gang apart from it with its tower. *(Added at the owner's request on
  2026-12-24: "Improve formatting here for readability".)*
- **FR-008**: All amounts and prices MUST be changeable without changing code.

## Success Criteria *(mandatory)*

- **SC-001**: With average nuggets, a player can buy at most half of what a town offers, measured by price.
- **SC-002**: The trained player wins about 75 percent of simulated runs (72 to 78), and a random player hardly
  ever, but the first three stops are no harder for it than on 2026-12-24. The trained player plays every
  battle once and without knowing the waves in advance. *(Until the first playtest the targets were 90 and 10
  percent. The owner then said: "Whole game. I think we need to tune the latter events a bit to be more
  difficult. It was never even close and I had way too much money".)*
- **SC-003**: Every kind of offer in town is bought by the trained player in at least 10 percent of its visits.
- **SC-004**: After two runs, the owner says that they had to choose in town.

## Assumptions

- Nuggets do not turn into cash for battles, so that every battle still starts with a real decision.
- Upgrades after battles stay free. Otherwise bad luck in battle would also block the way to better towers.
- The amounts are found with the simulated players.
