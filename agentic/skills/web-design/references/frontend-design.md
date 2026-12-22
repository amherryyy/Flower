# Frontend design

Before editing, identify the screen’s main job and content hierarchy. Prefer one strong focal point, deliberate alignment, and a layout that reflects the content’s real density. Use the project’s existing token names and component patterns. If there is no design system, define semantic roles rather than scattering arbitrary values.

Make a complete responsive flow, not only a desktop hero. Check the smallest supported viewport, intermediate widths, and wide screens. Choose breakpoints where the composition needs them. Avoid horizontal overflow, clipped focus, and controls too small to operate comfortably.

Use semantic HTML and native controls where practical. Give every form field a visible label, useful validation, and clear success/error feedback. Preserve entered values on recoverable errors. Make disabled, loading, empty, and destructive states visible. Use buttons for actions and links for navigation.

Use type scale and spacing to signal importance. Keep body text readable, line lengths comfortable, and contrast sufficient. Color must not be the only state indicator. Support keyboard use, visible focus, reduced motion, zoom, and assistive technology. Avoid decorative motion or effects that slow the user’s task.

Make design choices specific to the brief and product evidence. Do not add trend-driven gradients, glass effects, oversized type, card grids, or animations by default; use them only when they serve this product. Do not ban these patterns globally either.

After implementation, inspect the actual route and verify narrow/wide layouts, core interactions, keyboard states, and error/empty states. Ask a code or accessibility reviewer only when independent review resolves a meaningful risk; do not create a separate design agent for routine work.

## Flutter and Dart

For mobile work, design for the platform and task before translating a web composition. Use adaptive Material or Cupertino components where they match user expectations; reserve system insets with `SafeArea`, and use `MediaQuery` text scaling and `LayoutBuilder` for content-driven layouts. Choose between bottom navigation, a rail, tabs, or hierarchical navigation from the number and relationship of destinations; do not copy a web sidebar onto a phone by default. Keep primary actions reachable, touch targets comfortable, and dense data usable without forcing the whole screen sideways. Provide semantics, keyboard/focus behavior for desktop and web builds, and a clear state for loading, empty, error, and success. Respect the platform's reduced-motion preference. Validate on actual phone-sized viewports and at enlarged text sizes; do not assume hover, pointer precision, or web-only navigation patterns on touch devices.

For selective glass-like Flutter surfaces, prefer the platform's native material behavior when available. `BackdropFilter` is a real backdrop blur, not Apple's Liquid Glass. Clip it to the smallest control bounds; group only filters with equivalent settings and a shared backdrop. Avoid broad blur, nested filters, and extra opacity layers. Keep important content opaque, provide a solid fallback when transparency is reduced or unsupported, and compare raster/frame cost on an affordable Android device before shipping.
