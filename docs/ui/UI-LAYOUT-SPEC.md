# Layout spec

## proof.html (single view)
Order: skip link → fixture banner (fixture mode only, above everything, repeated in print) → folio header (title, one-line text summary D1..D5, meta grid: chain, head, generated, verifier, mode) → `main`: 01 Five dimensions ledger → Limits panel (always visible, never collapsible) → 02 Pinned roster → 03 Event timeline → 04 Deposit commitment vs content digest (grouped by identical string) → 06 Baseline (only if supplied) → footer (CLI disclaimer).

- **≥861 px:** dimension row = 56 px index | name | 190 px stamp | shows/doesn't-show text; check list spans under. Roster and digests: auto-fit cards ≥260 px. Event card: header (type, tags), 3-column definition grid.
- **≤860 px:** dimension row = index | name, stamp on its own line, text full width.
- **≤520 px (360 supported):** 12 px gutter, stamps may wrap, spine narrows, one-column cards, no horizontal scroll (measured 0 px overflow at 1440/1024/768/390/360).
- **States:** empty (dashed "No events found in this folder."), chain unreachable (D2/D3 dashed UNVERIFIED), FAIL (row tint + bar, details open, expected/actual), pending (dashed node, "not confirmed" copy), fixture (banner + `[FIXTURE]` in title), long hashes (short + Full + Copy).
