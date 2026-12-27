# Design intelligence

Use the smallest relevant context set. This is a decision process, not a house style or a list of banned visual ingredients.

1. Identify the product's actual job, users, environment, vocabulary, content, constraints, and the decision or action each screen must support. Inspect real data shapes and workflow states where possible; do not invent a brand from the app name.
2. Read relevant parts of `DESIGN.md`, existing routes, components, assets, and source copy. Keep technical boilerplate independent from visual identity. If visual direction is absent, state assumptions and make two or three materially different directions from product evidence before selecting one. Explain the tradeoffs briefly; do not turn the alternatives into a template library.
3. Select one direction because it makes the product easier to recognize, understand, or use. Specify only the tokens and composition decisions needed to implement it. Common patterns and familiar typefaces are allowed when they fit the audience and improve comprehension.
4. Make the content and product behavior carry the visual identity. Prefer real objects, user language, and meaningful data hierarchy over decorative claims, filler prose, invented statistics, stock-like illustrations, and empty interface chrome.
   Reuse information the product already holds to prefill related tasks and update dependent totals or views when that information changes. Make derived values traceable to their inputs, keep hypothetical values separate from records, and require an explicit action before applying estimates.
5. Before adding a visual element, ask what product information, hierarchy, navigation, feedback, or interaction it provides. Remove it when the same job is already done elsewhere. Avoid turning any anti-pattern list into universal aesthetic restrictions.
6. Reduce cognitive load with progressive disclosure. Keep each view centered on its task, show the primary action and necessary state, then reveal secondary controls or policy detail in context. Explain unfamiliar consequences beside the relevant control; remove copy that only repeats its label or an already visible value.
7. Reuse information the product already holds across related views, but show the calculation basis and keep estimates distinct from confirmed records. Provide the next useful action where the user needs it.
8. Review a rendered screen at the target sizes. Compare it with the current version where available. Assess whether the first action and most important information are obvious and whether responsive reflow preserves those priorities.
9. When a user rejects a specific treatment, trace it through the full CSS cascade, component state, pseudo-elements, borders, shadows, transforms, and theme overrides. Remove the source treatment instead of layering a compensating override. Keep the preference scoped to the product and context that confirmed it.
10. Use automated detectors as prompts for human review, not as a style judge or quality score. Fix relevant findings; document and suppress false positives locally when supported. Keep accessibility, keyboard interaction, responsive behavior, and reduced motion in the same review loop.

Choose detail density from the work: a portfolio may use deliberate narrative pacing; an operational dashboard may need compact, scanable tables; a shop may foreground product comparison and buying confidence. Do not make these distinct products share a composition, color palette, type pairing, or component rhythm merely because they use Flower.

## Application workspace composition

- For productivity tools, map navigation, the primary work surface, contextual actions, and supporting inspectors before choosing colors or surface treatments. Alternatives should differ in information architecture or task flow, not only typography and palette.
- Keep orientation and global commands predictable while letting the active work area own attention. Put row actions beside their records; keep secondary settings and policies available without making them compete with everyday work.
- Choose density from the user's real records. Use compact structured rows, stable numeric alignment, meaningful section labels, and enough spacing for touch and text scaling. Keep mobile priorities equivalent without forcing wide tables onto narrow screens.
- Use neutral surfaces and restrained separators for structure. Reserve semantic colors for real states. Add elevation only when an element is an overlay or a deliberately raised, interactive surface; avoid decorative colored edge accents and hard offset shadows for this owner's productivity interfaces.
- Treat dark and light themes as the same information system: adapt surface levels, foregrounds, borders, focus, and status contrast together. Use motion to confirm a state change, not to decorate an idle workspace.
- Review the entire journey with realistic long records, empty and completed states, editing, settings, and import review. Verify desktop and phone layouts in both themes; a palette change is not a substitute for a structural comparison.

These references inform principles, not interface copying or wholesale system adoption:

- VS Code UX Guidelines: https://code.visualstudio.com/api/ux-guidelines/overview
- Linear, “A calmer interface for a product in motion”: https://linear.app/now/behind-the-latest-design-refresh
- GitHub Primer Product UI: https://primer.style/product/
- IBM Carbon Design System: https://carbondesignsystem.com/
- Atlassian elevation: https://atlassian.design/foundations/elevation/
- Microsoft Fluent 2: https://fluent2.microsoft.design/
- GNOME Human Interface Guidelines: https://developer.gnome.org/hig/
- Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/
- Material Design 3: https://m3.material.io/

## Selective translucent materials

- Keep a clear content layer and a distinct control/navigation layer. Reserve translucency for a small number of floating controls, navigation surfaces, menus, and overlays when seeing the content below helps preserve context. Keep records, tables, forms, and critical text on stable, readable surfaces.
- Treat blur, tint, transparency, shape, and motion as one hierarchy cue. Use a more opaque material when labels sit over busy content; do not depend on the background color staying constant. Prefer restrained neutral materials over colorful glows, layered glass cards, and decorative refraction.
- Use platform material APIs when they provide adaptive contrast and accessibility behavior. Call a CSS or Flutter `BackdropFilter` what it is: a backdrop blur with a translucent fill. Do not call it Liquid Glass or imply optical bending, responsive luminosity, or native dynamics it does not implement.
- Provide a solid-surface fallback for reduced transparency, unsupported rendering, poor contrast, and low-end hardware. Honor reduced motion and keep hit areas, focus, labels, and state changes equally clear in both themes.
- Keep effects bounded to the interactive surface. Avoid blurring large scrolling records or stacking filters; only group Flutter backdrop filters when they share the same input and filter settings. Profile on the target device before retaining an effect that adds frame cost.

The references describe different systems and evidence. Apple's system-level material behavior is not a portable CSS recipe; TECNO's HiOS video is a visual observation, not a public implementation contract; Material 3 Expressive informs responsive hierarchy and interaction; Flutter's `BackdropFilter` is an explicit blur primitive with measurable rendering cost.

- Apple, Materials and Liquid Glass: https://developer.apple.com/design/human-interface-guidelines/materials and https://developer.apple.com/documentation/TechnologyOverviews/liquid-glass
- Apple, Meet Liquid Glass (WWDC25): https://developer.apple.com/videos/play/wwdc2025/219/
- TECNO, HiOS 16 glass-effect product video: https://www.youtube.com/watch?v=n4TuVAmfn2w
- Google, Material 3 Expressive: https://blog.google/products-and-platforms/platforms/android/material-3-expressive-android-wearos-launch/
- Flutter, `BackdropFilter`: https://api.flutter.dev/flutter/widgets/BackdropFilter-class.html
- Flutter, performance best practices: https://docs.flutter.dev/perf/best-practices

## Selective external tools and sources

- If Impeccable's local `impeccable detect` CLI is already installed or the project explicitly includes it, run it against changed frontend sources. Its deterministic findings flag possible implementation issues; it cannot choose a brand or judge originality. Do not download or install it implicitly.
- For visual critique, use a brief-specific design review informed by the project's actual audience and content. Apply upstream Taste Skill's multi-direction and browser-review workflow selectively; do not load its full skill bundle or copy its fixed visual dials as a recipe.
- Anthropic's `frontend-design` skill informs brief-led creative direction. Rephrase the useful method; do not copy its file contents.
- Google `DESIGN.md` informs the use of project-owned design intent. The web-interface-guidelines inform interaction and accessibility checks, not brand selection.
- Do not bundle `ui-ux-pro-max` data until its upstream subskill licensing ambiguity is resolved. Do not reproduce book-derived content from `i-cant-design` without clear passage-level provenance and rights. Record the MIT upstream license separately from third-party content provenance.
- Use the project's existing Playwright and axe tooling for rendered checks. Preserve their current pinning and license policy; neither a clean axe scan nor a screenshot establishes complete accessibility or usability.

## References

This independently written procedure selectively adapts workflows and checklists; it does not redistribute upstream skill content or databases.

- Anthropic, `frontend-design` (Apache-2.0 applies to that skill folder): https://github.com/anthropics/skills/tree/main/skills/frontend-design
- Taste Skill (MIT): https://github.com/Leonxlnx/taste-skill
- Impeccable (Apache-2.0; optional deterministic local detector): https://github.com/pbakaus/impeccable
- Google Labs, `DESIGN.md` (Apache-2.0 repository): https://github.com/google-labs-code/design.md
- Vercel Labs, Web Interface Guidelines (MIT): https://github.com/vercel-labs/web-interface-guidelines
- ChatGPT mobile experience (official help; study its separation of Home and secondary tools and its pinned shortcuts): https://help.openai.com/en/articles/20001723-using-the-new-experience-in-the-chatgpt-mobile-app
- ChatGPT desktop app (official help; study its clear top-level Chat/Work destinations and project discovery): https://help.openai.com/en/articles/20001276-moving-to-the-new-chatgpt-desktop-app
- UI UX Pro Max (do not redistribute its disputed subskill data): https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/issues/544
- i-cant-design (upstream MIT metadata does not establish third-party source rights): https://github.com/zatrodev/i-cant-design
- Playwright (Apache-2.0): https://github.com/microsoft/playwright
- axe-core (MPL-2.0): https://github.com/dequelabs/axe-core

References that informed this independently written procedure:

- Anthropic, `frontend-design` skill (Apache-2.0 for that skill folder; repository folders have different license terms): <https://github.com/anthropics/skills/tree/main/skills/frontend-design>
- Leonxlnx, Taste Skill (MIT): <https://github.com/Leonxlnx/taste-skill>
- Google Labs, `DESIGN.md` format (Apache-2.0): <https://github.com/google-labs-code/design.md>
- Vercel Labs, Web Interface Guidelines (MIT): <https://github.com/vercel-labs/web-interface-guidelines>
