# Changelog

## [1.1.0] - 2026-12-26

- Specs have a new section, "Requirements". `spec-creator` can't finish a spec until every mandatory requirement has an
  acceptance criterion.
- Approved specs without the section still work. When `spec-creator` continues an older draft, it adds the section.

## [1.0.2] - 2026-12-26

- Fixed the plan check: it refused correct plans whose anchors were in a nested list.
- `spec-creator` and `implementation-planner` have clearer rules for numbering criteria and for paths, so the report check
  sends fewer reports back.

## [1.0.1] - 2026-12-26

- Added `COMPATIBILITY.md` and the lowest supported Claude Code version, 2.1.110. Agents, skills and hooks work as before.

## [1.0.0] - 2026-12-26

- First release, with the agents `spec-creator`, `implementation-planner`, `implementer` and `plan-verifier`, the skills
  `run-plan` and `workflow-retro`, and hooks that limit the agents and check their reports.
- Needs `engineering-paved-path`, `research-tools` and `architecture-review`, version 1.0.0 or later but below 2.0.0.
