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

Never report “looks good” without inspecting the rendered result. Report untested routes, browser engines, viewports, assistive technologies, and environment dependencies.
