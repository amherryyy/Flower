# Design intelligence

Use the smallest relevant context set.

1. Read the user’s task, product purpose, audience, core user journey, and target device range.
2. Inspect `DESIGN.md` if present. Treat its tokens as project-owned intent; preserve them unless the user asks for a change. Read only the sections related to the current task.
3. Inspect nearby routes and reusable components for actual conventions. Do not infer a brand from a framework default or from a reference site’s popularity.
4. If the identity is missing, propose a small, coherent direction in the task’s output: a few semantic color roles, typography roles, spacing/radius choices, and composition rationale. Keep this proposal independent of Flower’s technical template.
5. Select only the relevant design question: hierarchy and content, typography, layout, color/contrast, interaction, responsive behavior, or accessibility. Avoid loading unrelated references.
6. Turn the choice into interface behavior and check it in the rendered product.

Build identity from the product’s material, audience, and task. Choose a clear focal point and meaningful density. Use hierarchy, alignment, spacing, and typography consistently. Motion should explain state or support an action, respect reduced-motion preference, and never block use. Familiar patterns are appropriate when they help users.

References that informed this independently written procedure:

- Anthropic, `frontend-design` skill (Apache-2.0 for that skill folder; repository folders have different license terms): <https://github.com/anthropics/skills/tree/main/skills/frontend-design>
- Leonxlnx, Taste Skill (MIT): <https://github.com/Leonxlnx/taste-skill>
- Google Labs, `DESIGN.md` format (Apache-2.0): <https://github.com/google-labs-code/design.md>
- Vercel Labs, Web Interface Guidelines (MIT): <https://github.com/vercel-labs/web-interface-guidelines>
