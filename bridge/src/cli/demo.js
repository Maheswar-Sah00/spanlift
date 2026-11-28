// spanlift demo up|status|down: runs ./spanlift.sh from a repo checkout (the full
// Docker demo: self-hosted Flagsmith, the OpenTelemetry Demo shop, Spanlift, Ollama).

import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = 'https://github.com/Maheswar-Sah00/spanlift';

function checkoutAbove(start) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, 'spanlift.sh')) && existsSync(join(dir, 'infra'))) return dir;
    const up = dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

/** The repo checkout: the current directory (or a parent), else the one this CLI runs from. */
export function locateCheckout(cwd = process.cwd()) {
  return checkoutAbove(cwd) || checkoutAbove(fileURLToPath(new URL('../../..', import.meta.url)));
}

/** bash to run spanlift.sh with. On Windows, Git Bash: WSL's bash.exe would not see the checkout's paths. */
export function bashPath(env = process.env) {
  if (env.SPANLIFT_BASH) return env.SPANLIFT_BASH;
  if (process.platform !== 'win32') return 'bash';
  const roots = [env.ProgramFiles, env['ProgramW6432'], env['ProgramFiles(x86)'], env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs')];
  return roots.filter(Boolean).map((r) => join(r, 'Git', 'bin', 'bash.exe')).find((p) => existsSync(p)) || 'bash';
}

export function runDemo(argv, { env = process.env, cwd = process.cwd(), stdout = process.stdout, stderr = process.stderr } = {}) {
  const [sub, ...extra] = argv;
  if (!['up', 'status', 'down'].includes(sub) || extra.length) {
    throw Object.assign(new Error(sub ? `unknown demo step "${argv.join(' ')}"` : 'say which: up, status or down'), { usage: true });
  }
  const repo = locateCheckout(cwd);
  if (!repo) {
    stdout.write(`The demo runs from a checkout of the Spanlift repo (Docker Desktop with ~8 GB, Node 20+, Git, bash):\n\n`
      + `  git clone ${REPO} && cd spanlift\n  spanlift demo ${sub}        # or: ./spanlift.sh ${sub}\n`);
    return 1;
  }
  const bash = bashPath(env);
  return new Promise((done) => {
    const child = spawn(bash, ['./spanlift.sh', sub], { cwd: repo, stdio: 'inherit', env });
    const ignore = () => {}; // Ctrl-C reaches the script too; wait for it to stop
    process.on('SIGINT', ignore);
    child.on('error', (err) => {
      process.off('SIGINT', ignore);
      stderr.write(err.code === 'ENOENT'
        ? `Couldn't find bash to run ${join(repo, 'spanlift.sh')}. Install Git (Git Bash on Windows) or set SPANLIFT_BASH.\n`
        : `${err.message}\n`);
      done(70);
    });
    child.on('exit', (code, signal) => {
      process.off('SIGINT', ignore);
      done(code ?? (signal ? 130 : 1));
    });
  });
}
