# UI checklist (all items verified on real output)

- [x] Shared versioned report contract (`@exeetqi/core/contract`); contradictions rejected; explorer links restricted; confirmed block times
- [x] proof.html generator, embedded OFL fonts, no remote resources, fixture-mode refused in release builds
- [x] Real-output renders: proof.html x 7 states x 1440/1024/768/390/360 (docs/ui/screenshots)
- [x] Offline (zero external requests), axe, 44 px targets, focus ring, tab order, print PDFs
- [x] Critique round on real renders (docs/ui/screenshots/critique): repeated commitments grouped, header meta rebuilt, anchor stamp reflects D3, real overflow bug fixed
- [x] Package exports for `@exeetqi/report` and `@exeetqi/report/vocab`; Playwright pinned (1.63.0); browser checks fail when no report exists or any check fails
- [x] W1 website: 6 routes, static export, build refuses without live evidence, same identity as proof.html
- [x] Netlify deploy: https://exeetqi.netlify.app
- [ ] Lighthouse (not available here); manual screen-reader pass (not done)
