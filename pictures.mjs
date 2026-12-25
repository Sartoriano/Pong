// Takes pictures of the page with Chrome, for the reviewer and the pull request: `node pictures.mjs`.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));
if (!chrome) throw new Error('Chrome was not found. Set the variable CHROME to its path.');

// What happens on the page before each picture. A fixed "random" gives the same game each time.
const press = code => `dispatchEvent(new KeyboardEvent('keydown', { code: '${code}' }));`;
const views = {
  start: '',
  playing: press('Enter'),
  paused: `${press('Enter')} setTimeout(() => { ${press('Space')} }, 600);`,
};
const output = join(root, 'pictures');
mkdirSync(output, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'pong-'));
try {
  for (const [name, action] of Object.entries(views)) {
    const html = readFileSync(join(root, 'index.html'), 'utf8')
      .replace('<head>', `<head><base href="file:///${root.replaceAll('\\', '/')}"><script>let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;</script>`)
      .replace('</body>', `<script>${action}</script></body>`);
    const file = join(profile, `${name}.html`);
    writeFileSync(file, html);
    execFileSync(chrome, ['--headless', '--mute-audio', '--hide-scrollbars', `--user-data-dir=${join(profile, 'chrome')}`,
      '--window-size=1280,900', '--virtual-time-budget=1200', `--screenshot=${join(output, `${name}.png`)}`, file], { stdio: 'ignore', timeout: 60000 });
  }
} finally { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
