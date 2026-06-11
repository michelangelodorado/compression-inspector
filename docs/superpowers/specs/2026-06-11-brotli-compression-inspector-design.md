# Brotli Compression Inspector — Design Spec

## Overview

A Node.js/Express web app that serves a demo page and lets users switch between compression algorithms (brotli, gzip, deflate, none) to see real-time compression stats from both the server and browser.

## Architecture

Single Node.js/Express server. No build step, no frontend framework.

**Request flow:**

1. Browser loads the static HTML page from `GET /` (served uncompressed).
2. Page JS fetches `GET /api/data?encoding=br|gzip|deflate|none`.
3. Express handler compresses a ~50KB sample JSON payload using Node's built-in `zlib` module.
4. Server measures original size, compressed size, and compression time. Attaches them as custom response headers.
5. Browser reads custom headers + `Content-Encoding` + Performance/Resource Timing API.
6. Inspector panel renders all metrics.

## Server Implementation

### File: `server.js`

- **Manual compression** using `zlib.brotliCompressSync`, `zlib.gzipSync`, `zlib.deflateSync` — not Express compression middleware, so we can measure timings and sizes.
- **Routes:**
  - `GET /` — Serves `public/index.html` (static, uncompressed).
  - `GET /api/data?encoding=br|gzip|deflate|none` — Returns a sample JSON payload compressed with the requested algorithm.
- **Custom response headers on `/api/data`:**
  - `X-Original-Size` — byte size of uncompressed payload
  - `X-Compressed-Size` — byte size of compressed payload (equals original for `none`)
  - `X-Compression-Algorithm` — `br`, `gzip`, `deflate`, or `none`
  - `X-Compression-Time-Ms` — milliseconds spent compressing (0 for `none`)
  - `Content-Encoding` — set to match the algorithm (`br`, `gzip`, `deflate`, omitted for `none`)
- **Sample payload** — A ~50KB JSON blob representing a realistic API response (array of objects with mixed data types) so compression differences are visible.

### Dependencies

- `express` — HTTP server
- `zlib` (Node built-in) — brotli, gzip, deflate compression

No other dependencies. No build tools, no bundler.

## Frontend Implementation

### File: `public/index.html`

Single self-contained HTML file with embedded CSS and JS.

### Layout

Two main sections:

#### 1. Demo Content Area

A block of sample content (the raw JSON payload or a rendered representation) that demonstrates the page loads normally regardless of compression.

#### 2. Compression Inspector Panel

Card-based dashboard:

- **Algorithm Selector** — Toggle buttons: `Brotli`, `Gzip`, `Deflate`, `None`. Clicking one fetches `/api/data?encoding=<value>` and updates all stats.
- **Server-Side Stats** (read from custom response headers):
  - Algorithm name and Content-Encoding value
  - Original size (bytes, human-readable)
  - Compressed size (bytes, human-readable)
  - Compression ratio (percentage)
  - Bytes saved
  - Server compression time (ms)
- **Browser-Side Stats** (from Performance/Resource Timing API):
  - Transfer size reported by browser
  - Time-to-first-byte (TTFB)
  - Total transfer time
  - Content download time
- **Visual Comparison** — Horizontal bar chart comparing original vs compressed size.

### Styling

- Dark header bar, light card-based panels
- Monospace font for numbers/stats
- No external CSS frameworks
- Clean, utilitarian design

## Error Handling

- **Invalid encoding parameter** — 400 JSON error response.
- **Browser doesn't support brotli** — Brotli toggle disabled with tooltip.
- **Performance API unavailable** — Browser-side stats show "Not available in this browser."
- **Fetch failure** — Inline error message in inspector panel.

No retry logic, no caching, no auth.

## Project Structure

```
brotli/
├── server.js
├── package.json
├── public/
│   └── index.html
└── docs/
    └── superpowers/
        └── specs/
            └── 2026-06-11-brotli-compression-inspector-design.md
```
