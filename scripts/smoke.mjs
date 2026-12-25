/**
 * Start a built app and use it like a student: Home, Settings, wiring, a ladder program and its auto-test, and an exam.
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
  for (let i = 0; i < 240 && !target && !failure; i++) {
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

const TITLE = `document.querySelector('main h1')?.textContent`;

/** Contrast of an element's text with its own background (WCAG 2). */
const contrastOf = (selector, text) => `(() => {
  const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.textContent.trim() === ${JSON.stringify(text)});
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const luminance = (color) => {
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const { color, backgroundColor } = getComputedStyle(element);
  const [low, high] = [luminance(color), luminance(backgroundColor)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
})()`;

async function smoke(executable, args) {
  const app = await launch(executable, args);
  try {
    await app.until(`${TITLE} === 'Welcome to PLC-SIMU'`, 'the Home screen').catch((error) => {
      throw new Error(`${error.message}\n${app.errors.join('\n')}`);
    });

    // First start: the tour, then Settings.
    await app.click('dialog button', 'Skip');
    await app.click('header button[aria-label^="Settings"]');
    await app.until(`document.querySelector('dialog[open] h2')?.textContent === 'Settings'`, 'Settings to open');
    await app.click('dialog button', 'Dark');
    await app.until(`document.documentElement.classList.contains('dark')`, 'the dark theme');
    await app.click('dialog button', 'Light');
    await app.click('dialog button[aria-label="Close"]');

    // Home to Lab 1, and one real circuit on the panel.
    await app.click('[data-lab="1"]');
    await app.click('dialog button', 'Start wiring');
    const circuit = [['PS.+', 'S1.3'], ['S1.4', 'GL.1'], ['GL.2', 'PS.-'], ['PS.+', 'S2.1'], ['S2.2', 'RL.1'], ['RL.2', 'PS.-']];
    for (const [i, ends] of circuit.entries()) {
      for (const terminal of ends) await app.click(`[aria-label^="Terminal ${terminal} "]`);
      await app.until(`document.querySelectorAll('[data-wire]').length === ${i + 1}`, `wire ${ends.join(' to ')}`);
    }
    await app.click('[role=tab]', 'Auto-Test');
    await app.click('aside button', 'Run Auto-Test');
    await app.until(`document.body.textContent.includes('All tests passed')`, 'Lab 1 to pass');

    // Every lesson, every instruction page, every lab and every sandbox must open without an error.
    await app.click('header button', 'Home');
    await app.click('header button', 'PLC Academy');
    const topics = await app.evaluate(`document.querySelectorAll('nav[aria-label="Academy topics"] button').length`);
    if (topics !== 40) throw new Error(`The Academy lists ${topics} topics instead of 40.`);
    for (let i = 0; i < topics; i++) {
      await app.evaluate(`document.querySelectorAll('nav[aria-label="Academy topics"] button')[${i}].click()`);
      await app.until(`document.querySelectorAll('nav[aria-label="Academy topics"] button')[${i}].getAttribute('aria-current') === 'page' && !!document.querySelector('article h1')`, `topic ${i}`);
    }
    await app.click('header button', 'Home');
    await app.click('[data-lab="4"]');
    for (const id of [...Array(20).keys()].map((n) => n + 1).concat(101, 102, 103, 104, 105, 106)) {
      await app.openLab(id);
      await app.until(`document.querySelectorAll('main').length === 1 && document.querySelector('aside[aria-label="Lab guide"]') !== null`, `lab ${id} to open cleanly`);
    }

    // Experiment 4, written the way a student would.
    await app.openLab(4);
    const program = [
      [['XIO', 'I:0/0'], ['OTE', 'O:0/0']],
      [['XIC', 'I:0/0'], ['OTE', 'O:0/1']],
    ];
    let placed = 0;
    for (const [i, rung] of program.entries()) {
      if (i > 0) await app.click('main button', 'Rung');
      for (const [op, address] of rung) {
        await app.click('main button', op);
        await app.until(`document.activeElement.closest('section')?.getAttribute('aria-label') === 'Instruction properties'`);
        await app.type(address);
        await app.enter();
        placed++;
        await app.until(`document.querySelectorAll('[data-node]').length === ${placed}`);
      }
    }

    const lamp = (n) => `!!document.querySelector('aside [aria-label="LAMP ${n} on"]')`;
    await app.click('main button', 'RUN');
    await app.until(`${lamp(1)} && !${lamp(2)} && document.body.textContent.includes('NO FAULTS')`, 'lamp 1 to be on at rest');
    await app.press('aside button', 'PUSHBUTTON');
    await app.until(`!${lamp(1)} && ${lamp(2)}`, 'the lamps to swap while the button is held');
    await app.release('aside button', 'PUSHBUTTON');
    await app.until(`${lamp(1)} && !${lamp(2)}`, 'the lamps to swap back');

    await app.click('main button', 'STEP');
    await app.click('main button', 'Step 1 scan');
    await app.until(`/Scan \\d/.test(document.querySelector('[aria-label="Scan cycle explainer"]').textContent)`, 'the scan explainer');

    await app.click('main button', 'PROGRAM');
    await app.click('[role=tab]', 'Auto-Test');
    for (const theme of ['dark', 'light']) {
      await app.click(`header button[aria-label="Use the ${theme} theme"]`);
      await app.until(`document.documentElement.classList.contains('dark') === ${theme === 'dark'}`);
      await sleep(300); // colours fade
      const contrast = await app.evaluate(contrastOf('aside button', 'Run Auto-Test'));
      if (contrast < 4.5) throw new Error(`Run Auto-Test has a contrast of only ${contrast.toFixed(2)} in the ${theme} theme.`);
    }
    await app.click('aside button', 'Run Auto-Test');
    await app.until(`document.body.textContent.includes('All tests passed')`, 'Lab 4 to pass');
    await app.click('header button', 'Home');
    await app.until(`document.body.textContent.includes('2 of 20 Labs Passed') && document.querySelector('[data-lab="4"]').textContent.includes('Passed Auto-Test')`, 'progress on the Home screen');

    // Unit 1 exam: study mode explains an answer, and the Academy opens beside it without losing the exam.
    await app.click('[data-exam="1"]');
    await app.click('main button', 'Start Study Mode');
    await app.click('main button[data-option="b"]');
    await app.until(`document.querySelector('main').textContent.includes('Step by step')`, 'the explanation in study mode');
    await app.click('main button', 'Review in PLC Academy');
    await app.until(`!!document.querySelector('dialog[open] article h1')`, 'the Academy drawer');
    await app.click('dialog button[aria-label="Close"]');
    await app.until(`document.querySelector('main').textContent.includes('1 of 25 answered')`, 'the exam to be as it was');
    await app.evaluate(`window.confirm = () => true`);
    await app.click('main button', 'Finish');
    await app.until(`document.querySelector('main h1')?.textContent === 'Study Mode finished'`, 'the study results');

    // Then the graded exam. Option "a" is the right one in the question bank. The first five are answered wrongly.
    await app.click('main button', 'Back to the start of this exam');
    await app.click('main button', 'Start Graded Exam');
    for (let i = 0; i < 25; i++) {
      await app.until(`document.querySelector('main').textContent.includes('Question ${i + 1} of 25')`, `question ${i + 1}`);
      await app.click(`main button[data-option="${i < 5 ? 'b' : 'a'}"]`);
      await app.until(`document.querySelector('main').textContent.includes('${i + 1} of 25 answered')`, `answer ${i + 1}`);
      if (i < 24) await app.click('main button', 'Next');
    }
    await app.click('main button', 'Submit Exam');
    await app.until(`${TITLE} === 'Exam passed!' && document.querySelector('main').textContent.includes('80%')`, 'the exam to pass with 80%');
    await app.until(`document.querySelectorAll('main details').length === 5`, 'the five missed questions');
    await app.click('header button', 'Home');
    await app.until(`document.body.textContent.includes('1 of 5 Unit Exams Passed') && document.querySelector('[data-exam="1"]').textContent.includes('best 80%')`, 'the exam result on the Home screen');

    // Starting over removes wires, programs, passed marks and old test results, also from the lab that is open.
    await app.click('[data-lab="1"]');
    await app.click('[role=tab]', 'Auto-Test');
    await app.until(`document.querySelectorAll('[data-wire]').length === ${circuit.length}`, 'the wires of lab 1');
    await app.click('header button[aria-label^="Settings"]');
    await app.click('dialog button', 'Reset Lab Progress');
    await app.click('dialog button[aria-label="Close"]');
    await app.until(`document.querySelectorAll('[data-wire]').length === 0`, 'the wires to be removed');
    await app.openLab(4);
    await app.until(`document.querySelectorAll('[data-node]').length === 0`, 'the program to be removed');
    await app.click('header button', 'Home');
    await app.until(`document.body.textContent.includes('0 of 20 Labs Passed') && ![...document.querySelectorAll('[data-lab]')].some((c) => /Passed|In Progress/.test(c.textContent))`, 'all labs to be not started');
    await app.until(`document.body.textContent.includes('1 of 5 Unit Exams Passed')`, 'the exam result to be kept');
    await app.click('header button[aria-label^="Settings"]');
    await app.click('dialog button', 'Reset Exam Scores');
    await app.click('dialog button[aria-label="Close"]');
    await app.until(`document.body.textContent.includes('0 of 5 Unit Exams Passed')`, 'the exam scores to be deleted');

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
