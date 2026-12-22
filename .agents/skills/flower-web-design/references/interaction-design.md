# Interaction design and visual stress checks

Load this reference only when the task involves motion, touch-first behavior, icon selection, realistic UI stress tests, or a confirmed design correction. Start with the product's existing interaction and visual language. Do not add a design system or animation library to solve a single interaction.

## Purposeful interaction

- First ask what the response helps a person understand or complete. Frequent edits to grades, quantities, tables, and filters should stay immediate. Static feedback is often the clearest result; motion may correctly be zero.
- When an edit changes shared product data, refresh every dependent total, recommendation, and preview in the same interaction; test the data change through each connected view so stale derived values do not survive.
- Prefer the least costly mechanism already present: CSS for a tiny transient state, the platform for focus and validation, and no code for an effect that adds no information. Do not animate data to imply a change before it is committed.
- When an action needs feedback, make its state visible and reversible where practical: pressed, loading, success, error, or focus. Keep a loading-to-success sequence short, allow repeated input to interrupt it, and do not make keyboard users wait for decorative settling.
- When a native control is visually transparent or hidden inside a custom-looking wrapper, preserve keyboard reachability and put a clear `:focus-visible` or `:focus-within` indicator on the visible control surface.
- For file or camera workflows, acknowledge selection immediately with filenames, count, previews when useful, and removal; name the next action. Cover progress, cancellation, retry after recoverable errors, and a clear success result across the full journey. Keep selected inputs available when retrying.
- For imported records, show uncertainty at the field the person needs to check, keep each proposed value directly editable, and retain enough source context to compare it. Make review and confirmation explicit; missing information stays missing until the person supplies it.
- Respect `prefers-reduced-motion`; do not make hover the only explanation or feedback. Restrict hover-only polish to devices that actually hover. Avoid ambient movement and motion on every row.
- Test realistic edge states and repeated operations: empty and long lists, names near field limits, mixed status/grade data, narrow screens, fast repeated edits, failed validation, and recovery. Keep stress fixtures out of production UI.

## Touch and compact screens

- Design for touch and keyboard without relying on hover. Keep frequently used controls visible beside their content and large enough to operate comfortably (target about 44 CSS px where layout allows).
- Use at least 16 CSS px for editable mobile inputs to avoid browser zoom on focus. Check 320 px and a common 390 px viewport for wrapping, clipping, reachable actions, and horizontal overflow; verify that essential information does not require a wide table scroll.
- Prefer clear pressed/focus feedback over movement. Consider actual device limits before adding effects; emulated viewports do not establish hardware performance.

## Icons and provenance

- Choose an icon only when it makes a real action easier to scan. Keep one visual family, align its size and stroke, and retain adjacent action text. A familiar add/upload/download symbol should not replace the accessible name.
- For Solar Icons, use the official CLI/static package to search or export only the required asset when available. A small self-contained SVG is suitable for an offline static app; avoid a catalogue bundle, sprite runtime, or CDN dependency for a few icons. If CLI access is unavailable, record that limitation and use only an individually identified asset from an official package.
- Solar software is MIT-licensed, but the icons are credited to 480 Design under CC BY 4.0. Preserve visible attribution for any icons used; verify the applicable asset and package version before copying.

## Learn from corrections

- Apply the current user's correction to the current product first. Add a concise, general rule to project memory only when the user explicitly asks to retain it or confirms the same preference across contexts. Preserve the reason and scope the user gave; do not turn one product decision into a universal aesthetic ban.
- Recheck that the correction improves the actual task, content, and audience. Remove obsolete guidance when a confirmed later correction supersedes it.

## Source notes

These are implementation prompts, not a bundled upstream skill or motion catalogue. The detailed interaction principles were reviewed in Emil Kowalski's MIT-licensed skills (`emil-design-eng`, `animate`, `review-animations`, `break-ui`, `mobile-native`, and `learn-taste`). BrewedOps examples informed pattern discovery for press/settle, focus, validation, and submit feedback; use only the library's stated terms and do not republish its collection. Solar Icons' CLI and static package informed selective SVG use and attribution.

- [Emil Kowalski skills](https://github.com/emilkowalski/skills)
- [BrewedOps Motion Library](https://brewedops.cloud/motionlibrary/) and [its license](https://brewedops.cloud/motionlibrary/legal/license/)
- [Solar Icons](https://github.com/saoudi-h/solar-icons), [CLI](https://solar-icons.dev/docs/v2/packages/cli), [static assets](https://solar-icons.dev/docs/v2/packages/static), and [AI guidance](https://solar-icons.dev/docs/v2/ai-tools)
