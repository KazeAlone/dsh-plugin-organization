# Changelog

## 0.3.1

- Support DSH 0.2.2-rc.5 named provider lookup and top-level activation arguments, while retaining the 0.2.1-rc.5 request shape.

## 0.3.0

- Add a pixel-art guild roster with six character portraits, recruitment, editable responsibilities and reporting lines.
- Persist roster revisions in SQLite and keep existing runs bound to their original definitions.
- Assign work from a character card, optionally hand it to another member, and review the exact output in the existing run workbench.


## 0.2.1

- Fix the browser workbench incorrectly rejecting authenticated Host owners. Read invocation identity from each Gateway-derived method receiver instead of a constructor-captured root Context.
- Keep missing/non-owner callers denied and approval identity derived from the Host; no permission check is disabled.
- Add a real DSH authenticated RPC smoke test and a regression for distinct construction/request Contexts.

## 0.2.0

- Add the Organization workbench sidebar entry and per-session tab.
- Add task creation, role hierarchy, workflow state, node/attempt/output details and recent events.
- Add version-bound owner approval, confirmed cancellation, explicit retry and owner-session navigation.
- Add owner-only strict RPC descriptors and browser-safe error reporting; model tool permissions remain unchanged.
- Ship the stamped browser bundle, Chinese/English dictionaries, responsive styles, UI/permission tests and browser smoke fixtures.

## 0.1.0

- Initial organization kernel, three-province/six-ministry template, SQLite persistence, DSH adapter, model tools and local operator CLI.
