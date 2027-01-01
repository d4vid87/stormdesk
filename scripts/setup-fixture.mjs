import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

export async function checkSetupFixture(name, seed, marker) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    try {
      const file = path === '/fixtures/' + name + '-check.js' ? join(root, 'scripts', path) : join(root, 'site', path === '/' ? 'index.html' : path);
      let body = await readFile(file);
      if (path === '/') body = Buffer.from(body.toString().replace('</head>', seed + '</head>')
        .replace('</body>', '<script type="module" src="/fixtures/' + name + '-check.js"></script></body>'));
      res.setHeader('Content-Type', path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : path.endsWith('.svg') ? 'image/svg+xml' : 'text/html');
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const profile = await mkdtemp(join(tmpdir(), 'stormdesk-' + name + '-'));
  try {
    await mkdir(join(root, 'shots'), { recursive: true });
    for (const size of ['1280,900', '412,915']) {
      const browser = spawn(process.env.CHROME || 'chromium', ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
        '--user-data-dir=' + join(profile, size), '--window-size=' + size, '--virtual-time-budget=5000', '--dump-dom',
        '--screenshot=' + join(root, 'shots', name + '-' + size.replace(',', 'x') + '.png'),
        `http://127.0.0.1:${server.address().port}/?full=1`]);
      let dom = '', errors = '';
      browser.stdout.on('data', chunk => { dom += chunk; });
      browser.stderr.on('data', chunk => { errors += chunk; });
      const timer = setTimeout(() => browser.kill(), 60000);
      const exit = await new Promise(resolve => browser.on('close', resolve));
      clearTimeout(timer);
      assert.equal(exit, 0, errors.slice(-1500));
      assert.equal(dom.match(new RegExp('data-' + marker + '="([^"]*)"'))?.[1], 'ok', errors.slice(-1500));
    }
  } finally {
    server.close();
    await rm(profile, { recursive: true, force: true });
  }
}
