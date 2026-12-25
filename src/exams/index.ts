import { UNITS } from '../labs';
import type { Question } from './types';
import { unit1 } from './unit1';
import { unit2 } from './unit2';
import { unit3 } from './unit3';
import { unit4 } from './unit4';
import { unit5 } from './unit5';

export const QUESTIONS: Question[] = [...unit1, ...unit2, ...unit3, ...unit4, ...unit5];
const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

export const questionById = (id: string): Question | undefined => BY_ID.get(id);

/** Exams 1 to 5 belong to the units. The final draws from all of them. */
export const FINAL_EXAM = UNITS.length + 1;
export const FINAL_PER_UNIT = 6;

export interface Exam {
  id: number;
  title: string;
  /** Number of questions in one sitting. */
  size: number;
  topics: string[];
}

const topicsOf = (questions: Question[]) => [...new Set(questions.map((q) => q.topic))];

export const EXAMS: Exam[] = [
  ...UNITS.map((unit, i) => {
    const pool = QUESTIONS.filter((q) => q.unit === i + 1);
    return { id: i + 1, title: `Unit ${i + 1} Exam: ${unit.name}`, size: pool.length, topics: topicsOf(pool) };
  }),
  { id: FINAL_EXAM, title: 'EET 343 Final Exam', size: UNITS.length * FINAL_PER_UNIT, topics: UNITS.map((u) => u.name) },
];

export const examById = (id: number): Exam => EXAMS.find((e) => e.id === id) ?? EXAMS[0];
