# Office object layout implementation plan

**Goal:** A private, opt-in editing mode for the editable Startup Office document, sharing legal committed placement with live/capture. An unregistered baked fixture is not advertised as movable.

**Architecture:** One typed registry supplies stable IDs, relative footprint, visual bounds, anchors and seat geometry. Reuse validated, existing board coordinates and migrate separately rendered facilities with their floor obstacles, hit regions, actions, and seats. Validate independently at document and capture boundaries. The writable ordinary editor owns undo and revalidation; the public painter owns only placement. No changes to capture keys, host permissions or services.

**Steps**
- [ ] Assert all free placements are snapped, legal, routable, and per-document; unsafe payloads fail closed.
- [ ] Add explicit layout mode with valid/invalid preview, keyboard controls, cancel, undo and individual reset; ordinary map actions remain off that overlay.
- [ ] Move separately painted facilities with their inputs, seats, and routes. Inventory baked fixtures and label physical limits.
- [ ] Verify old snapshots, anonymous public state, trilingual controls, native checks and isolated interactions before the release receipt.
