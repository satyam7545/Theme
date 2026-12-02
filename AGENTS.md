# Workspace Rules

## End-to-End Completeness (No Placeholders)
- Never ship placeholder buttons, stubbed handlers, or UI-only actions. Every interactive button or form control must connect to a real backend endpoint or working client action.
- Always surface API failures in the UI (alert/error banner) rather than swallowing errors in `try/finally` blocks without a `catch`.
- Do not report a feature as ready based solely on mocked unit tests or successful compilation. Verify every route and action end-to-end against the real HTTP kernel/runtime before claiming it works.
