# Feature Specification: Interest on Saved Cash

**Feature Branch**: none created yet (spec directory: `004-interest`)

**Created**: 2026-12-23

**Status**: Approved by the owner on 2026-12-24

**Input**: User description: "Let's add a spec for an interest mechanism which incentives saving money
and building optimal towers."

**Builds on**: `002-upgrades-and-outlaws`

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Earn interest on saved cash (Priority: P1)

After every survived wave, the bank pays interest on the cash the player has not spent. Every purchase
becomes a question: do I need this tower now, or does the money earn more in the bank?

**Why this priority**: This is the idea of the feature.

**Independent Test**: End a wave with a known amount of cash and compare the payment with the rule.

**Acceptance Scenarios**:

1. **Given** $240 in cash when a wave ends and 10 percent interest, **When** the interest is paid,
   **Then** the player has $264.
2. **Given** $900 in cash and a limit of $50 per wave, **When** the wave ends, **Then** the player gets
   $50.
3. **Given** $9 in cash, **When** the wave ends, **Then** the player gets nothing, as only whole
   dollars are paid.
4. **Given** the last wave has ended or the vault is empty, **When** the round is over, **Then** no
   interest is paid.

---

### User Story 2 - Decide with the numbers in view (Priority: P1)

The player sees what the next interest payment will be and how a purchase changes it.

**Why this priority**: Without this, interest is a surprise and not a decision.

**Independent Test**: Choose a tower without buying it and compare the shown interest with the payment
after the wave.

**Acceptance Scenarios**:

1. **Given** any amount of cash, **When** the player looks at it, **Then** the interest it would earn
   now is shown beside it.
2. **Given** a chosen tower or upgrade, **When** the player has not confirmed it yet, **Then** they see
   how much interest the purchase would cost at the next payment.
3. **Given** a wave has ended, **When** interest is paid, **Then** the amount is shown briefly without
   stopping the game.
4. **Given** the limit is reached, **When** the player looks at the interest, **Then** they see that
   more savings earn nothing extra.

---

### User Story 3 - Win with fewer, better towers (Priority: P1)

A player who holds the waves with few well-placed and well-chosen towers can save, earn interest, and
afford strong specialisations earlier than someone who fills every spot.

**Why this priority**: The owner wants good building to be rewarded, not only saving.

**Independent Test**: Play the same round once with a saving plan and once spending everything at once.

**Acceptance Scenarios**:

1. **Given** a good defence, **When** the player saves for some waves, **Then** they can win and have
   received clearly more cash in total.
2. **Given** a weak defence, **When** the player saves anyway, **Then** gold is stolen or the round is
   lost.
3. **Given** a player who never saves, **When** they build well, **Then** they can still win.

### Edge Cases

- **Cash comes from bounties in the last second of a wave**: it counts, as interest is paid after the
  last bandit is gone.
- **The player sells towers just before the wave ends**: the sale loses 30 percent of the price, which
  is always more than the interest gained.
- **The player waits between waves**: waiting earns nothing. Interest is paid once per wave.
- **2x speed or pause**: neither changes the amount.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: After every wave except the last, the player MUST receive a fixed percentage of their
  unspent cash, rounded down to whole dollars.
- **FR-002**: The payment MUST have an upper limit per wave.
- **FR-003**: Interest MUST be paid exactly once per wave, after all bounties of that wave.
- **FR-004**: Interest MUST be calculated from cash only. Vault gold and the value of towers MUST NOT
  count.
- **FR-005**: The interest percentage MUST be lower than the share lost when selling a tower.
- **FR-006**: The current interest MUST be visible next to the cash at all times during a round.
- **FR-007**: Before a purchase is confirmed, the interest it would cost MUST be shown.
- **FR-008**: The payment MUST be shown when it is made, without interrupting the game.
- **FR-009**: Percentage and limit MUST be changeable without changing code.
- **FR-010**: Prices, bounties and waves MUST be balanced again, so that saving is possible for a good
  defence (see Assumptions).

### Key Entities

- **Interest rule**: percentage and limit per wave.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At least two different plans that hold back cash for three or more waves win the round.
- **SC-002**: At least one plan that always spends everything at once also wins.
- **SC-003**: With the same final towers, a winning plan that saves receives at least 10 percent more
  cash in total than the one that spends at once.
- **SC-004**: Saving without a sufficient defence, for example with only two towers until wave 6, loses
  the round.
- **SC-005**: Still, no defence that uses only one tower type wins.
- **SC-006**: After playing, the owner says that they held money back on purpose at least once.
- **SC-007**: The game stays about as hard as before: between 5 and 15 percent of random build orders
  win in simulation (about 10 percent before this feature).

## Assumptions

**Chosen as defaults, open to change by the owner**

- 10 percent interest, at most $50 per wave. Saving more than $500 therefore earns nothing extra.
- Interest is not paid for the vault, so that protecting the bank stays a separate goal.
- An experiment with the balance of `002-upgrades-and-outlaws` showed that interest alone does not
  reward saving. With 36 tested build orders, holding back $200 or more lost in nearly every case, even
  with 20 percent interest, while spending at once won about as often as before. FR-010 follows from
  this: early waves need to leave a good defence some room, and late waves need to demand the
  expensive specialisations.
- The owner played the balance of `002-upgrades-and-outlaws` and found it reasonably difficult
  (2026-12-24). It is the reference for SC-007.
- In `003-overworld`, cash does not carry over and battles have only 3 to 5 waves, so interest has less
  time to pay off. The values are balanced again there. A higher interest rate is a possible unlock on
  a path.

**Out of scope**

- Loans and debts
- Interest on vault gold
- Towers that produce cash
