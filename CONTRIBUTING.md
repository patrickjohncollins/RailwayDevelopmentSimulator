# Contributing

Thank you for helping. This project is spec-driven: we agree on what the simulator should do, in writing, before we build it.

## Ways to help

- **Discuss a spec.** Open an issue about any requirement, or comment on a pull request that changes one. Questions about costs, ridership and real-world projects are especially welcome.
- **Calibrate parameters.** Most numbers in [specs/001-simulation-engine/spec.md](specs/001-simulation-engine/spec.md) are placeholders. Cited cost or ridership figures for real lines help a lot (SIM-017).
- **Propose a feature.** Copy [specs/_templates/spec.md](specs/_templates/spec.md) to a new `specs/NNN-name/spec.md` with `Status: Draft` and open a pull request.
- **Build an accepted requirement.** Pick a requirement marked `Accepted`, write a failing test that names its ID, then implement it.

## Pull request checklist

- [ ] The behavior change is described by a requirement in a spec (or the PR only makes code match an existing requirement).
- [ ] Tests name the requirement IDs they verify.
- [ ] Requirement statuses are updated.
- [ ] `npm run check` passes.
- [ ] Data sources and licences are recorded in `docs/data-sources.md` if you added data.

## Licences

By contributing you agree that your code is licensed under AGPL-3.0, parameter tables and documentation under CC BY 4.0, and sample proposals under CC BY-SA 4.0. OpenStreetMap-derived data remains under the ODbL.
