# Contributing to Intergreen

Thank you for contributing to Intergreen! This project is an open-source, client-side traffic signal intergreen matrix tool licensed under **GPL-3.0**.

## Getting started
No build step is required.
1. Fork and clone the repository.
2. Serve the repository root with any static HTTP server (e.g. `python3 -m http.server 8000`).
3. Run the unit tests with Node.js (v20+):
   ```bash
   node --test tests/model.test.mjs
   ```

## Guidelines
- Keep the core calculation (`src/intergreen.js`, `src/geometry.js`, `src/model.js`) pure and DOM-free so it stays testable in Node.
- Never add third-party analytics, cookies, or server-side uploads — user drawings must stay 100% client-side.
- Add or update unit tests in `tests/model.test.mjs` for any geometry or formula change.
- Update the relevant doc under `docs/` when changing behaviour or architecture.

## Submitting a pull request
1. Open a PR with a concise summary of *why* the change is needed and *how* it was verified.
2. Ensure `node --test tests/model.test.mjs` passes in CI.
3. By contributing, you agree that your contributions will be licensed under **GPL-3.0**.
