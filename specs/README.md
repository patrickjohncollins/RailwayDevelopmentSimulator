# Specifications

This project is spec-driven. The specs in this folder are the source of truth for what the simulator does. Code and tests follow the specs, not the other way round.

## Layout

| Path | What it holds |
| --- | --- |
| `000-constitution.md` | Principles every spec and change must respect |
| `NNN-feature-name/spec.md` | What a feature must do: numbered, testable requirements |
| `NNN-feature-name/plan.md` | How we will build it (optional until the spec is Accepted) |
| `NNN-feature-name/tasks.md` | Ordered work items that implement the plan (optional) |
| `_templates/` | Starting points for new specs, plans and task lists |

## Requirement format

Each requirement is a level-3 heading with a stable ID, followed by one status line:

```markdown
### SIM-004 Climb and grade
Status: Implemented · Verification: test

The engine SHALL compute ...
```

- **ID:** a prefix per spec (`SIM`, `MAP`, `SHR`, `DATA`, `WEB`, `SVC`, `CAL`, `UI`, `KB`, `DEC`, `WLD`, `NET`) and a three-digit number. IDs are never reused or renumbered. A retired requirement keeps its ID with `Status: Retired`.
- **Status:** `Draft` (being discussed), `Accepted` (agreed, not built), `Implemented` (built and verified), or `Retired`.
- **Verification:** `test` (an automated test names the ID), `manual` (a human check described in the requirement), or `review` (checked in code review, for example a licensing rule).
- Use SHALL for a requirement and SHOULD for a recommendation. Give numbers and units wherever a number exists.

## Traceability

`tests/traceability.test.mjs` enforces the link between specs and tests:

- every requirement ID is unique and well formed;
- every requirement marked `Implemented` with `Verification: test` is named in at least one test under `tests/`;
- every requirement ID named in a test exists in a spec.

## Workflow for a change

1. **Specify.** Open an issue or pull request that adds or edits requirements in a `spec.md`, marked `Draft`. Discuss there.
2. **Accept.** When maintainers agree, the status becomes `Accepted`. Larger features add a `plan.md` and `tasks.md`.
3. **Test.** Write tests that name the requirement IDs, and watch them fail.
4. **Build.** Implement until the tests pass. Reference the IDs in code comments where the rule lives.
5. **Close.** Set the status to `Implemented` in the same pull request as the code.

A pull request that changes behavior without changing a spec should be sent back, unless it fixes code to match an existing requirement.
