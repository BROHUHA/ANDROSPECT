// Androspect Production Server
// Serves the pre-built frontend (dist/) and proxies API calls to build-server.js
// This replaces the Vite dev server for production/portable deployments.
// Only requires Node.js — no npm, no Vite, no build step.
//
// Architecture:
//   Port 1420 → this server (static files + /api/* proxy)
//   Port 3001 → build-server.js (APK build pipeline, started by start.bat)
//   Port 42474 → server.js (C2 Socket.io, started by start.bat)

const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');

const PORT = 1420;
const BUILD_SERVER_PORT = 3001;

// Resolve paths relative to this script's location
const SIDECAR_DIR = __dirname;
const APP_ROOT = path.join(SIDECAR_DIR, '..');
const DIST_DIR = path.join(APP_ROOT, 'dist');

// MIME type map for serving static files
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.map': 'application/json',
};

function log(msg) {
  const ts = new Date().toLocaleTimeString();
  console.log(`[serve ${ts}] ${msg}`);
}

// Check if a port is already in use
function isPortInUse(port) {
  return new Promise((resolve) => {
    const tester = net.createServer()
      .once('error', (err) => {
        if (err.code === 'EADDRINUSE') resolve(true);
        else resolve(false);
      })
      .once('listening', () => {
        tester.once('close', () => resolve(false)).close();
      })
      .listen(port, '127.0.0.1');
  });
}

// Serve a static file from dist/
function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = new URL(req.url, `http://localhost:${PORT}`).pathname;
  } catch (e) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  // Default to index.html for SPA routing
  if (urlPath === '/') {
    urlPath = '/index.html';
  }

  // Decode URI components (handle %20 spaces etc.)
  try {
    urlPath = decodeURIComponent(urlPath);
  } catch (e) { /* keep as-is */ }

  let filePath = path.join(DIST_DIR, urlPath);

  // Security: prevent directory traversal
  const resolvedPath = path.resolve(filePath);
  const resolvedDist = path.resolve(DIST_DIR);
  if (!resolvedPath.startsWith(resolvedDist)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // If file doesn't exist, serve index.html for SPA client-side routing
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  // Cache static assets aggressively (they have content hashes in filenames)
  const cacheControl = (ext === '.html' || ext === '')
    ? 'no-cache, no-store, must-revalidate'
    : 'public, max-age=31536000, immutable';

  const content = fs.readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': content.length,
    'Cache-Control': cacheControl,
  });
  res.end(content);
}

// Proxy a request to the build server with proper SSE streaming support
function proxyToBuildServer(req, res) {
  const proxyUrl = new URL(`http://127.0.0.1:${BUILD_SERVER_PORT}${req.url}`);

  const options = {
    hostname: '127.0.0.1',
    port: BUILD_SERVER_PORT,
    path: proxyUrl.pathname + proxyUrl.search,
    method: req.method,
    headers: {
      ...req.headers,
      host: `127.0.0.1:${BUILD_SERVER_PORT}`,
    },
  };

  // Remove transfer-encoding to prevent conflicts
  delete options.headers['transfer-encoding'];

  const proxyReq = http.request(options, (proxyRes) => {
    const isSSE = (proxyRes.headers['content-type'] || '').includes('text/event-stream');

    // Build response headers
    const headers = {};
    for (const [key, val] of Object.entries(proxyRes.headers)) {
      headers[key] = val;
    }
    // Ensure CORS
    headers['access-control-allow-origin'] = '*';

    // For SSE: disable any buffering/caching
    if (isSSE) {
      headers['cache-control'] = 'no-cache, no-transform';
      headers['connection'] = 'keep-alive';
      headers['x-accel-buffering'] = 'no';
    }

    res.writeHead(proxyRes.statusCode, headers);

    if (isSSE) {
      // SSE: flush each chunk immediately for real-time streaming
      proxyRes.on('data', (chunk) => {
        if (!res.writableEnded && !res.destroyed) {
          res.write(chunk);
        }
      });
      proxyRes.on('end', () => {
        if (!res.writableEnded && !res.destroyed) {
          res.end();
        }
      });
    } else {
      // Normal response: pipe through
      proxyRes.pipe(res, { end: true });
    }
  });

  proxyReq.on('error', (err) => {
    if (res.writableEnded || res.destroyed) return;
    log(`Proxy error: ${err.message}`);
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      error: 'Build server is not running. It should start automatically with Androspect.',
      details: err.message,
    }));
  });

  // Handle client disconnect (e.g. user closes browser during build)
  res.on('close', () => {
    proxyReq.destroy();
  });

  // Disable request timeout for long builds (apktool can take 30+ seconds)
  proxyReq.setTimeout(0);

  // Forward request body (for POST requests like /api/upload)
  req.pipe(proxyReq, { end: true });
}

// Main HTTP server
const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://localhost:${PORT}`);
  } catch (e) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  // Proxy API requests to build server
  if (url.pathname.startsWith('/api/')) {
    proxyToBuildServer(req, res);
    return;
  }

  // Serve static frontend
  serveStatic(req, res);
});

// Disable server timeout for SSE long-polling connections
server.timeout = 0;
server.keepAliveTimeout = 0;

// Start with port conflict detection
async function start() {
  // Check if dist/ exists
  if (!fs.existsSync(DIST_DIR) || !fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    log('ERROR: dist/ directory not found or has no index.html!');
    log('  The frontend must be pre-built. Run: npm run build');
    log('  Or use package.bat to create a portable package.');
    process.exit(1);
  }

  // Check for port conflicts
  const portBusy = await isPortInUse(PORT);
  if (portBusy) {
    log(`ERROR: Port ${PORT} is already in use!`);
    log('  Another Androspect instance or Vite dev server may be running.');
    log('  Stop it first with stop.bat, or run:');
    log(`    netstat -ano | findstr :${PORT}`);
    process.exit(1);
  }

  server.listen(PORT, () => {
    log(`Androspect production server running at http://localhost:${PORT}`);
    log(`Serving frontend from: ${DIST_DIR}`);
    log(`Proxying /api/* to build server at port ${BUILD_SERVER_PORT}`);
    log(`Output APKs saved to: ${process.env.USERPROFILE || '~'}\\Downloads\\Androspect\\`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      log(`Port ${PORT} already in use — stop other instances first`);
    } else {
      log(`Server error: ${err.message}`);
    }
    process.exit(1);
  });
}

start();
