# UI checklist (last verified checkpoint: P0 complete)

- [x] Repo inspected: empty, no CLI/verifier/schema exists yet → contract proposed (UI-NOTES.md)
- [x] zod schema + cross-field truthfulness rules (`packages/report/src/schema.ts`)
- [x] Six labelled fixtures (`fixtures/ui/`), deterministic generator
- [x] Research documented with real limits (UI-RESOURCE-USAGE.md)
- [x] style.md, UI-LAYOUT-SPEC.md
- [x] proof.html generator, fonts embedded, release build refuses fixtures
- [x] 19 vitest tests pass
- [x] Playwright/Chromium: screenshots at 1440/1024/768/390/360 for all six states; 0 external requests under network block; axe 0 violations (1440); 0 overflow; print PDF inspected; keyboard Tab order checked
- [x] Critique round 1 + adversarial pass (UI-NOTES.md)
- [ ] CI wiring (blocked: `.github/**` outside my paths; see UI-NOTES)
- [ ] `report --html` hook in CLI (blocked: CLI not present; I only expose `renderProofHtml`)
- [ ] Real-CLI-output run (blocked: no CLI)
- [ ] W1 website: **not built; gate not passed** (no real CLI output, no checkpoint 3)
