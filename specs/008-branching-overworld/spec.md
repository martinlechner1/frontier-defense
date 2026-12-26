# Feature Specification: Branching Overworld

**Feature Directory**: `specs/008-branching-overworld`

**Created**: 2026-12-24

**Status**: Approved by the owner on 2026-12-24, with these decisions: a trail has 15 stops with 8 to 10
battles, and towns become shops, camps and mystery stops are added.

**Input**: "For the overworld map we want a bit deeper decisions, the pathing should be more similar to
slay the spire"

**Change on 2026-12-24, at the owner's request**: "Rewards should not be shown on the overworld map. Instead
you can pick from two options on every stop. The wanted levels should be significantly harder than others
but reward a permanent buff for the rest of the run to a random tower." This changed User Stories 1 and 2
and added FR-014 to FR-018.

**Second change on 2026-12-24, at the owner's request**: "I think the normal waves are a bit too easy."
Outlaws in skirmishes and ambushes have 20 percent more health. Wanted gangs were raised as well, so that
they stay clearly harder. This lowers the share of simulated runs that win, so SC-004 was changed.

**Third change on 2026-12-24, at the owner's request**: "I think we want to have 8 waves for normal and 15
waves for boss." Skirmishes and ambushes have 8 waves. Battles with a boss, which are the wanted gangs and
the hideout, have 15. This replaces the numbers in FR-001 of `006-longer-battles` and makes a run longer
(SC-003). FR-019 was added, because longer battles alone were not harder: every outlaw brings a bounty,
which pays for more towers.

**Fourth change on 2026-12-24, at the owner's request**: "Let's orient the overworld left to right instead
of top to bottom." Before, it ran from top to bottom on upright screens (FR-020).

**Fifth change on 2026-12-24, at the owner's request**: "I think we need to tune the latter events a bit to be
more difficult. It was never even close and I had way too much money", "For the wanted stages we want some
minibosses in 5/10" and "Armor in general can be a bit stronger". This added FR-021 to FR-023, raised armour
from 5 to 6 (24 instead of 20 for the gang leader), and lowered the win rates in SC-002 of
`009-separate-money`.

**Sixth change on 2026-12-24, at the owner's request**: "There often is not enough opportunity to spend the
nuggets closer to the end". The last town was at stop 11 or 12 on average, and 18 percent of overworlds had
none after stop 10. The stop before the hideout is now a town instead of a camp (FR-005).

**Seventh change on 2026-12-24, at the owner's request**: "That doesn't feel very random", with a picture in which
14 of 18 stops looked the same. Skirmishes of all early gangs had the same picture, all stops of a row had the
same map, up to seven skirmishes followed each other, and 41 percent of splits led to only one kind of stop.
This added FR-025 and FR-026.

**Eighth change on 2026-12-24, at the owner's request**: "I think we can make the wanted stages slightly easier
and normal stages slightly harder. In particular the last waves." This added FR-029.

**Ninth change on 2026-12-24, after the owner played**: "Stop 9 wanted seems relatively strong right now." Only the
numbers changed: smoother waves of three gangs and less health at stops 8 to 10 (plan of 009).

**Tenth change on 2026-12-24, at the owner's request**: "Skippable how to screen in the beginning would be good for
new ppl". This added FR-030.

**Eleventh change on 2026-12-24, at the owner's request**: "Make the celebration when you win a run more
rewarding", and "Show some stats on the end of the run". Until then, a won run ended with two plain dialogs. This
added FR-031 and FR-032.

Today every stop leads to nearly all stops of the next column, so a choice hardly limits what comes
later, and there are only three kinds of stops. This feature makes the overworld longer and turns it
into separate trails that split and meet again. Choosing a trail decides several stops at once, so it
pays to plan ahead.

**Changed by**: `009-separate-money`, which replaces FR-008 and the gold for wanted gangs. Where this document
says that a town or an event takes gold from the vault, it now takes nuggets.

**Builds on and changes**: `003-overworld` (FR-001 to FR-003, SC-003 and the table of stops),
`006-longer-battles`

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Plan a trail across the frontier (Priority: P1)

The player sees the whole frontier with several trails from the start to the hideout. Trails split and
meet, but never cross. From a stop, one to three trails lead on, only to stops close by. Whoever wants
the town on the left has to give up the wanted gang on the right.

**Why this priority**: This is the request.

**Independent Test**: Before the first stop, trace two trails to the hideout and compare what they offer.

**Acceptance Scenarios**:

1. **Given** a new run, **When** the overworld appears, **Then** at least three first stops can be
   chosen, and all stops and trails up to the hideout are visible, but no rewards.
2. **Given** a chosen stop, **When** the player looks ahead, **Then** the stops that can still be reached
   stand out from those that cannot.
3. **Given** two different first stops, **When** their trails are compared, **Then** they differ in the
   number of battles, wanted gangs, towns and camps.

---

### User Story 2 - Different stops for different needs (Priority: P1)

| Stop | What happens | What the player gets |
|------|--------------|----------------------|
| **Skirmish** | Battle of 8 waves | One of two unlocks |
| **Wanted gang** | A much harder battle of 15 waves with a boss | One of two unlocks, gold, and a **buff**: one random tower type is stronger for the rest of the run |
| **Town** | A shop, no battle | Buys any of three offers with gold from the vault |
| **Camp** | A rest, no battle | Either gold for the vault, or a bonus for the rest of the run |
| **Mystery** | Unknown until the player arrives | An event with a choice, or sometimes a battle |
| **Hideout** | Battle of 15 waves with the gang leader | The run is won |

The vault is both the life of the run and the money in town. Buying a strong unlock makes the next
battles easier and the vault emptier.

**Why this priority**: Trails only matter if the stops on them differ.

**Independent Test**: Visit each kind of stop once and compare what it offers.

**Acceptance Scenarios**:

1. **Given** a town and $700 in the vault, **When** the player buys an offer for $200, **Then** it is
   unlocked, the vault holds $500, and they can buy more or ride on.
2. **Given** an offer that costs as much as the vault holds or more, **When** the player looks at it,
   **Then** it cannot be bought, as an empty vault would end the run.
3. **Given** a camp, **When** the player arrives, **Then** they choose exactly one of its two offers.
4. **Given** a mystery stop, **When** the player selects it before arriving, **Then** they see only that
   it is a mystery.
5. **Given** a won battle, **When** the reward is shown, **Then** the player picks exactly one of two
   options that they had not seen before.
6. **Given** a beaten wanted gang, **When** the battle ends, **Then** the player is told which tower type
   got which buff, and it counts in every later battle of the run.
7. **Given** an event, **When** the player chooses, **Then** its gains and costs were shown before.

### Edge Cases

- **The player closes the game in a town, at a camp or during an event**: the run continues at the same
  stop, with the same offers and everything already bought.
- **Everything a stop offers is already unlocked**: it offers something else or gold.
- **A run saved before this feature**: the player is told that it no longer fits, and a new run starts.
- **A small upright phone**: the overworld can be scrolled along the way, and it opens at the player's
  place. Stops stay large enough to tap.

## Requirements *(mandatory)*

- **FR-001**: Every trail MUST have 15 stops, including the hideout.
- **FR-002**: The overworld MUST have up to 5 lanes. Trails MUST lead only to the same or a neighbouring
  lane of the next row and MUST NOT cross.
- **FR-003**: Each stop before the last row MUST lead to one to three stops. At least three different
  first stops MUST exist.
- **FR-004**: Every trail MUST contain 8 to 10 battles, including the hideout and without counting
  battles behind mystery stops. No more than two stops without a battle may follow each other.
- **FR-005**: The first row MUST consist of skirmishes, and the row before the hideout of towns. Wanted
  gangs MUST NOT appear in the first three rows. *(Two until `009-separate-money`, where more than a third of
  all losses of the trained player happened at the third stop.)*
- **FR-006**: Two towns, two camps or two wanted gangs MUST NOT follow each other directly on a trail.
- **FR-007**: FR-009 and FR-021 of `003-overworld` MUST still hold on every trail: enough upgrades before
  the hideout, and no armour before there can be an answer to it. Purchases in town and mystery stops do
  not count as guaranteed.
- **FR-008**: Towns MUST sell three offers for vault gold. No purchase may empty the vault.
- **FR-009**: Camps MUST offer a choice between gold for the vault and a bonus.
- **FR-010**: There MUST be at least six events, each with at least two choices.
- **FR-011**: Battles MUST become harder with every row.
- **FR-012**: The same starting number MUST create the same overworld, including what mystery stops hide.
- **FR-014**: The overworld MUST show the kind of each stop, its waves and its outlaws, but MUST NOT show
  what the player can get there. This replaces the reward in FR-004 of `003-overworld`.
- **FR-015**: After every battle except the last, the player MUST be able to pick one of two different
  options, even if upgrades offered there are already unlocked. Camps offer two options as well, events two
  or more, and towns sell up to three.
- **FR-016**: Outlaws of a wanted gang MUST have clearly more health than in a skirmish at the same stop when the
  battle begins, and all outlaws of its last wave together more than those of the last wave of a skirmish,
  without paying more. Their number MUST NOT grow for this.
- **FR-017**: Beating a wanted gang MUST give one random tower type a buff for the rest of the run: more
  damage, more range or faster shots. For towers that slow, more damage means slowing for longer. Only types
  that the player can already use count, and the base towers only while nothing else is unlocked. Several
  buffs of a type add up.
- **FR-018**: The stats in the battle panel MUST include the buffs.
- **FR-019**: During every battle, outlaws MUST become tougher without paying more.
- **FR-020**: The overworld MUST run from left to right on all screens, upright and in landscape.
- **FR-021**: From the fourth stop on, bounties MUST shrink with every wave of a battle, so that money stays
  scarce until the end. The first three stops stay as they are.
- **FR-022**: From the fifth stop on, all outlaws MUST have more health at every further stop, and wanted
  bosses even more. The number of outlaws MUST NOT grow for this, as each of them pays a bounty.
- **FR-023**: One miniboss each MUST ride in with waves 5 and 10 of every wanted gang. He MUST be announced, and
  be tougher than a brute and weaker than the gang's boss, who still comes in the last wave.
- **FR-024**: Which gang the player meets MUST NOT decide a battle. Outside the hideout, doctors and
  stagecoaches MUST NOT come before wave 6, as nobody can afford enough towers for them earlier, least of all
  together with the first miniboss.
- **FR-025**: No more than two skirmishes may follow each other on a trail. Where a trail splits, it MUST lead to
  at least two kinds of stops, except before the last towns. Battles to which a split leads MUST be on different
  maps, and against different gangs where possible.
- **FR-026**: The overworld MUST show every gang with a picture of its own, and the ground of the map on which a
  skirmish takes place.
- **FR-027**: During every battle, the player MUST see all buffs of the run as icons with their tower and how often
  they have them, and on the map which towers they improve. The overworld, the gunsmith and the report after a
  battle MUST show the same icons. *(Added at the owner's request on 2026-12-24: "I wanna have some icons for the
  permanent buffs and see them on each map".)*
- **FR-029**: The last waves of skirmishes MUST be tougher than FR-019 alone makes them, a little at the first
  stops and more at later ones, and the last waves of wanted gangs weaker, also their bosses. The first half of
  a battle MUST stay nearly the same.
- **FR-030**: Before their first stop, new players MUST see on one short page with a picture what the game is about.
  On the overworld, they MUST be able to read at any time how it works, on no more than four such pages, and to leave
  on every page. The first page MUST NOT come up by itself again once somebody has read it, or has a run under way.
  *(Changed on 2026-12-26: Until then, all four pages came before the first stop. Now the
  practice battle of `011-guided-battle` explains the controls.)*
- **FR-031**: A won run MUST end with a celebration instead of the report of the battle: a party with fireworks, the
  towers of the last battle and the leader behind bars, and then every boss that was caught in the run, a rank and
  up to three stars: three if no gold was stolen during the whole run, two for at most $350 and one for at most
  $750. Refilling the vault does not count. *(Owner's request on 2026-12-26. Until then, the stars were for
  winning, gold left in the vault and beaten wanted gangs.)* A missed star MUST say what it needs. Players
  who prefer less motion see a still picture. *(Changed at the owner's request on 2026-12-26: "We can do the
  fireworks in the end infinitely and add a button continue which shows the stats page.")* The party MUST go on until
  the next run, and nothing may cover it until the player continues to the numbers of FR-032, where it is also said
  what each star was for.
- **FR-032**: At the end of every run with at least one battle, won or lost, the player MUST see how many outlaws they
  stopped, the cash they earned, the gold that was stolen, how many battles went without a loss, and which tower
  type caused the most damage. Runs that were saved before this existed MUST go on, and count from then on.
- **FR-013**: Kinds of stops, prices, events and their frequency MUST be changeable without changing code.

## Success Criteria *(mandatory)*

- **SC-001**: In 100 created overworlds, every trail fulfils FR-001 to FR-007.
- **SC-002**: In at least 90 of them, two trails differ by two or more battles or wanted gangs.
- **SC-003**: A won run takes about 65 minutes at 1x speed, including choosing and building.
- **SC-004**: The share of won runs is as in SC-002 of `009-separate-money`, no single line of
  upgrades wins at the hideout, and no kind of stop is always the best choice.
- **SC-005**: After two runs, the owner says that they planned several stops ahead.

## Assumptions

- "Similar to Slay the Spire" means the shape of the map and the kinds of stops, not cards, relics or
  several acts.
- Cash still does not carry over between battles. The vault is the only money outside of battles, so no
  new currency is needed.
- FR-001 to FR-003 of `003-overworld` are replaced by FR-001 to FR-004 here, and SC-002 of
  `006-longer-battles` by SC-003.
- An event may include a bet. Its chance is shown, and its result is fixed when the overworld is created,
  so that closing the game does not change it.

## Out of Scope

- Several frontiers in one run
- Anything that remains after a run
