# Editable LED studio implementation plan

> Execute test-first and verify the actual editor and capture entry.

**Goal:** Make the existing movable photography area a three-panel LED stage with two lights and a decorative tripod. Authorized local still images and four original scenes share a configurable playlist.
**Architecture:** Preserve the existing layout ID, seats, media RPC and storage key. Add a closed scene playlist, validated custom RGB pixel tiles, active/next-only public projection, and a private Creator Studio editor. Keep the capture capability, no-camera boundary, and fixed byte limit.
**Tech Stack:** Existing TypeScript, canvas and local still importer; no dependency or host permission changes.

- [ ] Test-first playlist timing/order, invalid inputs, old preference migration, freeze/fixed and reduced motion.
- [ ] Test-first strictly bounded approved image storage, import/removal/ordering, public current/next pixels, capture body budget and redaction.
- [ ] Render LED panel geometry, original panoramic art, local aspect-preserving stills, crossfade, decorative lights and existing gallery/card/camera/visitor geometry.
- [ ] Private UI: choose local raster, explicitly approve, assign one of four slots, include/order/remove, fixed/paused, configurable rotation, restore preset playlist.
- [ ] Update three languages, version 1.7.23 metadata and release notes.
- [ ] Run native tests with resource guard; verify isolated real editor and capture at full/phone scale, no editing UI in capture; archive/diff/check/validate/inspect and report scope.

Review failure modes: unsupported or animated raster, unsafe props and metadata; stale custom frame after deletion/hidden/offline, capture budget with two posters and large fleet; preserving old slots, gallery, products and seats; playlist empty or duplicate; no shared storage mutation through non-trusted surfaces.
