/**
 * Start a built app, write a ladder program through the real UI, run it and pass the auto-test.
 * Usage: node scripts/smoke.mjs <path to executable> [extra arguments]
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const PORT = 9333;

/** Launch the app and return a small remote control for its page (Chrome DevTools Protocol). */
export async function launch(executable, args = []) {
  const profile = await mkdtemp(path.join(tmpdir(), 'plc-simu-'));
  // Keep animating when another window covers the app.
  const awake = ['--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  const child = spawn(executable, [...args, ...awake, `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`], { stdio: 'inherit' });

  let failure = '';
  child.once('error', (error) => { failure = error.message; });
  child.once('exit', (code) => { failure ||= `It exited with code ${code}.`; });
  let target;
  for (let i = 0; i < 120 && !target && !failure; i++) {
    await sleep(250);
    const pages = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).catch(() => []);
    target = pages.find((p) => p.type === 'page' && p.url.startsWith('file:'));
  }
  if (!target) {
    child.kill();
    throw new Error(`The app window did not open. ${failure}`);
  }

  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  const pending = new Map();
  const errors = [];
  let nextId = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args.map((a) => a.value ?? a.description).join(' '));
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
  await send('Runtime.enable');
  await send('Log.enable');

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`Timed out waiting for: ${what}`);
  };
  /** Centre of the first visible element that matches a selector, optionally by exact text. */
  const locate = async (selector, text) => {
    const find = `[...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.getClientRects().length && (${JSON.stringify(text ?? null)} === null || e.textContent.trim() === ${JSON.stringify(text ?? '')}))`;
    await until(`!!${find}`, `${selector} ${text ?? ''}`);
    return evaluate(`(() => { const e = ${find}; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  };
  const mouse = (type, { x, y }) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });

  return {
    send, evaluate, until, locate, mouse, errors,
    press: async (selector, text) => mouse('mousePressed', await locate(selector, text)),
    release: async (selector, text) => mouse('mouseReleased', await locate(selector, text)),
    click: async (selector, text) => {
      const at = await locate(selector, text);
      await mouse('mousePressed', at);
      await mouse('mouseReleased', at);
    },
    type: (text) => send('Input.insertText', { text }),
    enter: async () => {
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    },
    openLab: (id) =>
      evaluate(`(() => { const s = document.querySelector('select[aria-label="Experiment"]'); s.value = '${id}'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`),
    close: async () => {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      socket.close();
      child.kill();
      await exited;
      await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
    },
  };
}

async function smoke(executable, args) {
  const app = await launch(executable, args);
  try {
    await app.until(`!!document.querySelector('select[aria-label="Experiment"]')`, 'the app to render').catch((error) => {
      throw new Error(`${error.message}\n${app.errors.join('\n')}`);
    });
    // Every lab must open without an error.
    for (let id = 1; id <= 20; id++) {
      await app.openLab(id);
      await app.until(`document.querySelectorAll('main').length === 1 && document.querySelector('aside[aria-label="Lab guide"]') !== null`, `lab ${id} to open cleanly`);
    }

    // Experiment 4, written the way a student would.
    await app.openLab(4);
    const program = [
      [['XIC', 'I:0/0'], ['XIC', 'I:0/3'], ['OTE', 'O:0/0']],
      [['XIC', 'O:0/0'], ['OTE', 'O:0/1']],
      [['XIO', 'O:0/0'], ['OTE', 'O:0/2']],
    ];
    let placed = 0;
    for (const [i, rung] of program.entries()) {
      if (i > 0) await app.click('main button', '+ Rung');
      for (const [op, address] of rung) {
        await app.click('main button', op);
        await app.until(`document.activeElement.closest('section')?.getAttribute('aria-label') === 'Instruction properties'`);
        await app.type(address);
        await app.enter();
        placed++;
        await app.until(`document.querySelectorAll('[data-node]').length === ${placed}`);
      }
    }

    await app.click('main button', 'RUN');
    const motor = `document.querySelector('[aria-label^="Conveyor "]').getAttribute('aria-label').startsWith('Conveyor running')`;
    await app.until(`!(${motor}) && document.body.textContent.includes('NO FAULTS')`);
    await app.press('aside button', 'GREEN PB');
    await app.until(motor, 'the motor to run while green is held');
    await app.release('aside button', 'GREEN PB');
    await app.until(`!(${motor})`, 'the motor to stop after green is released');

    await app.click('main button', 'PROGRAM');
    await app.click('[role=tab]', 'Auto-Test');
    await app.click('aside button', 'Run Auto-Test');
    await app.until(`document.body.textContent.includes('All tests passed')`);

    if (app.errors.length) throw new Error(`Errors in the page:\n${app.errors.join('\n')}`);
    console.log('Smoke test passed.');
  } finally {
    await app.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [executable, ...args] = process.argv.slice(2);
  await smoke(executable, args);
}
