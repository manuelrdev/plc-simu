import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/academy/topics';
import { ladder } from '../src/engine/mnemonic';
import { Plc } from '../src/engine/plc';
import { parseAddress } from '../src/engine/address';
import { validate } from '../src/engine/validate';
import { EXAMS, FINAL_EXAM, questionById, QUESTIONS } from '../src/exams';
import { examPassed, grade, record, shuffle, startSession, type Session } from '../src/exams/engine';
import { isLabId } from '../src/labs';

/** Repeatable random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const count = (list: string[], value: string) => list.filter((v) => v === value).length;

/** Answer the first `right` questions correctly and the rest wrongly. */
function answered(session: Session, right: number): Session {
  const answers = Object.fromEntries(session.items.map(({ question }, i) => {
    const { correctId } = questionById(question)!;
    return [question, i < right ? correctId : correctId === 'a' ? 'b' : 'a'] as const;
  }));
  return { ...session, answers };
}

describe('question bank', () => {
  it('has 125 different questions', () => {
    expect(QUESTIONS).toHaveLength(125);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(125);
    expect(new Set(QUESTIONS.map((q) => q.prompt + JSON.stringify(q.visual))).size).toBe(125);
  });

  it.each([1, 2, 3, 4, 5])('unit %i has 25 questions in the right mix', (unit) => {
    const pool = QUESTIONS.filter((q) => q.unit === unit);
    const blooms = pool.map((q) => q.bloom);
    expect(pool).toHaveLength(25);
    expect([7, 8]).toContain(count(blooms, 'remember'));
    expect(count(blooms, 'apply')).toBe(10);
    expect([7, 8]).toContain(count(blooms, 'analyze'));
    expect(pool.filter((q) => q.visual).length).toBeGreaterThanOrEqual(6);
  });

  it.each(QUESTIONS.map((q) => [q.id, q] as const))('%s is complete', (_, q) => {
    expect(q.options.map((o) => o.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(new Set(q.options.map((o) => o.text)).size).toBe(4);
    for (const o of q.options) expect(o.rationale.length).toBeGreaterThan(5);
    expect(q.options.some((o) => o.id === q.correctId)).toBe(true);
    expect(q.explanation.length).toBeGreaterThan(20);
    expect(LESSONS.some((l) => l.id === q.lessonId)).toBe(true);
    if (q.relatedLab) expect(isLabId(q.relatedLab)).toBe(true);
    if (q.visual?.kind === 'ladder') {
      expect(validate(ladder(q.visual.program)).filter((i) => i.level === 'error')).toEqual([]);
    }
    if (q.visual?.kind === 'io-table') for (const row of q.visual.rows) expect(row).toHaveLength(q.visual.head.length);
  });

  it('does not give the answer away by its length', () => {
    const longest = QUESTIONS.filter((q) => q.options.every((o) => o.id === q.correctId || o.text.length < q.options[0].text.length - 3));
    expect(longest.length / QUESTIONS.length).toBeLessThan(0.35);
  });
});

/** The simulator must agree with the answers. */
describe('answers about programs', () => {
  function run(start: string) {
    const visual = QUESTIONS.find((q) => q.prompt.startsWith(start))!.visual!;
    const plc = new Plc();
    plc.start(ladder((visual as { program: string }).program), 'RUN');
    const set = (address: string, on: boolean) => plc.mem.writeBit(parseAddress(address)!, on);
    const bit = (address: string) => plc.mem.readBit(parseAddress(address)!);
    const word = (address: string) => plc.mem.readWord(parseAddress(address)!);
    const scan = (n = 1) => { for (let i = 0; i < n; i++) plc.scan(10); };
    const press = (address: string, times = 1, scans = 3) => {
      for (let i = 0; i < times; i++) { set(address, true); scan(scans); set(address, false); scan(scans); }
    };
    return { plc, set, bit, word, scan, press };
  }

  it('double coil: the last rung wins', () => {
    const { set, scan, bit } = run('I:0/0 is 1 and I:0/1 is 0. What reaches');
    set('I:0/0', true);
    scan();
    expect(bit('O:0/0')).toBe(false);
  });
  it('after an E-stop the motor waits for START', () => {
    const { set, scan, press, bit } = run('The system is enabled. A block');
    set('I:0/0', true); set('I:0/5', true);
    press('I:0/3');
    expect(bit('O:0/0')).toBe(true);
    set('I:0/0', false); scan(); set('I:0/0', true); scan(3);
    expect(bit('O:0/0')).toBe(false);
  });
  it('deadband: the pump runs on between the floats', () => {
    const { set, scan, bit } = run('This rung drains a tank');
    set('I:0/3', true); set('I:0/2', true); scan();
    set('I:0/2', false); scan(3);
    expect(bit('O:0/0')).toBe(true);
  });
  it('a tie goes to the upper rung', () => {
    const { set, scan, bit } = run('Both contestants press');
    set('I:0/0', true); set('I:0/1', true); scan(3);
    expect([bit('O:0/0'), bit('O:0/1')]).toEqual([true, false]);
  });
  it('a shared storage bit fires in every scan', () => {
    const { set, scan, bit } = run('Each button should give one short pulse');
    set('I:0/3', true);
    scan(2);
    expect(bit('B3:0/4')).toBe(true);
    scan();
    expect(bit('B3:0/4')).toBe(true);
  });
  it('a one-way interlock lets both on for one scan', () => {
    const { set, scan, bit } = run('FORWARD and REVERSE must never');
    set('B3:0/0', true); scan();
    set('B3:0/1', true); scan();
    expect([bit('O:0/0'), bit('O:0/1')]).toEqual([true, true]);
    scan();
    expect([bit('O:0/0'), bit('O:0/1')]).toEqual([false, true]);
  });
  it('a TON does not add up two presses', () => {
    const { set, press, bit } = run('The conveyor should start after a button');
    set('I:0/0', true);
    press('I:0/3', 2, 290);
    expect(bit('O:0/0')).toBe(false);
  });
  it('compares: 5, 6 and 7', () => {
    const lit = Array.from({ length: 12 }, (_, n) => n).filter((n) => {
      const { plc, scan, bit } = run('For which counts is the lamp on?');
      plc.mem.writeWord(parseAddress('C5:0.ACC')!, n);
      scan();
      return bit('O:0/0');
    });
    expect(lit).toEqual([5, 6, 7]);
  });
  it('LIM with swapped limits is false in the gap', () => {
    const { plc, scan, bit } = run('The low limit is larger');
    plc.mem.writeWord(parseAddress('N7:0')!, 7);
    scan();
    expect(bit('O:0/0')).toBe(false);
  });
  it('counter: 11 presses, RESET, 9 presses', () => {
    const { press, bit, word } = run('The button at I:0/3 is pressed 11 times');
    press('I:0/3', 11);
    expect(bit('O:0/1')).toBe(true);
    press('I:0/5');
    press('I:0/3', 9);
    expect([word('C5:0.ACC'), bit('O:0/1')]).toEqual([9, false]);
  });
  it('minutes never count when the seconds are reset first', () => {
    const { press, word } = run('A stopwatch counts seconds');
    press('T4:0/DN', 130);
    expect(word('C5:2.ACC')).toBe(0);
  });
  it('a smaller preset finishes a TON at once', () => {
    const { set, scan, bit } = run('A strobe runs with a 2 s preset');
    set('B3:0/0', true); scan(150);
    expect(bit('T4:0/DN')).toBe(false);
    set('B3:1/1', true); scan();
    expect(bit('T4:0/DN')).toBe(true);
  });
  it('overflow and division by zero fault with 0020h', () => {
    const add = run('N7:0 is 32,000');
    add.plc.mem.writeWord(parseAddress('N7:0')!, 32000);
    add.scan(); add.set('I:0/0', true); add.scan();
    const mul = run('The program calculates N7:0 = 300');
    mul.scan();
    const div = run('The processor faults with 0020h');
    div.scan();
    for (const { plc } of [add, mul, div]) expect(plc.fault).toContain('0020h');
  });
  it('a held button skips a step', () => {
    const { set, scan, word } = run('START moves the machine from step 0');
    set('I:0/0', true); scan();
    expect(word('N7:0')).toBe(2);
  });
});

describe('sessions', () => {
  it('a unit exam asks all its questions with all their options, in a new order', () => {
    const a = startSession(2, 'graded', seeded(1));
    const b = startSession(2, 'graded', seeded(2));
    const ids = QUESTIONS.filter((q) => q.unit === 2).map((q) => q.id);
    expect(a.items.map((i) => i.question).sort()).toEqual(ids);
    expect(a.items).not.toEqual(b.items);
    for (const { options } of a.items) expect([...options].sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(new Set(a.items.map((i) => i.options.indexOf('a'))).size).toBe(4);
  });
  it('the final has 30 questions: two of each level from every unit', () => {
    const { items } = startSession(FINAL_EXAM, 'graded', seeded(3));
    const picked = items.map((i) => questionById(i.question)!);
    expect(new Set(items.map((i) => i.question)).size).toBe(30);
    expect(EXAMS.find((e) => e.id === FINAL_EXAM)!.size).toBe(30);
    for (const unit of [1, 2, 3, 4, 5]) {
      const blooms = picked.filter((q) => q.unit === unit).map((q) => q.bloom);
      for (const bloom of ['remember', 'apply', 'analyze']) expect(count(blooms, bloom)).toBe(2);
    }
  });
  it('shuffle keeps every element and leaves the input alone', () => {
    const list = [1, 2, 3, 4, 5];
    expect(shuffle(list, seeded(7)).sort()).toEqual(list);
    expect(list).toEqual([1, 2, 3, 4, 5]);
  });
  it('80% passes and 76% does not', () => {
    const session = startSession(1, 'graded', seeded(4));
    expect(grade(answered(session, 20))).toMatchObject({ correct: 20, total: 25, percent: 80, passed: true });
    expect(grade(answered(session, 19))).toMatchObject({ percent: 76, passed: false });
    expect(grade(session)).toMatchObject({ correct: 0, percent: 0 });
    const result = grade(answered(session, 20));
    expect(result.missed).toHaveLength(5);
    for (const rows of [result.topics, result.blooms]) {
      expect(rows.reduce((sum, r) => sum + r.total, 0)).toBe(25);
      expect(rows.reduce((sum, r) => sum + r.correct, 0)).toBe(20);
    }
  });
  it('keeps the best score and the missed questions', () => {
    const first = record(undefined, answered(startSession(1, 'graded', seeded(5)), 22));
    expect(first).toMatchObject({ attempts: 1, best: 88, last: 88 });
    expect(first.missed).toHaveLength(3);
    const second = record(first, answered(startSession(1, 'graded', seeded(6)), 10));
    expect(second).toMatchObject({ attempts: 2, best: 88, last: 40 });
    expect(second.missed).toHaveLength(15);
    expect(examPassed(second)).toBe(true);
  });
  it('a drill asks only missed questions and does not change the score', () => {
    const before = record(undefined, answered(startSession(1, 'graded', seeded(5)), 15));
    const drill = startSession(1, 'drill', seeded(8), before.missed);
    expect(drill.items).toHaveLength(10);
    expect(record(before, answered(drill, 6))).toMatchObject({ attempts: 1, best: 60, last: 60 });
    expect(record(before, answered(drill, 6)).missed).toHaveLength(4);
    expect(record(before, drill).missed).toHaveLength(10);
  });
  it('study mode never counts as a pass', () => {
    const studied = record(undefined, answered(startSession(3, 'study', seeded(9)), 25));
    expect(studied).toMatchObject({ attempts: 0, best: 0 });
    expect(examPassed(studied)).toBe(false);
  });
});
