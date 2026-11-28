# Working on this repository

This project is **spec-driven**. Read [specs/README.md](specs/README.md) and [specs/000-constitution.md](specs/000-constitution.md) before changing anything.

## Rules

1. **Spec first.** Any change in behavior starts with a change to a `specs/NNN-*/spec.md`: add or edit a numbered requirement (`### SIM-019 ...`) with its status line. Never change behavior that no requirement describes.
2. **Never renumber.** Requirement IDs are permanent. Retire a requirement with `Status: Retired` instead of deleting it.
3. **Tests name requirements.** Every test title starts with the requirement IDs it verifies, for example `test('SIM-007 run time ...')`. A requirement marked `Implemented` with `Verification: test` must be named in a test.
4. **Status moves with the code.** Set a requirement to `Implemented` in the same change that implements it, and not before its test passes.
5. **Comment where rules live.** Put the requirement ID in a short comment next to the code that implements it (`// SIM-006`).
6. **Keep the constitution.** If a change conflicts with `specs/000-constitution.md`, stop and raise it instead of working around it.
7. **Label placeholders.** Any number not calibrated against a cited source is a placeholder and must be described as one.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Runs engine tests and the spec traceability check (Node 20 or later, no dependencies) |
| `npm run build` | Rebuilds `prototype/index.html` from `prototype/src/` |
| `npm run check` | Verifies the built prototype is up to date, then runs the tests (what CI runs) |

## Layout

| Path | Contents |
| --- | --- |
| `specs/` | Constitution, feature specs, plans, tasks, templates |
| `prototype/src/engine.js` | Simulation engine (pure, deterministic, no DOM) |
| `prototype/src/app.html` | Prototype user interface; the engine is inlined at `/*ENGINE*/` |
| `prototype/index.html` | Built single-file prototype. Do not edit by hand |
| `tests/` | `node:test` tests, named by requirement ID |
| `docs/` | Design background and data sources |
