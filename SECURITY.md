# Security Policy

## Reporting a vulnerability
If you discover a security vulnerability (for example, an XSS vector in JSON/DXF parsing or an issue in the vendored WebAssembly reader), please **do not** open a public issue.

Instead, report it privately via **GitHub Security Advisories** on this repository (`Safadiyazan/intergreen`).

## Security model
- **100% client-side:** drawings (`.dwg`/`.dxf`) and project files (`.json`) are processed locally in the browser and never uploaded to any server.
- **No `innerHTML` with user data:** all labels and outputs are rendered with DOM text nodes.
- **Content Security Policy:** configured in `index.html`.
- **Vendored WASM:** `@mlightcad/libredwg-web` is pinned in `vendor/libredwg/`.
