// Build-time prerendering: turns the SPA shell in build/ into one static
// HTML file per route in src/seo/routes.json, plus build/404.html and
// build/sitemap.xml. Runs only as part of `npm run build`.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer, { TimeoutError } from 'puppeteer';

const frontendDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
const buildDir = join(frontendDir, 'build');
const CANONICAL_ORIGIN = 'https://michielo.com';
const API_TIMEOUT_MS = 10000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const routes = JSON.parse(
  await readFile(join(frontendDir, 'src', 'seo', 'routes.json'), 'utf8')
);

function startStaticServer(shellHtml) {
  return new Promise((resolvePromise) => {
    const server = createServer(async (req, res) => {
      try {
        const urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
        const filePath = join(buildDir, urlPath);
        // Only serve files that actually exist inside build/; everything
        // else gets the original SPA shell so client-side routing works.
        if (urlPath !== '/' && filePath.startsWith(buildDir) && existsSync(filePath)) {
          const body = await readFile(filePath);
          res.writeHead(200, { 'Content-Type': CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream' });
          res.end(body);
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(shellHtml);
      } catch {
        res.writeHead(500);
        res.end();
      }
    });
    server.listen(0, '127.0.0.1', () => resolvePromise({ server, port: server.address().port }));
  });
}

// The API only sends CORS headers for https://michielo.com, so browser
// fetches from the local prerender server are blocked. Proxy API requests
// through Node instead: the fetch happens server-side (no CORS), and the
// response is handed back to the page with an allow-origin header.
async function installApiProxy(page) {
  await page.setRequestInterception(true);
  page.on('request', async (request) => {
    const url = request.url();
    if (!url.startsWith('https://api.michielo.com/')) {
      await request.continue().catch(() => {});
      return;
    }
    try {
      const upstream = await fetch(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      });
      const body = Buffer.from(await upstream.arrayBuffer());
      await request.respond({
        status: upstream.status,
        headers: {
          'content-type': upstream.headers.get('content-type') ?? 'application/json',
          'access-control-allow-origin': '*',
        },
        body,
      }).catch(() => {});
    } catch {
      await request
        .respond({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'API proxy failed' }),
        })
        .catch(() => {});
    }
  });
}

async function captureRoute(page, url, { waitReady = true } = {}) {
  let warning = null;
  try {
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
  } catch (error) {
    // A slow API can keep the network busy past the timeout even though the
    // app has rendered. Save the page as it is, but only if React mounted.
    if (!(error instanceof TimeoutError)) throw error;
    const rendered = await page.evaluate(
      () => (document.getElementById('root')?.childElementCount ?? 0) > 0
    );
    if (!rendered) throw error;
    warning = 'timed out waiting for the network to go idle';
  }
  if (waitReady) {
    try {
      await page.waitForSelector('[data-prerender-ready]', { timeout: 15000 });
    } catch {
      warning = 'timed out waiting for [data-prerender-ready]';
    }
  }
  const html = await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
    // The impact counter may still be animating; save its final value.
    const counter = document.querySelector('[data-total]');
    if (counter) {
      counter.textContent = Number(counter.dataset.total).toLocaleString('en-US');
    }
    const counts = {
      title: document.querySelectorAll('title').length,
      description: document.querySelectorAll('meta[name="description"]').length,
      canonical: document.querySelectorAll('link[rel="canonical"]').length,
    };
    if (counts.title !== 1 || counts.description !== 1 || counts.canonical !== 1) {
      throw new Error(`head-tag check failed: ${JSON.stringify(counts)}`);
    }
    return '<!DOCTYPE html>' + document.documentElement.outerHTML;
  });
  return { html, warning };
}

async function main() {
  const shellHtml = await readFile(join(buildDir, 'index.html'), 'utf8');
  const { server, port } = await startStaticServer(shellHtml);

  const launchArgs = [];
  if ((typeof process.getuid === 'function' && process.getuid() === 0) || process.env.CI) {
    launchArgs.push('--no-sandbox');
  }

  let browser;
  try {
    browser = await puppeteer.launch({ args: launchArgs, headless: true });
  } catch (error) {
    console.error('prerender: failed to launch browser:', error);
    server.close();
    process.exit(1);
  }

  const captured = [];
  try {
    for (const route of routes) {
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
      await installApiProxy(page);
      try {
        const { html, warning } = await captureRoute(page, `http://127.0.0.1:${port}${route.path}`);
        captured.push({ path: route.path, html, warning });
      } catch (error) {
        // Head-tag checks and home-page load failures are fatal; other
        // load failures are warnings and fall back to the shell.
        if (route.path === '/' || error.message.includes('head-tag check')) {
          console.error(`prerender: ${route.path} failed:`, error);
          throw error;
        }
        console.warn(`prerender: ${route.path} warning: ${error.message}`);
        captured.push({ path: route.path, html: shellHtml, warning: error.message });
      } finally {
        await page.close();
      }
    }

    // 404 page: render a path that matches the * route.
    const notFoundPage = await browser.newPage();
    await notFoundPage.setViewport({ width: 1280, height: 800 });
    await notFoundPage.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
    await installApiProxy(notFoundPage);
    try {
      const { html, warning } = await captureRoute(notFoundPage, `http://127.0.0.1:${port}/__not-found__`, { waitReady: false });
      if (!html.includes('name="robots"') || !html.includes('noindex')) {
        throw new Error('prerender: 404 page is missing the noindex robots meta tag');
      }
      captured.push({ path: '/__not-found__', html, warning });
    } finally {
      await notFoundPage.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  // Write everything only after all captures succeeded, so the server never
  // serves a half-written prerendered file mid-run.
  for (const { path, html, warning } of captured) {
    let outPath;
    if (path === '/') {
      outPath = join(buildDir, 'index.html');
    } else if (path === '/__not-found__') {
      outPath = join(buildDir, '404.html');
    } else {
      outPath = join(buildDir, path.slice(1), 'index.html');
      await mkdir(join(buildDir, path.slice(1)), { recursive: true });
    }
    await writeFile(outPath, html);
    console.log(`prerender: ${path} ${Buffer.byteLength(html)} bytes ${warning ? `warning: ${warning}` : 'ok'}`);
  }

  const lastmod = new Date().toISOString().slice(0, 10);
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...routes.map(
      (route) =>
        `  <url>\n    <loc>${CANONICAL_ORIGIN}${route.path === '/' ? '/' : route.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`
    ),
    '</urlset>',
    '',
  ].join('\n');
  await writeFile(join(buildDir, 'sitemap.xml'), sitemap);
  console.log(`prerender: sitemap.xml ${Buffer.byteLength(sitemap)} bytes ok`);
}

main().catch((error) => {
  console.error('prerender: failed:', error);
  process.exit(1);
});
