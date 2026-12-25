import type { LessonId } from '../academy/topics';
import { FINAL_EXAM, FINAL_PER_UNIT, questionById, QUESTIONS } from '.';
import type { Bloom, OptionId, Question } from './types';

export const PASS_PERCENT = 80;
export const BLOOMS: { id: Bloom; name: string }[] = [
  { id: 'remember', name: 'Remember & understand' },
  { id: 'apply', name: 'Apply' },
  { id: 'analyze', name: 'Analyze & troubleshoot' },
];

/** graded: counts, answers are shown at the end. study: explains each answer at once. drill: only missed questions, explained at once. */
export type ExamMode = 'graded' | 'study' | 'drill';

export interface Session {
  exam: number;
  mode: ExamMode;
  /** The questions in the order they are asked, each with the order of its options. */
  items: { question: string; options: OptionId[] }[];
  answers: Record<string, OptionId>;
  flagged: string[];
  /** Position in `items`. */
  at: number;
  seconds: number;
  finished: boolean;
}

/** What is kept of an exam. */
export interface ExamRecord {
  /** Graded sittings. */
  attempts: number;
  /** Best graded result in percent. */
  best: number;
  last: number;
  /** Questions whose latest answer was wrong. */
  missed: string[];
}

export type Random = () => number;

export function shuffle<T>(list: readonly T[], random: Random): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** The final takes the same number of questions from every unit, and from every level of difficulty. */
function draw(exam: number, random: Random): Question[] {
  if (exam !== FINAL_EXAM) return QUESTIONS.filter((q) => q.unit === exam);
  const units = [...new Set(QUESTIONS.map((q) => q.unit))];
  return units.flatMap((unit) =>
    BLOOMS.flatMap(({ id }) =>
      shuffle(QUESTIONS.filter((q) => q.unit === unit && q.bloom === id), random).slice(0, FINAL_PER_UNIT / BLOOMS.length)));
}

export function startSession(exam: number, mode: ExamMode, random: Random, missed: string[] = []): Session {
  const pool = mode === 'drill' ? missed.map(questionById).filter((q) => q !== undefined) : draw(exam, random);
  return {
    exam,
    mode,
    items: shuffle(pool, random).map((q) => ({ question: q.id, options: shuffle(q.options.map((o) => o.id), random) })),
    answers: {},
    flagged: [],
    at: 0,
    seconds: 0,
    finished: false,
  };
}

interface Tally {
  correct: number;
  total: number;
}
export interface Grade extends Tally {
  /** Rounded down, so 79.9 % is not a pass. */
  percent: number;
  passed: boolean;
  topics: (Tally & { topic: string; lessonId: LessonId })[];
  blooms: (Tally & { bloom: Bloom; name: string })[];
  /** Wrong and unanswered questions, in the order asked. */
  missed: string[];
}

export function grade(session: Session): Grade {
  const results = session.items.map(({ question }) => {
    const q = questionById(question)!;
    return { q, right: session.answers[question] === q.correctId };
  });
  const tally = (part: typeof results): Tally => ({ correct: part.filter((r) => r.right).length, total: part.length });
  const { correct, total } = tally(results);
  const percent = total ? Math.floor((correct / total) * 100) : 0;
  return {
    correct,
    total,
    percent,
    passed: percent >= PASS_PERCENT,
    topics: [...new Set(results.map((r) => r.q.topic))].map((topic) => {
      const part = results.filter((r) => r.q.topic === topic);
      // Link to the lesson of a question that went wrong, if there is one.
      return { topic, lessonId: (part.find((r) => !r.right) ?? part[0]).q.lessonId, ...tally(part) };
    }),
    blooms: BLOOMS.map(({ id, name }) => ({ bloom: id, name, ...tally(results.filter((r) => r.q.bloom === id)) })).filter((b) => b.total > 0),
    missed: results.filter((r) => !r.right).map((r) => r.q.id),
  };
}

export const emptyRecord = (): ExamRecord => ({ attempts: 0, best: 0, last: 0, missed: [] });

/** Add a finished session to the record. Only graded sittings change the scores. */
export function record(before: ExamRecord | undefined, session: Session): ExamRecord {
  const old = before ?? emptyRecord();
  const { percent, missed } = grade(session);
  // Questions left open in study or drill mode keep the state they had.
  const seen = new Set(session.items.map((i) => i.question).filter((id) => session.mode === 'graded' || session.answers[id]));
  const stillMissed = [...old.missed.filter((id) => !seen.has(id)), ...missed.filter((id) => seen.has(id))];
  if (session.mode !== 'graded') return { ...old, missed: stillMissed };
  return { attempts: old.attempts + 1, best: Math.max(old.best, percent), last: percent, missed: stillMissed };
}

export const examPassed = (r: ExamRecord | undefined): boolean => !!r && r.attempts > 0 && r.best >= PASS_PERCENT;
