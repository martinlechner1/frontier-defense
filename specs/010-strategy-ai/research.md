# Research: An AI That Shows Which Strategies Win

Measured on 2026-12-25 on the owner's PC.

## 1. How can one purchase be judged by a run that ends 40 minutes later?

- **Decision**: Copy the situation, try several options, play each to its end, and compare.
- **Measured**: 384 battles were copied at a random moment and played on twice. Both copies always ended with the
  same vault, cash and time. A copy takes about 2 microseconds, playing to the end 112 milliseconds.
- **Measured**: In 109 of 352 situations (31 percent), up to six different purchases led to different amounts of gold in
  the end. In the others, the battle was already won or lost. So situations have to be chosen.
- **Rejected**: Only learning from whole runs. One purchase of about 260 in a run hardly changes the result, and tens
  of thousands of runs would be needed to see it.

## 2. What does the AI learn?

- **Decision**: The chance of winning in a situation. The AI looks at the situation after each option and takes the best
  one. This is the idea behind TD-Gammon, which taught itself backgammon with a network of similar size.
- **Rationale**: The report needs exactly this number. The possible actions differ from situation to situation, which is
  no problem if only situations are judged.
- **Rejected**: Learning the actions directly, as with PPO. It needs more runs, and says less about why.
- **Rejected**: Planning by simulating the next wave before each purchase. It would play better, but in a way that no
  person can, so its strategies would say less about the game.
- **Rejected**: Improving the current two halves. They cannot see how things work together, whatever the numbers.

## 3. How does the network see towers?

- **Decision**: Each tower goes through the same small layer: type, level, buffs, how much of the trail it reaches and
  where. The results are added up and join the rest: about 140 numbers in, layers with 64 and 32, about 14,000 weights.
- **Rationale**: The number and order of towers do not matter, and what it learns on one spot helps on all others. If
  the option changes one tower, only its part is calculated anew.
- **Measured**: One estimate takes 76 microseconds without that shortcut, while 9 other threads were busy. That is
  too slow for about 40 options at about 150 moments per battle, so the shortcut is needed. The aim is no more time
  per battle than today (160 milliseconds).

## 4. A library for neural networks?

- **Decision**: Our own, about 200 lines, checked in tests against slopes that were calculated numerically.
- **Measured**: One learning step takes about 0.2 milliseconds per example (0.12 for the largest layer), so one thread
  learns from about 5,000 examples per second, more than nine threads produce.
- **Rejected**: PyTorch would be faster at learning, but needs a second language, a large installation and a bridge to
  the game. TensorFlow.js adds a large dependency for something that is not the bottleneck.

## 5. What is an upgrade worth?

- **Decision**: Pairs of runs that are the same up to one moment and differ only in this one thing.
- **Rationale**: On 2026-12-25, runs with the Powder keg won 64 percent and runs without it 0. That does not show its
  strength, as runs that end early never get that far.
- **Decision**: The other choice is one that is possible at the same moment, not "nothing". The owner wants to know what
  to pick, and an additional upgrade is nearly always better than none.
- **Known limit**: After the change, the AI plays on in the way it knows. What it uses badly looks weak. The report
  therefore marks what the AI hardly ever used in training.

## 6. What may the AI know?

- **Decision**: What is on the screen: everything on the overworld, also gangs and maps of stops ahead, and in battle
  only the next wave. A test hides everything else and expects the same numbers.
- **Found**: The current AI knows how armour and bosses are spread over all waves still to come.

## 7. Which form does the report have?

- **Decision**: One HTML file with everything in it, opened from `reports/`. Next to it are the numbers as JSON, so that
  two reports can be compared.
- **Rejected**: A page in the published game, as it would become larger (FR-015).

## Going on after new maps (2026-12-27)

- **Decision**: What was learned is kept when the game gets more maps, gangs or towers. The state now holds the
  names of all inputs. Known inputs keep their weights, and a new one begins as the average of its kind, for
  example of all maps.
- **Reason**: Without any training on the five new maps, the AI won 77.0% of 400 runs (±4.1), against 68.5% for the
  current AI. Starting again would have cost 17 hours to get there.
- **Decision**: About a third of the practice runs that begin in the middle follow one random line of towers, with
  most buffs for it. **Reason**: The report showed that the AI depends on Marksman although the game does not. A plan
  such as Shotgun Pete with buffs only pays off after many decisions, so the AI hardly ever saw what it is worth.
  Whether it was this or the longer training that helped was not tested.
- **Result** after ten more hours (288,000 runs): 90.7% of 1,000 runs won (±1.8), against 66.6% (±2.9) for the
  current AI, with all 13 maps.

## Is Marksman too strong? (2026-12-27)

200 runs for each case. Forbidden upgrades never got into a run.

| Runs won | New AI | Current AI |
|---|---|---|
| Everything allowed | 92% | 69% |
| Without Marksman | 31% | 64% |
| Without Lasso cowboy | 85% | 12% |
| Without Shotgun Pete | 90% | 45% |
| Without Powder keg | 51% | 4% |
| Without Nitro | 92% | 69% |
| Of the three, only Marksman | 82% | 9% |
| Of the three, only Lasso cowboy | 28% | 37% |
| Of the three, only Shotgun Pete | 0% | 11% |

- Without Marksman, the new AI wins 36% of its final battles. When the current AI fights the same ones, it wins 60%.
  So a good part of the loss is a gap in the new AI, not in the game.
- Still open: no AI has practised without Marksman. Only a copy trained that way shows how good such a run can be.

## New values for the towers (2026-12-28)

- **Decision** (owner): Marksman, Buffalo hunter, Powder keg and Fire wagon get weaker, Nitro, Tunnel blaster and the
  armour of the last boss stronger.
- **Kept at 6**: the armour of armoured outlaws and Iron Ike. With 8, the Gunslinger would do less than 40% of his
  damage to them (FR-006 of 006).
- **Moved**: one spot on Gold Mine and two on Comanche Camp. With the shorter range of the Marksman, they would
  otherwise have been better than a long pass (FR-003 of 005).

200 runs for each case, before any training on the new values:

| Runs won | Old values | New values |
|---|---|---|
| New AI | 88% | 86% |
| New AI without Powder keg | 45% | 62% |
| Current AI | 71% | 51% |

After ten more hours of training on the new values, 1,000 runs: new AI 89.9% (±1.9), current AI 49.4% (±3.1).
Forbidden upgrades with the trained AI, 400 runs for each case. The old values are from 200 runs on 2026-12-27.

| New AI, runs won | Old values | New values |
|---|---|---|
| Everything allowed | 92% | 93% |
| Without Powder keg | 51% | 84% |
| Without Nitro | 92% | 86% |
| Without Lasso cowboy | 85% | 86% |
| Without Shotgun Pete | 90% | 87% |
| Without Marksman (and so without Buffalo hunter) | 31% | 54% |
| Without Buffalo hunter only | 79% (150 runs) | 75% |

- Powder keg is no longer a must. Nitro now does as much damage as Powder keg (20% each), before it was not needed.
- Marksman is still the upgrade the new AI needs most. The current AI wins 51% with and without it, so a part of this
  is a habit of the new AI.
- Hardly used: Tunnel blaster (0.3% of the damage), Double barrel and Bounty hunter (close to 0%).
