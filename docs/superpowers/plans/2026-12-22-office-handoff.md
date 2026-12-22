# Bot World 1.4.0 office handoff implementation plan

**Goal:** Keep working coworkers at their physical desks, place dialog directly over the speaker, and let people open that coworker's verified local deliverables without leaving the office.

**Architecture:** Derive leisure eligibility from the current authoritative snapshot; do not change Orca tasks. Use the painted actor bounds for both head bubbles and separate action buttons. Keep paths, file identities and bounded reads inside the trusted worker; the panel/editor receive scoped, short-lived file handles rather than paths.

1. Reproduce work during a facility drop and a status change during visits, party and handoff. Use one policy in the renderer/director and all live Petal facility/party entry points. Keep explicit desk reassignment and confirmed messaging. Run motion, monitor and browser regressions.
2. Add a non-overlapping above-head layout with a bottom tail aimed at the visible head. Test edge clipping, zoom/DPR, reduced motion, collisions and the real renderer. Keep an independent diagonal position for an action badge.
3. Add read-only explicit local ownership binding; deny unsupported hosts, ambiguity, links/special files, identity changes and privacy. Use only dedicated delivery directories; cap list at 12, cache only metadata briefly, read on click, and limit bytes. Add an accessible button and in-panel viewer with inert text/Markdown, checked media and constrained PDF renderer if the actual renderer permits it. Test only synthetic directories/content, never inspect real outputs during development.
4. Run all tests and browser scenarios, validate/check, update zh-CN/en/ko README and release notes/CHANGELOG, commit locally. No main edits, publish, tag, push, install, or replacement. Native Orca acceptance remains separate.

## Follow-up: animate real downtime
Use the same authoritative gate for starting and sustaining automatic routines. Prefer facility visits in staggered balanced waves, keep existing path and capacity checks, reuse couch naps and solo/duo arcade, add at-seat phone and an optional safe window/holiday pause. Alternate with calm screensavers; off and absent modes remain quiet and readable. Test long-run ownership and work preemption before shipping the same local rehearsal.
