import { app, net, shell } from 'electron';
import { execFile, spawn } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream } from 'node:stream/web';
import { promisify } from 'node:util';
import type { UpdateCheck, UpdateProgress } from './api';
import { compareVersions, installerName, isInstallerUrl } from './rules';

type Report = (progress: UpdateProgress) => void;

const LATEST = 'https://api.github.com/repos/manuelrdev/plc-simu/releases/latest';
const root = path.join(__dirname, '..');
const run = promisify(execFile);

/** Run git in the app's own folder. Arguments go straight to git, never through a shell. */
async function git(...args: string[]): Promise<string> {
  const { stdout } = await run('git', args, {
    cwd: root,
    timeout: 60_000,
    // Fail instead of waiting for a password nobody can type.
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return stdout.trim();
}

const isClone = (): boolean => !app.isPackaged && existsSync(path.join(root, '.git'));

export async function gitInfo(): Promise<{ gitBranch?: string; gitCommit?: string }> {
  if (!isClone()) return {};
  try {
    const [gitBranch, gitCommit] = await Promise.all([git('rev-parse', '--abbrev-ref', 'HEAD'), git('rev-parse', '--short', 'HEAD')]);
    return { gitBranch, gitCommit };
  } catch {
    return {};
  }
}

export const checkForUpdates = (): Promise<UpdateCheck> => (isClone() ? checkGit() : checkRelease());

async function checkRelease(): Promise<UpdateCheck> {
  const response = await net.fetch(LATEST, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'plc-simu' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`GitHub answered with error ${response.status}. Try again in a few minutes.`);
  const release = (await response.json()) as {
    tag_name: string;
    published_at: string;
    body: string | null;
    assets: { name: string; browser_download_url: string }[];
  };
  const latest = release.tag_name.replace(/^v/, '');
  if (compareVersions(app.getVersion(), latest) >= 0) return { status: 'current', latest };

  // An AppImage tells its app where it is, so a Linux app without that came from the package.
  const debian = process.platform === 'linux' && !process.env.APPIMAGE;
  const wanted = installerName(process.platform, process.arch, debian);
  const asset = release.assets.find((a) => a.name === wanted);
  return {
    status: 'available',
    mode: 'release',
    latest,
    date: release.published_at,
    notes: release.body ?? '',
    asset: asset ? { url: asset.browser_download_url, name: asset.name } : null,
  };
}

async function checkGit(): Promise<UpdateCheck> {
  await git('fetch', 'origin', 'main');
  const incoming = await git('log', '--format=%h %s', 'HEAD..FETCH_HEAD');
  const latest = await git('rev-parse', '--short', 'FETCH_HEAD');
  if (!incoming) return { status: 'current', latest };
  return { status: 'available', mode: 'git', latest, commits: incoming.split('\n').slice(0, 50), blocked: await pullProblem() };
}

/** A reason not to pull, so nobody's own changes are ever at risk. */
async function pullProblem(): Promise<string | null> {
  // Untracked files are safe: git itself refuses to overwrite them.
  if (await git('status', '--porcelain', '--untracked-files=no')) {
    return 'You have uncommitted changes in this folder. Commit or stash them first, then check again.';
  }
  const branch = await git('rev-parse', '--abbrev-ref', 'HEAD');
  if (branch !== 'main') return `You are on the branch "${branch}". Switch to main first, then check again.`;
  if (await git('rev-list', 'FETCH_HEAD..HEAD')) {
    return 'Your main branch has commits that are not on GitHub, so it cannot be fast-forwarded.';
  }
  return null;
}

/** Save the installer to Downloads and open it. The user finishes the installation. */
export async function downloadUpdate(url: string, filename: string, report: Report): Promise<void> {
  if (!isInstallerUrl(url, filename)) throw new Error('That is not a PLC-SIMU installer.');
  const response = await net.fetch(url);
  if (!response.ok || !response.body) throw new Error(`The download failed with error ${response.status}.`);

  const folder = app.getPath('downloads');
  await mkdir(folder, { recursive: true });
  const target = path.join(folder, filename);
  const partial = `${target}.part`;
  const total = Number(response.headers.get('content-length')) || 0;
  let received = 0;
  let shown = -1;
  const meter = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      received += chunk.length;
      const percent = total ? Math.floor((received / total) * 100) : null;
      if (percent !== shown) {
        shown = percent ?? shown;
        report({ percent, line: `Downloading ${filename}` });
      }
      done(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(response.body as ReadableStream), meter, createWriteStream(partial));
    if (total && received !== total) throw new Error('The download was cut off. Try again.');
    await rename(partial, target);
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
  report({ percent: 100, line: `Saved to ${target}` });
  if (filename.endsWith('.AppImage')) {
    // An AppImage is the app itself, not an installer, so show where it is.
    shell.showItemInFolder(target);
    return;
  }
  const problem = await shell.openPath(target);
  if (problem) throw new Error(`The installer is in your Downloads folder, but it did not open: ${problem}`);
}

export async function pullGitUpdate(report: Report): Promise<void> {
  if (!isClone()) throw new Error('This app does not run from a Git folder.');
  await git('fetch', 'origin', 'main');
  const problem = await pullProblem();
  if (problem) throw new Error(problem);

  const lock = () => readFile(path.join(root, 'package-lock.json'), 'utf8').catch(() => '');
  const before = await lock();
  report({ percent: null, line: '$ git pull --ff-only origin main' });
  for (const line of (await git('pull', '--ff-only', 'origin', 'main')).split('\n')) report({ percent: null, line });
  if ((await lock()) !== before) await npm(['install', '--no-fund', '--no-audit'], report);
  await npm(['run', 'build'], report);
}

/** Run a fixed npm command and pass its output on, line by line. */
function npm(args: string[], report: Report): Promise<void> {
  report({ percent: null, line: `$ npm ${args.join(' ')}` });
  return new Promise((resolve, reject) => {
    // npm is a batch file on Windows, which needs a shell. The arguments are constants from this file.
    const child = spawn('npm', args, { cwd: root, shell: process.platform === 'win32' });
    const show = (data: Buffer) => {
      for (const line of data.toString().split(/\r?\n/)) {
        const text = line.replace(/\u001b\[[\d;]*m/g, '').trimEnd();
        if (text) report({ percent: null, line: text });
      }
    };
    child.stdout.on('data', show);
    child.stderr.on('data', show);
    child.once('error', () => reject(new Error('npm was not found. Install Node.js 22 or later, then try again.')));
    child.once('close', (code) => (code === 0 ? resolve() : reject(new Error(`npm ${args.join(' ')} failed. See the log above.`))));
  });
}
