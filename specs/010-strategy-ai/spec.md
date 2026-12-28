# Feature Specification: An AI That Shows Which Strategies Win

**Feature Directory**: `specs/010-strategy-ai`

**Created**: 2026-12-25

**Status**: Approved by the owner on 2026-12-25, including the stop after three nights without success (SC-001)

**Input**: "The win rates from the reinforcement learning are probably understated. Maybe it would be worth to
change the approach and run some deep training combined about how every action impacts the win probability in the
end. The overworld actions impact the in game, i.e. if you choose to upgrade various towers." And: "Important is
understanding the good strategies to be able to fine tune further. No problem if that runs over night."

The current AI has two halves that know nothing of each other. The battle half learns to lose little gold, not to
win the run, and plays the same way whatever the run looks like. The route half adds up values, so it cannot learn
that an upgrade and a buff for it are worth more together. A test on 2026-12-25 showed how much that costs: it won
50 of 70 runs, and 67 of the same 70 with the best of up to eight ways to play each battle. That is hindsight, so
good play lies somewhere in between.

This feature replaces both halves with **one player that judges every action by the chance of winning the run**, and
adds what the owner needs it for: a **strategy report** that says what wins, why, and what looks too strong or too
weak. It is a tool for balancing. Nothing in the published game changes.

**Builds on and changes**: SC-002 of `009-separate-money` (which player the win rate is measured with)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Understand what wins (Priority: P1)

The owner opens one page and sees which strategies win, which upgrades carry them, and what stands out. They can
decide what to tune next without reading code or tables of raw numbers.

| Part of the report | Question it answers |
|---|---|
| **What stands out** | What is too strong, never worth it, or the only way to win? The most important findings first |
| **Strategies** | Which different ways to win exist, how often does each win, and what does it need? |
| **Upgrades, buffs and bonuses** | How much does each one change the chance of winning, early and late in a run? |
| **Combinations** | Which are worth more together than alone, and which get in each other's way? |
| **Route** | When is a wanted gang worth the risk? Town or camp? What are nuggets best spent on? |
| **Battles** | What is built first? When is saving, training or a new tower better? Does the interest matter? |
| **Turning points** | Which decisions cost the most when they are wrong, and at which stops are runs lost? |
| **Example runs** | A few complete runs, step by step, with the chance of winning after every decision |

**Why this priority**: This is what the owner asked for. The AI is only the means.

**Independent Test**: Create the report with the current AI. It is less reliable, but complete.

**Acceptance Scenarios**:

1. **Given** a finished report, **When** the owner opens it, **Then** the first screen names the most important
   findings in plain sentences, each with its number and how certain it is.
2. **Given** an upgrade, **When** the owner looks it up, **Then** they see what it adds to the chance of winning
   compared with the other choices at the same moment, and with what it works best.
3. **Given** the Powder keg with the values from before 2026-12-25, **When** a report is created, **Then** it stands
   out as too strong.
4. **Given** an example run, **When** the owner follows it, **Then** they see for every important decision what else
   was possible and how much worse it would have been.

### User Story 2 - One player for the whole run (Priority: P1)

For every decision, the AI asks the same question: how likely is it to win the run after this? It asks it for a
tower in wave 3 just as for a reward, a purchase in town or the next stop. So it can lose a little gold on purpose,
build around the buffs it has, and choose rewards for the towers it wants.

**Why this priority**: Findings about strategies are only as good as the player they come from.

**Independent Test**: Let the current and the new AI play the same runs, none of which were used for training.

**Acceptance Scenarios**:

1. **Given** the same 1,000 runs, **When** both have played them, **Then** the new one wins clearly more.
2. **Given** two runs that differ only in a buff for one tower type, **When** the AI plays the next battle, **Then**
   its purchases can differ.
3. **Given** a nearly empty and a full vault, **When** a wanted gang and a camp are reachable, **Then** its choice
   can differ.
4. **Given** a battle, **When** the AI plays it, **Then** it knows only what a player can see at that moment, and has
   only one try.

### User Story 3 - Try out a change (Priority: P2)

The owner has an idea, such as "Nitro does 10 percent more damage". They want to know what it does to the win rate
and to the strategies before they play or publish it.

**Why this priority**: This turns the report into tuning. Without it, every idea needs another night.

**Independent Test**: Try out a change and compare the answer with a full training afterwards.

**Acceptance Scenarios**:

1. **Given** a trained AI and a changed value, **When** the owner tries it out, **Then** they get the win rate before
   and after on the same runs, and which upgrades gained or lost.
2. **Given** a change that makes other strategies better, **When** the AI has not trained with it yet, **Then** the
   answer says that it is provisional.
3. **Given** a change that is only tried out, **When** it is over, **Then** the values of the game are as before.

### User Story 4 - Train over night (Priority: P2)

The owner starts one command in the evening and finds the report in the morning.

**Independent Test**: Start it, interrupt it, start it again, and look at the result the next day.

**Acceptance Scenarios**:

1. **Given** the PC, **When** the training is started with a duration, **Then** it ends on time and creates the
   report without help.
2. **Given** a training that was interrupted, **When** it is started again, **Then** it goes on from the last saved
   state and loses at most 10 minutes.
3. **Given** a night that did not make the AI better, **When** it ends, **Then** the better, older state is kept, and
   the report says so.

### Edge Cases

- **The game changed after the training**: the report and every answer say which version of the game the AI knows.
- **The AI finds a loophole**, such as a mistake in a rule: this is a finding and comes first in the report. The AI
  is not kept from using it until the owner has decided.
- **Too few runs for a statement**: the report says that it does not know, instead of naming a number.
- **Something is only taken in good runs**, such as an upgrade late in a run: FR-007 keeps it from looking strong
  just because of that.
- **The new AI does not become better than the current one**: see SC-001.

## Requirements *(mandatory)*

### The player

- **FR-001**: One single estimate of the chance of winning the run MUST decide all actions: stops, rewards, towns,
  events, and in battle building, upgrading, training, selling, saving and starting a wave.
- **FR-002**: The estimate MUST take everything into account that a player can see: vault, nuggets, unlocks, buffs,
  bonuses, the way ahead, and in battle the map, towers, cash and wave.
- **FR-003**: The AI MUST NOT know what a player cannot see: what a mystery hides, how a bet ends, or which waves come
  after the next one. *(The current AI uses the share of armour and bosses in all waves still to come, although
  SC-002 of 009 says otherwise.)*
- **FR-004**: It MUST learn only from the results of its own runs, not from rules about good strategies, so that it
  can also find ones that nobody expects.
- **FR-005**: The same AI MUST play the same run in the same way every time.

### The report

- **FR-006**: The report MUST contain all parts of the table in User Story 1, on one page that also works on a phone,
  with the names used in the game and without terms from machine learning.
- **FR-007**: What something is worth MUST be measured by changing only this in runs that are otherwise the same.
  Comparing runs that had it with runs that did not is NOT allowed, as runs that end early never get that far.
- **FR-008**: Every number MUST show how certain it is and how many runs it comes from. What is only an estimate of
  the AI MUST be marked, and the findings under "What stands out" MUST be confirmed by complete runs.
- **FR-009**: The report MUST show how good the AI is, and compare it with the current one on the same runs.
- **FR-010**: The report MUST work with any AI player, so that it is useful before the new one is finished.
- **FR-011**: The report MUST name what to look at, but no change to the game may happen by itself. The owner decides.

### Trying out and training

- **FR-012**: A change of game values MUST be possible to try out without changing the game's files.
- **FR-013**: Training MUST use at most 10 of the 12 threads of the PC, work without a connection, and send nothing
  anywhere.
- **FR-014**: The current AI MUST stay until the new one has met SC-001. After that it is removed, together with
  what only it needs.
- **FR-015**: The published game MUST NOT become larger or slower through this feature.

## Success Criteria *(mandatory)*

- **SC-001**: On 1,000 runs that no training used, the new AI wins at least 10 percentage points more than the current
  one. If it does not after three nights, the work on it stops, the current one stays, and the owner decides with the
  results how to go on. The report stays in any case.
- **SC-002**: The estimate can be trusted: of the situations it gives about 70 percent, 65 to 75 percent are won, and
  the same holds for the other tenths with enough cases.
- **SC-003**: The report finds what is known: the Powder keg with its old values, and another upgrade that was made
  30 percent stronger for this test, both come up under "What stands out".
- **SC-004**: Two reports from different runs with the same AI name the same three strongest and three weakest
  upgrades, or say that they are too close to tell.
- **SC-005**: One night of at most 10 hours is enough for training and report. Trying out a change takes at most 15
  minutes.
- **SC-006**: After reading the report, the owner can name the strongest strategies and what makes them strong, and
  has at least one idea what to tune.

## Assumptions

- The PC has no graphics card that helps with the training. It now plays about 15,000 runs per hour, thus over
  100,000 in a night. The estimate therefore has to be small.
- A better AI wins more than 75 percent. That does not mean that the game became easier. **The difficulty stays as it
  is**, and the target in SC-002 of 009 is set anew with the owner once the new AI is ready, from how the game feels to
  them.
- The AI shows what is possible for a very good player. Something that needs perfect timing can be strong for it and
  weak for people, so the owner's own runs still count more.
- The report is a page on the PC. Nobody else sees it unless the owner shares it.
- The work happens in this order, and each step is useful by itself: first the report with the current AI, then a
  short training as proof that the new approach learns, then the nights.

## Out of Scope

- Changing the balance. That follows from the report and is decided separately.
- Changing game values automatically until a target is reached. The existing script for this stays, and uses the
  better AI.
- An AI in the published game, such as hints or a computer opponent
- Learning from the runs of real players, as the game sends no data anywhere
