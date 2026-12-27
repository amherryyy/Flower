# Design review

Review the requested task and adjacent implementation, then evaluate the rendered page rather than source alone.

## Review order

1. Confirm the page serves its user and the primary action is clear.
2. Check the project’s actual visual identity, hierarchy, content density, typography, and alignment.
3. Inspect wide and narrow screenshots for responsive behavior, overflow, clipping, and missing states.
4. Operate the main journey with keyboard and pointer. Check focus, labels, validation, feedback, and recovery.
5. Run declared accessibility checks and report their exact scope. Fix actionable issues before completion.
6. Re-run the relevant browser checks and capture corrected screenshots.

Prioritize blockers and usability failures, then consistency and polish. Tie each finding to a route, viewport, interaction, screenshot, or DOM element. Distinguish defects from preferences. Do not grade against a universal aesthetic.

Check whether each view has one main job and whether secondary details can be revealed only when useful. Remove repeated headings, status text, and instructions without hiding necessary meaning. For confirmed rejected treatments, inspect the winning cascade and active, focus, dark-mode, and responsive selectors to ensure the source border, inset line, shadow, transform, gradient, or pseudo-element is gone. Compare visible text, primary task steps, and viewport occupancy before and after; keep actions discoverable and keyboard accessible.

## Lightweight quality scorecard

For a meaningful redesign, compare two or three materially different directions with the same product content at desktop and phone sizes. Score each dimension 1 (clear defect), 3 (works with friction), or 5 (strong evidence) and attach a screenshot or interaction example:

For application workspaces, a direction counts as structurally different only when navigation, information grouping, workspace composition, or task flow changes. Recoloring the same cards and columns does not create a new concept.

- Product fit and originality: does the visual language come from this product and audience, without borrowing a recognizable interface?
- Hierarchy and typography: can users scan and understand priority, labels, and numerical data?
- Interaction quality: are actions discoverable, feedback immediate, and recovery clear?
- Accessibility and responsiveness: do keyboard, focus, text scaling, touch, and narrow layouts work?
- Performance: does the interface stay responsive, and are large visual or motion costs justified?

Keep the dimensions separate; do not average away a blocker or treat the score as objective truth. Use it to expose trade-offs, record the selected direction and why it fits the product, and name remaining defects. Automated anti-pattern checks can prompt inspection but cannot judge originality, taste, or task fit.

For this owner's productivity applications, avoid decorative colored card edges, hard colored offset shadows, faux three-dimensional treatments, and dashboard ornament. Confirm that every border, raised surface, badge, or motion treatment communicates structure, state, or interaction.

For a translucent-surface experiment, verify the boundary between content and controls, text contrast while the background changes or scrolls, focus and touch feedback, light and dark themes, and reduced-transparency/reduced-motion fallbacks. Confirm the implementation's actual primitive (`backdrop-filter`, `BackdropFilter`, or a platform material API); don't infer optical behavior from a screenshot. Check frame and raster performance on representative lower-end hardware where available, and remove the effect if its layering cue does not justify the cost.

Never report “looks good” without inspecting the rendered result. Report untested routes, browser engines, viewports, assistive technologies, and environment dependencies.
