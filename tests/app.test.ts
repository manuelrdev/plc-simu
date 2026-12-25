import { describe, expect, it } from 'vitest';
import { compareVersions, installerName, isInstallerUrl, isProjectName, isRepoUrl } from '../electron/rules';
import { COMMANDS } from '../src/academy/commands';
import { LESSON_TEXT } from '../src/academy/lessons';
import { LESSONS } from '../src/academy/topics';
import { OPS, type Op } from '../src/engine/instructions';
import { ladder } from '../src/engine/mnemonic';
import { Plc } from '../src/engine/plc';
import { validate } from '../src/engine/validate';
import { emptyProject, emptyWork, parseProject, serialize } from '../src/project';
import { DEFAULTS, parseSettings } from '../src/settings';
import { solveRelay, wireCurrents, wireRoles, type Wire } from '../src/sim/relay';
import { scanReport, snapshot } from '../src/sim/scan-report';

const errors = (text: string) => validate(ladder(text)).filter((i) => i.level === 'error').map((i) => i.message);

describe('PLC Academy', () => {
  it.each(Object.keys(OPS) as Op[])('explains %s with a valid example that uses it', (op) => {
    const command = COMMANDS[op];
    expect(command.operands).toHaveLength(OPS[op].params.length);
    expect(command.example).toContain(op);
    expect(errors(command.example)).toEqual([]);
  });

  it.each(LESSONS.map((l) => l.id))('lesson "%s" has text and a valid program', (id) => {
    const lesson = LESSON_TEXT[id];
    expect(lesson.body.length).toBeGreaterThan(0);
    if (lesson.demo) expect(errors(lesson.demo.program)).toEqual([]);
  });
});

describe('project files', () => {
  const work = { rungs: ladder('XIC I:0/3 OTE O:0/0 // Run'), symbols: { 'B3:0/1': 'READY' }, wires: [['PS.+', 'S1.3']] as Wire[] };

  it('keeps work and progress', () => {
    const project = { labs: { 5: work, 101: emptyWork() }, passed: [4, 5], steps: { 5: [0, 2] }, exams: { 1: { attempts: 2, best: 84, last: 80, missed: ['u1-03'] } } };
    expect(parseProject(serialize(project))).toEqual(project);
  });
  it('opens files from version 1, which had no progress', () => {
    const old = JSON.stringify({ format: 'plcsimu', version: 1, labs: { 5: work } });
    expect(parseProject(old)).toEqual({ ...emptyProject(), labs: { 5: work } });
  });
  it('opens files from version 2.0, which had no exams', () => {
    const old = JSON.stringify({ format: 'plcsimu', version: 2, labs: { 5: work }, passed: [5], steps: {} });
    expect(parseProject(old)).toEqual({ ...emptyProject(), labs: { 5: work }, passed: [5] });
  });
  it('drops questions that no longer exist', () => {
    const file = serialize({ ...emptyProject(), exams: { 1: { attempts: 0, best: 0, last: 0, missed: ['u1-01', 'u9-99'] } } });
    expect(parseProject(file).exams[1].missed).toEqual(['u1-01']);
  });
  it.each([
    ['text', 'hello'],
    ['a damaged exam result', '{"format":"plcsimu","version":2,"labs":{},"passed":[],"steps":{},"exams":{"1":{"attempts":1,"best":500,"last":0,"missed":[]}}}'],
    ['another format', '{"format":"x","version":2,"labs":{}}'],
    ['a newer version', '{"format":"plcsimu","version":3,"labs":{}}'],
    ['damaged progress', '{"format":"plcsimu","version":2,"labs":{},"passed":["a"],"steps":{}}'],
    ['an unknown instruction', '{"format":"plcsimu","version":2,"labs":{"4":{"rungs":[{"id":"r","comment":"","nodes":[{"kind":"instr","id":"a","op":"constructor","args":[]}]}],"symbols":{},"wires":[]}},"passed":[],"steps":{}}'],
  ])('refuses %s', (_, text) => expect(() => parseProject(text)).toThrow());
});

describe('settings', () => {
  it('uses defaults for missing, damaged and unknown values', () => {
    expect(parseSettings(null)).toEqual(DEFAULTS);
    expect(parseSettings('{oops')).toEqual(DEFAULTS);
    expect(parseSettings('{"theme":"pink","speed":3,"badges":"yes","socratic":false}')).toEqual({ ...DEFAULTS, socratic: false });
  });
  it('takes over the theme from version 1', () => expect(parseSettings(null, 'dark').theme).toBe('dark'));
});

describe('desktop rules', () => {
  it('opens only this repository', () => {
    expect(isRepoUrl('https://github.com/manuelrdev/plc-simu/releases')).toBe(true);
    for (const url of ['https://github.com/manuelrdev/plc-simu-evil', 'https://github.com.evil.com/manuelrdev/plc-simu', 'http://github.com/manuelrdev/plc-simu', 'https://github.com/manuelrdev/plc-simu/../../x', 'file:///etc/passwd', 'nonsense']) {
      expect(isRepoUrl(url), url).toBe(false);
    }
  });
  it('accepts plain project names only', () => {
    expect(isProjectName('My labs.plcsimu')).toBe(true);
    for (const name of ['../a.plcsimu', 'a/b.plcsimu', 'a\\b.plcsimu', '.plcsimu', '.hidden.plcsimu', 'a.txt', 7]) expect(isProjectName(name), String(name)).toBe(false);
  });
  it('compares versions as numbers', () => {
    expect(compareVersions('v2.0.0', '2.0.0')).toBe(0);
    expect(compareVersions('2.9.0', '2.10.0')).toBeLessThan(0);
    expect(compareVersions('3.0.0', '2.10.5')).toBeGreaterThan(0);
  });
  it('downloads only our own installers', () => {
    const file = installerName('darwin', 'arm64')!;
    const url = `https://github.com/manuelrdev/plc-simu/releases/download/v2.0.0/${file}`;
    expect(isInstallerUrl(url, file)).toBe(true);
    expect(isInstallerUrl(url, 'PLC-SIMU-win-x64.exe')).toBe(false);
    expect(isInstallerUrl(`https://example.com/${file}`, file)).toBe(false);
    expect(installerName('linux', 'arm64')).toBeNull();
  });
});

describe('relay wires', () => {
  const inputs = { power: true, s1: false, s2: false };
  const wires: Wire[] = [['PS.+', 'S2.1'], ['S2.2', 'RL.1'], ['RL.2', 'PS.-'], ['S1.3', 'S1.4'], ['PS.+', 'S1.3']];

  it('are coloured by what they carry', () => {
    const state = solveRelay(wires.slice(0, 3), inputs, false);
    expect(wireRoles(wires.slice(0, 3), state.volts)).toEqual(['plus', 'switched', 'minus']);
  });
  it('show current from +24 V to 0 V, and none in a dead end', () => {
    const [a, b, c, , dead] = wireCurrents(wires, inputs, solveRelay(wires, inputs, false));
    expect(a).toBeCloseTo(0.24, 2);
    expect(b).toBeCloseTo(a, 5);
    expect(c).toBeCloseTo(a, 5);
    expect(dead).toBe(0);
    const pressed = { ...inputs, s2: true };
    expect(wireCurrents(wires, pressed, solveRelay(wires, pressed, false))).toEqual([0, 0, 0, 0, 0]);
  });
});

it('the scan report tells what changed', () => {
  const plc = new Plc();
  const rungs = ladder('XIO I:0/0 OTE O:0/1\nXIC I:0/0 OTE B3:0/0');
  plc.start(rungs, 'STEP');
  const before = snapshot(plc.mem);
  plc.scan(10);
  expect(scanReport(before, plc, rungs)).toMatchObject({ inputs: [], outputs: ['O:0/1 0 → 1'], memory: [], trueRungs: [0] });
});
