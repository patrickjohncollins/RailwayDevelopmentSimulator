# Working on this repository

This project is **spec-driven**. Read [specs/README.md](specs/README.md) and [specs/000-constitution.md](specs/000-constitution.md) before changing anything.

## Rules

1. **Spec first.** Any change in behavior starts with a change to a `specs/NNN-*/spec.md`: add or edit a numbered requirement (`### SIM-019 ...`) with its status line. Never change behavior that no requirement describes.
2. **Never renumber.** Requirement IDs are permanent. Retire a requirement with `Status: Retired` instead of deleting it.
3. **Tests name requirements.** Every test title starts with the requirement IDs it verifies, for example `test('SIM-007 run time ...')`. A requirement marked `Implemented` with `Verification: test` must be named in a test.
4. **Status moves with the code.** Set a requirement to `Implemented` in the same change that implements it, and not before its test passes.
5. **Comment where rules live.** Put the requirement ID in a short comment next to the code that implements it (`// SIM-006`).
6. **Keep the constitution.** If a change conflicts with `specs/000-constitution.md`, stop and raise it instead of working around it.
7. **Erasable TypeScript only.** Engine code must run under Node's type stripping: no enums, namespaces or parameter properties (`erasableSyntaxOnly` enforces this).
8. **Label placeholders.** Any number not calibrated against a cited source is a placeholder and must be described as one.
9. **Log decisions.** A change that chooses between real options (a technology, a model approach, a data source, a licence, hosting, a workflow) adds a record to `docs/decisions/` in the same pull request, or updates an existing one, then runs `npm run decisions` (DEC-006). Mark a reversed decision `Superseded`; never delete or renumber a record.
10. **Don't babysit docs pull requests.** A pull request that changes only specs and documentation (Markdown anywhere, or images and text under `specs/`, `docs/` or `knowledge/`) merges itself once CI passes (DEC-007). Open it ready for review and move on: don't watch CI and don't merge it yourself. Code pull requests, and changes to `AGENTS.md`, `CLAUDE.md`, the constitution or `.github/`, wait for Patrick. Keep docs and code in separate pull requests when you can, since one code file holds the whole pull request for review. Label a docs pull request `no-auto-merge` to hold it.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs dependencies (Node 22.18 or later) |
| `npm test` | Runs engine tests and the spec traceability check. Node runs the TypeScript directly |
| `npm run typecheck` | Type-checks the packages with `tsc` |
| `npm run build` | Rebuilds `prototype/index.html` from `prototype/src/` |
| `npm run data` | Downloads the latest published Colorado data release into `apps/web/public/data` |
| `npm run dev` | Runs the web app with Vite at http://localhost:5173 (needs `npm run data` first) |
| `npm run build:web` | Builds the web app into `apps/web/dist` |
| `npm run decisions` | Regenerates the decision log index and map in `docs/decisions/` from its records |
| `npm run check` | Type-checks, verifies the built prototype and decision map are up to date, builds the web app, then runs the tests (what CI runs) |

## Layout

| Path | Contents |
| --- | --- |
| `specs/` | Constitution, feature specs, plans, tasks, templates |
| `packages/engine/` | Simulation engine package in TypeScript (pure, deterministic, no DOM). Region data is an input; Colorado lives in `src/regions/colorado.ts` |
| `apps/web/` | Web app: Vite, React and MapLibre. `src/lib/` holds DOM-free helpers that the tests import; `public/fonts/` holds self-hosted map fonts |
| `prototype/src/app.html` | Prototype user interface; the build strips the engine's types and inlines it at `/*ENGINE*/` |
| `prototype/index.html` | Built single-file prototype. Do not edit by hand |
| `tests/` | `node:test` tests, named by requirement ID; `fixtures/prototype-golden.json` holds results from the original JavaScript engine |
| `data/` | OpenStreetMap converter, curated region inputs, and how the data build runs (GitHub Actions) |
| `docs/` | Design background and data sources; `docs/decisions/` holds the decision log (spec 010) and its generated map |
| `knowledge/` | Knowledge base articles shown in the app (spec 009): cited Markdown, CC BY-SA 4.0, guide in `knowledge/README.md` |
