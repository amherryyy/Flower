# Design intelligence

Use the smallest relevant context set. This is a decision process, not a house style or a list of banned visual ingredients.

1. Identify the product's actual job, users, environment, vocabulary, content, constraints, and the decision or action each screen must support. Inspect real data shapes and workflow states where possible; do not invent a brand from the app name.
2. Read relevant parts of `DESIGN.md`, existing routes, components, assets, and source copy. Keep technical boilerplate independent from visual identity. If visual direction is absent, state assumptions and make two or three materially different directions from product evidence before selecting one. Explain the tradeoffs briefly; do not turn the alternatives into a template library.
3. Select one direction because it makes the product easier to recognize, understand, or use. Specify only the tokens and composition decisions needed to implement it. Common patterns and familiar typefaces are allowed when they fit the audience and improve comprehension.
4. Make the content and product behavior carry the visual identity. Prefer real objects, user language, and meaningful data hierarchy over decorative claims, filler prose, invented statistics, stock-like illustrations, and empty interface chrome.
   Reuse information the product already holds to prefill related tasks and update dependent totals or views when that information changes. Make derived values traceable to their inputs, keep hypothetical values separate from records, and require an explicit action before applying estimates.
5. Before adding a visual element, ask what product information, hierarchy, navigation, feedback, or interaction it provides. Remove it when the same job is already done elsewhere. Avoid turning any anti-pattern list into universal aesthetic restrictions.
6. Review a rendered screen at the target sizes. Compare it with the current version where available. Assess whether its visual choices could plausibly belong to this product and audience, whether the first action and most important information are obvious, and whether responsive reflow preserves the same priorities.
7. For imported or computed data, provide a direct correction path after review and make the next useful action clear. State accurately whether changes are saved, temporary, or ready for export; never imply persistence that the product has not confirmed.
8. Use automated detectors as prompts for human review, not as a style judge or quality score. Fix relevant findings; document and suppress false positives locally when supported. Keep accessibility, keyboard interaction, responsive behavior, and reduced motion in the same review loop.

Choose detail density from the work: a portfolio may use deliberate narrative pacing; an operational dashboard may need compact, scanable tables; a shop may foreground product comparison and buying confidence. Do not make these distinct products share a composition, color palette, type pairing, or component rhythm merely because they use Flower.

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
- UI UX Pro Max (do not redistribute its disputed subskill data): https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/issues/544
- i-cant-design (upstream MIT metadata does not establish third-party source rights): https://github.com/zatrodev/i-cant-design
- Playwright (Apache-2.0): https://github.com/microsoft/playwright
- axe-core (MPL-2.0): https://github.com/dequelabs/axe-core

References that informed this independently written procedure:

- Anthropic, `frontend-design` skill (Apache-2.0 for that skill folder; repository folders have different license terms): <https://github.com/anthropics/skills/tree/main/skills/frontend-design>
- Leonxlnx, Taste Skill (MIT): <https://github.com/Leonxlnx/taste-skill>
- Google Labs, `DESIGN.md` format (Apache-2.0): <https://github.com/google-labs-code/design.md>
- Vercel Labs, Web Interface Guidelines (MIT): <https://github.com/vercel-labs/web-interface-guidelines>
