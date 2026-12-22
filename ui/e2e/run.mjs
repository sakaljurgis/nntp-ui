// Builds the app and runs the checks: node e2e/run.mjs [--no-build] [scenario...]
// Needs Chrome, and the address of the PocketBase server in .env.local.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ui = join(import.meta.dirname, '..');
const outDir = 'dist-e2e';
const appPort = 5199;
const browserPort = 9341; // The first one, each scenario has its own.
const atOnce = 8;
const chrome = process.env.CHROME ?? 'google-chrome';
const shots = process.env.SHOTS ?? ''; // A folder for screenshots.

const vite = (...args) => ['node_modules/vite/bin/vite.js', ...args];
const checks = join(import.meta.dirname, 'checks.mjs');
const args = process.argv.slice(2);
const names = args.filter((arg) => !arg.startsWith('--'));
const scenarios = names.length
  ? names
  : execFileSync(process.execPath, [checks], { encoding: 'utf8' }).trim().split('\n');

if (!args.includes('--no-build')) {
  const options = { cwd: ui, stdio: 'inherit' };
  const out = ['--outDir', outDir, '--logLevel', 'error'];
  execFileSync(process.execPath, vite('build', ...out, '--emptyOutDir'), options);
  execFileSync(
    process.execPath,
    vite('build', '--config', 'sw.vite.config.js', ...out, '--emptyOutDir=false'),
    options
  );
}
if (shots) mkdirSync(shots, { recursive: true });

const waitFor = async (url) => {
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`No answer from ${url}`);
};

const profiles = mkdtempSync(join(tmpdir(), 'e2e-'));

const runScenario = async (name, port) => {
  const profile = join(profiles, name);
  const browser = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${port}`,
      'about:blank',
    ],
    { stdio: 'ignore', detached: true }
  );
  const closed = new Promise((resolve) => browser.on('close', resolve));
  try {
    await waitFor(`http://127.0.0.1:${port}/json/version`);
    return await new Promise((resolve) => {
      const child = spawn(
        process.execPath,
        [checks, name, port, `http://localhost:${appPort}`, shots],
        { timeout: 60000 }
      );
      let output = '';
      child.stdout.on('data', (data) => (output += data));
      child.stderr.on('data', (data) => (output += data));
      child.on('close', (code) =>
        resolve({ failed: code !== 0, output: output || `FAIL ${name}` })
      );
    });
  } catch (error) {
    return { failed: true, output: `FAIL ${name} ${error.message}` };
  } finally {
    process.kill(-browser.pid, 'SIGKILL'); // With its child processes.
    await closed;
  }
};

const server = spawn(
  process.execPath,
  vite('preview', '--outDir', outDir, '--port', String(appPort), '--strictPort'),
  { cwd: ui, stdio: 'ignore' }
);
let failed = false;
try {
  await waitFor(`http://localhost:${appPort}`);
  const queue = scenarios.map((name, i) => [name, browserPort + i]);
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const result = await runScenario(...next);
      failed ||= result.failed;
      console.log(result.output.trim());
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
} finally {
  server.kill();
  // The processes of Chrome can still be writing to them for a moment.
  for (let i = 0; i < 30; i++) {
    try {
      rmSync(profiles, { recursive: true, force: true });
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}
console.log(failed ? 'Some checks failed' : 'All checks passed');
process.exitCode = failed ? 1 : 0;
