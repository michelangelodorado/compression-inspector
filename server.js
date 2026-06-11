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

app.use(express.static(path.join(__dirname, 'public')));

function negotiateEncoding(acceptEncoding) {
  if (!acceptEncoding) return 'none';
  if (acceptEncoding.includes('br')) return 'br';
  if (acceptEncoding.includes('gzip')) return 'gzip';
  if (acceptEncoding.includes('deflate')) return 'deflate';
  return 'none';
}

app.get('/api/data', (req, res) => {
  const acceptEncoding = req.headers['accept-encoding'] || '';
  const encoding = negotiateEncoding(acceptEncoding);

  const result = compressPayload(sampleBuffer, encoding);

  res.set('X-Original-Size', String(sampleBuffer.length));
  res.set('X-Compressed-Size', String(result.compressed.length));
  res.set('X-Compression-Algorithm', result.algorithm);
  res.set('X-Compression-Time-Ms', result.timeMs.toFixed(2));
  res.set('X-Accept-Encoding', acceptEncoding);
  res.set('Access-Control-Expose-Headers', 'X-Original-Size, X-Compressed-Size, X-Compression-Algorithm, X-Compression-Time-Ms, X-Accept-Encoding');

  if (result.algorithm !== 'none') {
    res.set('Content-Encoding', result.algorithm);
  }

  res.set('Content-Type', 'application/json');
  res.send(result.compressed);
});

app.listen(PORT, () => {
  console.log(`Compression Inspector running at http://localhost:${PORT}`);
  console.log(`Sample payload size: ${sampleBuffer.length} bytes`);
});
