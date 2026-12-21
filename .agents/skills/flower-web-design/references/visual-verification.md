# Visual verification

Use Playwright only when it is present in the project or explicitly approved. Start the application through its declared command and wait for a readiness condition. Keep test data deterministic and do not use production credentials.

Capture at least the main route at a narrow mobile width and a desktop width. Use stable screenshot names and compare actual visual output during the task; do not commit generated screenshots unless the project explicitly owns visual baselines. Exercise the primary action and a representative empty, validation, or error state.

For import or capture journeys, verify file-selection acknowledgement, filename/count/preview and removal, the next action, loading and cancellation, retained input on retryable failure, and a visible success result. Test these transitions on mobile as well as desktop.

When axe is configured, run it on the key route and relevant states. Fix serious/critical violations and review remaining findings. Automated rules cover only detectable issues on the loaded page; they do not certify WCAG conformance or test screen-reader usability.

Record browser/version, viewport, route, tested interaction, screenshot location, axe result, and skipped conditions. Keep screenshot artifacts local or in the project’s approved CI artifact store; inspect for private data before sharing. Do not upload screenshots to external services by default.
