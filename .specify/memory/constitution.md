# Frontier Defense Constitution

Frontier Defense is a wild west tower defense game, played in the browser on phones and desktop
computers. It is a hobby project, made to be fun to play and to share with friends.

## Core Principles

### I. Specs Approved Before Code

- Every feature MUST have a written spec with acceptance scenarios before implementation starts.
- The project owner MUST explicitly approve the spec. Silence is not approval.
- If implementation shows that a spec has to change, the change MUST be approved before work on
  the affected part continues.

**Rationale**: The owner decides what the game is. Correcting a spec is cheaper than correcting
code.

### II. Test-First Game Rules

- Game rules (damage, targeting, movement along paths, waves, economy, win and loss) MUST be
  written test-first: failing test, then implementation, then refactoring.
- A bug in a game rule MUST be reproduced by a failing test before it is fixed.
- Visuals, sound and game feel MUST be checked by playing the game. They do not need automated
  tests.

**Rationale**: Rules interact in ways that are hard to spot by playing, and balancing changes them
often. Automated tests for look and feel cost more than they return.

### III. Simulation Apart from Rendering

- The simulation MUST run without a window, graphics or sound.
- The simulation MUST NOT depend on rendering, input or audio code. Those layers read its state and
  send it player commands.
- The simulation MUST advance in fixed time steps, and all randomness MUST come from a seeded
  source. The same seed and commands MUST give the same result.

**Rationale**: This makes test-first rules practical, bugs reproducible, and features such as
fast-forward safe.

### IV. Content as Data

- Towers, enemies, waves and maps MUST be defined in data files, including all balancing values.
- Changing a balancing value, or adding content that uses existing behaviour, MUST NOT require a
  code change. New kinds of behaviour MAY require code.
- Data files MUST be validated when loaded. An error MUST name the file and the faulty entry.

**Rationale**: A tower defense game lives on tuning, so tuning has to be quick and safe.

### V. Smooth Performance

- The game MUST hold 60 frames per second at normal speed during the largest wave it contains,
  measured on the owner's development PC and on the owner's iPhone.
- A feature that affects the number of entities, rendering or the simulation loop MUST be measured
  against this target before it counts as done.
- Optimisations beyond the target MUST be backed by a measurement that shows the need.

**Rationale**: Stutter during a big wave spoils the best moments, but guessing at optimisations
adds complexity for nothing.

### VI. Simplicity First

- Only what the current approved spec needs MUST be built. Speculative features and abstractions
  are not allowed.
- Each new dependency MUST be justified in the plan, including why existing tools are not enough.
  The game engine or framework is subject to the same rule.
- When two designs meet the spec, the simpler one MUST be chosen.

**Rationale**: A hobby project survives only while it stays small enough to enjoy working on.

## Scope and Constraints

- **Platform**: The game MUST be a web game that is fully playable by touch on phones and by mouse
  on desktop computers. Each plan MUST name the browsers and the smallest screen it supports.
  Native apps are out of scope until the owner approves an amendment.
- **Offline**: After the first visit, the game MUST be fully playable offline. It MUST NOT need a
  server beyond the hosting of static files. Accounts and telemetry are out of scope.
- **Sharing**: A friend MUST be able to play by opening a link, without installing anything. The
  game MUST also be startable from a phone's home screen.
- **Assets**: Third-party art, sound and fonts MUST have a licence that allows sharing them with the
  game. Source and licence MUST be recorded in the repository.

## Development Workflow

1. **Specify**: Write the spec, clarify open points and get the owner's approval.
2. **Plan**: Choose the technical approach and pass the Constitution Check. Any deviation MUST be
   recorded under Complexity Tracking with the simpler alternative that was rejected.
3. **Implement**: Work in small slices that each leave the game playable, following Principle II for
   game rules.
4. **Verify**: A feature is done when all automated tests pass, its acceptance scenarios have been
   checked in the running game, and Principle V has been measured where it applies. Features that
   affect display or input MUST be checked on a phone and on a desktop computer.

The main branch MUST always start and be playable once the first playable version exists.

## Governance

- This constitution takes precedence over other project practices and documents.
- **Amendments**: Changes MUST be approved by the project owner and state their reason and their
  effect on existing specs and plans.
- **Versioning**: Versions follow semantic versioning. MAJOR removes or redefines a principle, MINOR
  adds or materially expands guidance, and PATCH clarifies wording.
- **Compliance**: Every plan MUST pass the Constitution Check before research and again after
  design. Every review MUST check the change against these principles.

**Version**: 2.0.0 | **Ratified**: 2026-12-23 | **Last Amended**: 2026-12-23
