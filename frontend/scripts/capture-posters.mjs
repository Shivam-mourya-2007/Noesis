import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const OUT_DIR = resolve(import.meta.dirname, '../src/assets/about/posters');
const PROGRESS_POINTS = [0.1, 0.3, 0.5, 0.7, 0.9];
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

mkdirSync(OUT_DIR, { recursive: true });
const userDataDir = mkdtempSync(join(tmpdir(), 'chrome-posters-'));

// Start Vite dev server for /dev/macbook
const vite = spawn('npm', ['run', 'dev', '--', '--port', '5179', '--strictPort'], {
  cwd: resolve(import.meta.dirname, '..'),
  shell: true,
  stdio: 'ignore'
});

const chrome = spawn(
  CHROME_PATH,
  [
    '--headless=new',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=9236',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ],
  { stdio: 'ignore' }
);

async function waitForUrl(url, retries = 40) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

try {
  await waitForUrl('http://localhost:5179/dev/macbook/');
  const res = await waitForUrl('http://127.0.0.1:9236/json/list');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page');
  if (!page?.webSocketDebuggerUrl) throw new Error('No Chrome page found');

  const cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1120,
    height: 840,
    deviceScaleFactor: 1,
    mobile: false
  });

  for (let i = 0; i < PROGRESS_POINTS.length; i++) {
    const p = PROGRESS_POINTS[i];
    await cdp.send('Page.navigate', {
      url: `http://localhost:5179/dev/macbook/?p=${p}`
    });

    for (let t = 0; t < 40; t++) {
      const check = await cdp.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `document.body.dataset.posterReady === '1'`
      });
      if (check.result.value) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    await new Promise((r) => setTimeout(r, 350));

    const shot = await cdp.send('Page.captureScreenshot', {
      format: 'webp',
      quality: 86
    });
    const outFile = join(OUT_DIR, `poster-${i}.webp`);
    writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
    console.log(`Captured poster-${i}.webp (p=${p})`);
  }

  cdp.close();
} finally {
  chrome.kill();
  vite.kill();
  try {
    rmSync(userDataDir, { recursive: true, force: true });
  } catch {}
}
