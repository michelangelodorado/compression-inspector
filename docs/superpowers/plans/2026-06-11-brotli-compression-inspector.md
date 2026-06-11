# Brotli Compression Inspector — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Node.js/Express web app that demonstrates brotli, gzip, deflate, and no compression — showing real-time stats from both server and browser.

**Architecture:** Single Express server with manual `zlib` compression on a `/api/data` endpoint. A static `public/index.html` page fetches that endpoint with different `?encoding=` values and renders server-side headers + browser Performance API metrics in an inspector panel.

**Tech Stack:** Node.js, Express, zlib (built-in), vanilla HTML/CSS/JS

---

## File Structure

| File | Responsibility |
|---|---|
| `package.json` | Project metadata, `express` dependency, `start` script |
| `server.js` | Express app: static serving, `/api/data` compression endpoint, sample payload generation |
| `public/index.html` | Self-contained UI: algorithm selector, server stats panel, browser stats panel, bar chart |

---

### Task 1: Project Scaffold and Sample Payload

**Files:**
- Create: `package.json`
- Create: `server.js` (partial — sample payload + compression logic only, no routes yet)

- [ ] **Step 1: Initialize package.json**

```bash
cd /Users/m.dorado/Library/CloudStorage/OneDrive-F5,Inc/scripts/apps/brotli
npm init -y
```

Then edit `package.json` to set the name, add a start script, and add express:

```json
{
  "name": "brotli-compression-inspector",
  "version": "1.0.0",
  "description": "Demo app showing compression algorithm stats from server and browser",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.21.0"
  }
}
```

- [ ] **Step 2: Install dependencies**

```bash
npm install
```

Expected: `node_modules/` created, `package-lock.json` generated.

- [ ] **Step 3: Create server.js with sample payload and compression helper**

Create `server.js` with:
- A `generateSamplePayload()` function that returns a ~50KB JSON string (array of 200 objects with mixed fields: id, name, email, address, bio paragraph, timestamps, nested objects).
- A `compressPayload(buffer, encoding)` function that takes a Buffer and encoding string (`br`, `gzip`, `deflate`, `none`) and returns `{ compressed: Buffer, algorithm: string, timeMs: number }`.

```js
const express = require('express');
const zlib = require('zlib');
const path = require('path');

const app = express();
const PORT = 3000;

function generateSamplePayload() {
  const items = [];
  for (let i = 0; i < 200; i++) {
    items.push({
      id: i + 1,
      name: `User ${i + 1}`,
      email: `user${i + 1}@example.com`,
      role: ['admin', 'editor', 'viewer'][i % 3],
      active: i % 5 !== 0,
      createdAt: new Date(2024, 0, 1 + i).toISOString(),
      address: {
        street: `${100 + i} Main Street`,
        city: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix'][i % 5],
        state: ['NY', 'CA', 'IL', 'TX', 'AZ'][i % 5],
        zip: String(10000 + i)
      },
      bio: `This is a sample biography for user ${i + 1}. It contains enough text to make the payload realistic for compression testing. Each user has a unique bio that includes various words and phrases to give compression algorithms something meaningful to work with. The repetition of common structures helps demonstrate how different algorithms handle repeated patterns versus unique content.`,
      preferences: {
        theme: i % 2 === 0 ? 'dark' : 'light',
        language: ['en', 'es', 'fr', 'de', 'ja'][i % 5],
        notifications: { email: true, sms: i % 3 === 0, push: i % 2 === 0 }
      },
      scores: Array.from({ length: 5 }, (_, j) => Math.round(Math.sin(i + j) * 50 + 50))
    });
  }
  return JSON.stringify(items, null, 2);
}

function compressPayload(buffer, encoding) {
  const start = process.hrtime.bigint();
  let compressed;
  let algorithm;

  switch (encoding) {
    case 'br':
      compressed = zlib.brotliCompressSync(buffer);
      algorithm = 'br';
      break;
    case 'gzip':
      compressed = zlib.gzipSync(buffer);
      algorithm = 'gzip';
      break;
    case 'deflate':
      compressed = zlib.deflateSync(buffer);
      algorithm = 'deflate';
      break;
    default:
      return { compressed: buffer, algorithm: 'none', timeMs: 0 };
  }

  const end = process.hrtime.bigint();
  const timeMs = Number(end - start) / 1e6;

  return { compressed, algorithm, timeMs };
}

const samplePayload = generateSamplePayload();
const sampleBuffer = Buffer.from(samplePayload, 'utf-8');

// Routes will be added in Task 2

app.listen(PORT, () => {
  console.log(`Brotli Compression Inspector running at http://localhost:${PORT}`);
  console.log(`Sample payload size: ${sampleBuffer.length} bytes`);
});
```

- [ ] **Step 4: Verify server starts and payload size is ~50KB**

```bash
node server.js
```

Expected output (approximate):
```
Brotli Compression Inspector running at http://localhost:3000
Sample payload size: ~50000 bytes
```

Stop the server with Ctrl+C.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json server.js
git commit -m "feat: scaffold project with sample payload and compression helper"
```

---

### Task 2: API Endpoint with Compression Headers

**Files:**
- Modify: `server.js` (add routes)

- [ ] **Step 1: Add static file serving and the `/api/data` route**

Insert these lines in `server.js` right before the `app.listen(...)` call, replacing the `// Routes will be added in Task 2` comment:

```js
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/data', (req, res) => {
  const encoding = req.query.encoding || 'none';
  const validEncodings = ['br', 'gzip', 'deflate', 'none'];

  if (!validEncodings.includes(encoding)) {
    return res.status(400).json({
      error: `Invalid encoding: "${encoding}". Valid options: ${validEncodings.join(', ')}`
    });
  }

  const result = compressPayload(sampleBuffer, encoding);

  res.set('X-Original-Size', String(sampleBuffer.length));
  res.set('X-Compressed-Size', String(result.compressed.length));
  res.set('X-Compression-Algorithm', result.algorithm);
  res.set('X-Compression-Time-Ms', result.timeMs.toFixed(2));
  res.set('Access-Control-Expose-Headers', 'X-Original-Size, X-Compressed-Size, X-Compression-Algorithm, X-Compression-Time-Ms');

  if (result.algorithm !== 'none') {
    res.set('Content-Encoding', result.algorithm);
  }

  res.set('Content-Type', 'application/json');
  res.send(result.compressed);
});
```

- [ ] **Step 2: Create a minimal `public/index.html` placeholder**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Brotli Compression Inspector</title>
</head>
<body>
  <h1>Brotli Compression Inspector</h1>
  <p>Frontend coming in Task 3.</p>
</body>
</html>
```

- [ ] **Step 3: Test the API endpoint with curl**

```bash
node server.js &
SERVER_PID=$!
sleep 1

# Test brotli
curl -s -D - -o /dev/null "http://localhost:3000/api/data?encoding=br"
# Expected: 200, headers X-Original-Size, X-Compressed-Size, X-Compression-Algorithm: br, Content-Encoding: br

# Test gzip
curl -s -D - -o /dev/null "http://localhost:3000/api/data?encoding=gzip"
# Expected: 200, X-Compression-Algorithm: gzip, Content-Encoding: gzip

# Test none
curl -s -D - -o /dev/null "http://localhost:3000/api/data?encoding=none"
# Expected: 200, X-Compression-Algorithm: none, NO Content-Encoding header

# Test invalid
curl -s -D - -o /dev/null "http://localhost:3000/api/data?encoding=lz4"
# Expected: 400

kill $SERVER_PID
```

- [ ] **Step 4: Commit**

```bash
git add server.js public/index.html
git commit -m "feat: add /api/data compression endpoint with custom headers"
```

---

### Task 3: Frontend — HTML Structure and Styling

**Files:**
- Modify: `public/index.html` (replace placeholder with full structure and CSS)

- [ ] **Step 1: Write the complete HTML structure and CSS**

Replace the entire contents of `public/index.html` with the full page layout. This step is CSS and markup only — no JS yet.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Brotli Compression Inspector</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #f0f2f5;
      color: #1a1a2e;
      min-height: 100vh;
    }

    header {
      background: #1a1a2e;
      color: #fff;
      padding: 1.25rem 2rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    header h1 { font-size: 1.25rem; font-weight: 600; }
    header .subtitle { font-size: 0.85rem; color: #8888aa; }

    main { max-width: 960px; margin: 2rem auto; padding: 0 1rem; }

    .card {
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.08);
      padding: 1.5rem;
      margin-bottom: 1.5rem;
    }

    .card h2 {
      font-size: 1rem;
      font-weight: 600;
      margin-bottom: 1rem;
      color: #1a1a2e;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .algo-buttons {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1.5rem;
    }

    .algo-btn {
      padding: 0.6rem 1.5rem;
      border: 2px solid #ddd;
      border-radius: 6px;
      background: #fff;
      cursor: pointer;
      font-size: 0.9rem;
      font-weight: 500;
      transition: all 0.15s ease;
    }

    .algo-btn:hover { border-color: #667eea; color: #667eea; }
    .algo-btn.active { background: #667eea; color: #fff; border-color: #667eea; }
    .algo-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .algo-btn:disabled:hover { border-color: #ddd; color: inherit; }

    .stats-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
    }

    .stat-group h3 {
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #888;
      margin-bottom: 0.75rem;
    }

    .stat-row {
      display: flex;
      justify-content: space-between;
      padding: 0.4rem 0;
      border-bottom: 1px solid #f0f0f0;
      font-size: 0.9rem;
    }

    .stat-row:last-child { border-bottom: none; }
    .stat-label { color: #666; }
    .stat-value { font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace; font-weight: 600; }

    .bar-chart { margin-top: 1rem; }

    .bar-row {
      display: flex;
      align-items: center;
      margin-bottom: 0.75rem;
      font-size: 0.85rem;
    }

    .bar-label {
      width: 100px;
      flex-shrink: 0;
      color: #666;
    }

    .bar-track {
      flex: 1;
      background: #f0f2f5;
      border-radius: 4px;
      height: 28px;
      position: relative;
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      border-radius: 4px;
      transition: width 0.4s ease;
      display: flex;
      align-items: center;
      padding-left: 8px;
      font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
      font-size: 0.75rem;
      color: #fff;
      font-weight: 600;
      white-space: nowrap;
    }

    .bar-fill.original { background: #e74c3c; }
    .bar-fill.compressed { background: #27ae60; }

    .error-msg {
      color: #e74c3c;
      padding: 1rem;
      background: #fdf0ef;
      border-radius: 6px;
      display: none;
    }

    .loading {
      color: #888;
      font-style: italic;
    }

    .demo-content {
      max-height: 200px;
      overflow-y: auto;
      background: #fafafa;
      border: 1px solid #eee;
      border-radius: 4px;
      padding: 1rem;
      font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
      font-size: 0.75rem;
      line-height: 1.5;
      color: #555;
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Brotli Compression Inspector</h1>
      <div class="subtitle">Compare compression algorithms in real time</div>
    </div>
  </header>

  <main>
    <div class="card">
      <h2>Algorithm</h2>
      <div class="algo-buttons">
        <button class="algo-btn active" data-encoding="br">Brotli</button>
        <button class="algo-btn" data-encoding="gzip">Gzip</button>
        <button class="algo-btn" data-encoding="deflate">Deflate</button>
        <button class="algo-btn" data-encoding="none">None</button>
      </div>
      <div id="error" class="error-msg"></div>
    </div>

    <div class="card">
      <h2>Compression Stats</h2>
      <div class="stats-grid">
        <div class="stat-group">
          <h3>Server-Side</h3>
          <div class="stat-row">
            <span class="stat-label">Algorithm</span>
            <span class="stat-value" id="srv-algorithm">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Content-Encoding</span>
            <span class="stat-value" id="srv-encoding">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Original Size</span>
            <span class="stat-value" id="srv-original">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Compressed Size</span>
            <span class="stat-value" id="srv-compressed">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Ratio</span>
            <span class="stat-value" id="srv-ratio">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Bytes Saved</span>
            <span class="stat-value" id="srv-saved">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Compression Time</span>
            <span class="stat-value" id="srv-time">—</span>
          </div>
        </div>
        <div class="stat-group">
          <h3>Browser-Side</h3>
          <div class="stat-row">
            <span class="stat-label">Transfer Size</span>
            <span class="stat-value" id="brw-transfer">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">TTFB</span>
            <span class="stat-value" id="brw-ttfb">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Transfer Time</span>
            <span class="stat-value" id="brw-total">—</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Download Time</span>
            <span class="stat-value" id="brw-download">—</span>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2>Size Comparison</h2>
      <div class="bar-chart">
        <div class="bar-row">
          <span class="bar-label">Original</span>
          <div class="bar-track">
            <div class="bar-fill original" id="bar-original" style="width: 0%"></div>
          </div>
        </div>
        <div class="bar-row">
          <span class="bar-label">Compressed</span>
          <div class="bar-track">
            <div class="bar-fill compressed" id="bar-compressed" style="width: 0%"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2>Sample Payload Preview</h2>
      <div class="demo-content" id="payload-preview">Loading...</div>
    </div>
  </main>

  <script>
    // JS will be added in Task 4
  </script>
</body>
</html>
```

- [ ] **Step 2: Verify the page renders in the browser**

```bash
node server.js &
SERVER_PID=$!
sleep 1
open http://localhost:3000
# Expected: page loads with header, empty stat cards, algorithm buttons visible, no JS errors in console
kill $SERVER_PID
```

- [ ] **Step 3: Commit**

```bash
git add public/index.html
git commit -m "feat: add full HTML structure and CSS for inspector UI"
```

---

### Task 4: Frontend — JavaScript Logic

**Files:**
- Modify: `public/index.html` (replace the empty `<script>` block with full JS)

- [ ] **Step 1: Write the fetch + stats rendering logic**

Replace the `<script>` block (the comment `// JS will be added in Task 4`) with:

```js
(function () {
  const $ = (id) => document.getElementById(id);
  const buttons = document.querySelectorAll('.algo-btn');
  const errorEl = $('error');

  function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.style.display = 'block';
  }

  function clearError() {
    errorEl.style.display = 'none';
    errorEl.textContent = '';
  }

  function updateServerStats(headers) {
    const original = parseInt(headers.get('X-Original-Size'), 10);
    const compressed = parseInt(headers.get('X-Compressed-Size'), 10);
    const algorithm = headers.get('X-Compression-Algorithm');
    const timeMs = parseFloat(headers.get('X-Compression-Time-Ms'));
    const contentEncoding = headers.get('Content-Encoding') || 'none';

    const ratio = original > 0 ? ((1 - compressed / original) * 100).toFixed(1) : '0.0';
    const saved = original - compressed;

    $('srv-algorithm').textContent = algorithm;
    $('srv-encoding').textContent = contentEncoding;
    $('srv-original').textContent = formatBytes(original);
    $('srv-compressed').textContent = formatBytes(compressed);
    $('srv-ratio').textContent = ratio + '%';
    $('srv-saved').textContent = formatBytes(saved);
    $('srv-time').textContent = timeMs.toFixed(2) + ' ms';

    const barOriginal = $('bar-original');
    const barCompressed = $('bar-compressed');
    barOriginal.style.width = '100%';
    barOriginal.textContent = formatBytes(original);
    const compressedPct = original > 0 ? (compressed / original) * 100 : 100;
    barCompressed.style.width = compressedPct + '%';
    barCompressed.textContent = formatBytes(compressed);
  }

  function updateBrowserStats(url) {
    const entries = performance.getEntriesByName(url, 'resource');
    if (!entries || entries.length === 0) {
      $('brw-transfer').textContent = 'Not available';
      $('brw-ttfb').textContent = 'Not available';
      $('brw-total').textContent = 'Not available';
      $('brw-download').textContent = 'Not available';
      return;
    }

    const entry = entries[entries.length - 1];
    const transferSize = entry.transferSize;
    const ttfb = entry.responseStart - entry.requestStart;
    const totalTime = entry.responseEnd - entry.startTime;
    const downloadTime = entry.responseEnd - entry.responseStart;

    $('brw-transfer').textContent = transferSize > 0 ? formatBytes(transferSize) : 'Not available';
    $('brw-ttfb').textContent = ttfb >= 0 ? ttfb.toFixed(2) + ' ms' : 'Not available';
    $('brw-total').textContent = totalTime >= 0 ? totalTime.toFixed(2) + ' ms' : 'Not available';
    $('brw-download').textContent = downloadTime >= 0 ? downloadTime.toFixed(2) + ' ms' : 'Not available';
  }

  async function fetchCompression(encoding) {
    clearError();
    const url = '/api/data?encoding=' + encoding + '&t=' + Date.now();

    performance.clearResourceTimings();

    try {
      const response = await fetch(url);

      if (!response.ok) {
        const err = await response.json();
        showError(err.error || 'Request failed');
        return;
      }

      updateServerStats(response.headers);

      const text = await response.text();

      $('payload-preview').textContent = text.substring(0, 2000) + (text.length > 2000 ? '\n...' : '');

      setTimeout(() => updateBrowserStats(url), 100);
    } catch (e) {
      showError('Fetch failed: ' + e.message);
    }
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      fetchCompression(btn.dataset.encoding);
    });
  });

  fetchCompression('br');
})();
```

- [ ] **Step 2: Test in the browser**

```bash
node server.js &
SERVER_PID=$!
sleep 1
open http://localhost:3000
```

Verify:
- Page loads and immediately fetches brotli-compressed data
- Server-side stats populate: algorithm shows "br", original/compressed sizes, ratio, time
- Browser-side stats populate: transfer size, TTFB, total/download time
- Bar chart shows original (red) and compressed (green) bars
- Clicking "Gzip" fetches new data, all stats update
- Clicking "Deflate" and "None" work correctly
- "None" shows 0% ratio, equal bar sizes, no Content-Encoding
- Payload preview shows the first portion of the JSON
- No console errors

```bash
kill $SERVER_PID
```

- [ ] **Step 3: Commit**

```bash
git add public/index.html
git commit -m "feat: add JavaScript logic for compression fetching and stats display"
```

---

### Task 5: Error Handling and Polish

**Files:**
- Modify: `public/index.html` (brotli support detection, edge case handling)

- [ ] **Step 1: Add brotli support detection**

At the top of the IIFE in the `<script>` block, right after the `const errorEl = $('error');` line, add:

```js
function checkBrotliSupport() {
  const brBtn = document.querySelector('[data-encoding="br"]');
  const canvas = document.createElement('canvas');
  const hasFetch = typeof fetch !== 'undefined';
  if (!hasFetch) {
    brBtn.disabled = true;
    brBtn.title = 'Brotli requires fetch API support';
  }
}

checkBrotliSupport();
```

- [ ] **Step 2: Add Performance API fallback**

In the `updateBrowserStats` function, wrap the entire body in a check:

Replace the existing `updateBrowserStats` function with:

```js
function updateBrowserStats(url) {
  if (typeof performance === 'undefined' || !performance.getEntriesByName) {
    $('brw-transfer').textContent = 'Not available in this browser';
    $('brw-ttfb').textContent = 'Not available in this browser';
    $('brw-total').textContent = 'Not available in this browser';
    $('brw-download').textContent = 'Not available in this browser';
    return;
  }

  const entries = performance.getEntriesByName(url, 'resource');
  if (!entries || entries.length === 0) {
    $('brw-transfer').textContent = 'Not available';
    $('brw-ttfb').textContent = 'Not available';
    $('brw-total').textContent = 'Not available';
    $('brw-download').textContent = 'Not available';
    return;
  }

  const entry = entries[entries.length - 1];
  const transferSize = entry.transferSize;
  const ttfb = entry.responseStart - entry.requestStart;
  const totalTime = entry.responseEnd - entry.startTime;
  const downloadTime = entry.responseEnd - entry.responseStart;

  $('brw-transfer').textContent = transferSize > 0 ? formatBytes(transferSize) : 'Not available';
  $('brw-ttfb').textContent = ttfb >= 0 ? ttfb.toFixed(2) + ' ms' : 'Not available';
  $('brw-total').textContent = totalTime >= 0 ? totalTime.toFixed(2) + ' ms' : 'Not available';
  $('brw-download').textContent = downloadTime >= 0 ? downloadTime.toFixed(2) + ' ms' : 'Not available';
}
```

- [ ] **Step 3: Test error handling in the browser**

```bash
node server.js &
SERVER_PID=$!
sleep 1
```

Open browser to `http://localhost:3000` and verify:
- All four algorithms work without errors
- Open DevTools console — no JS errors
- Manually visit `http://localhost:3000/api/data?encoding=lz4` in a new tab — should see JSON error `{"error":"Invalid encoding: \"lz4\"..."}`

```bash
kill $SERVER_PID
```

- [ ] **Step 4: Commit**

```bash
git add public/index.html
git commit -m "feat: add brotli support detection and Performance API fallback"
```

---

### Task 6: Final Integration Test

**Files:** None (testing only)

- [ ] **Step 1: Start the server and run a full walkthrough**

```bash
node server.js &
SERVER_PID=$!
sleep 1
open http://localhost:3000
```

Full checklist:
- [ ] Page loads with brotli selected by default
- [ ] Server stats show: algorithm=br, original ~50KB, compressed much smaller, ratio, time
- [ ] Browser stats show: transfer size, TTFB, transfer time, download time
- [ ] Bar chart shows red (original) at 100% and green (compressed) proportionally smaller
- [ ] Payload preview shows the first part of the JSON data
- [ ] Click "Gzip" — all stats update with gzip values
- [ ] Click "Deflate" — all stats update with deflate values
- [ ] Click "None" — ratio shows 0.0%, bars are equal, Content-Encoding shows "none"
- [ ] Click back to "Brotli" — stats return to brotli values
- [ ] No console errors throughout

```bash
kill $SERVER_PID
```

- [ ] **Step 2: Commit any final fixes (if needed)**

```bash
git add -A
git commit -m "chore: final integration test cleanup"
```

Skip this step if no changes were needed.
