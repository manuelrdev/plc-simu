import type { LessonId } from '../academy/topics';

export type Bloom = 'remember' | 'apply' | 'analyze';
export type OptionId = 'a' | 'b' | 'c' | 'd';

/** A contact in a relay diagram: normally open or normally closed. */
export type Contact = `no:${string}` | `nc:${string}`;

export type Visual =
  /** Rungs in the text form of `ladder()`. */
  | { kind: 'ladder'; program: string; symbols?: Record<string, string> }
  /** Traces over the same time. Digital ones are strings of 0 and 1. */
  | { kind: 'waveform'; traces: { name: string; shape: 'sine' | 'dc' | `${0 | 1}${string}` }[]; note?: string }
  /** One line per load, from +24 V to 0 V. An inner list is a set of parallel contacts. */
  | { kind: 'relay'; lines: { path: (Contact | Contact[])[]; load: string }[] }
  | { kind: 'io-table'; head: string[]; rows: string[][] };

export interface Option {
  id: OptionId;
  text: string;
  /** Why it is right or wrong. */
  rationale: string;
}

export interface Question {
  id: string;
  unit: number;
  topic: string;
  bloom: Bloom;
  prompt: string;
  visual?: Visual;
  options: Option[];
  correctId: OptionId;
  explanation: string;
  /** Where the Academy explains it. */
  lessonId: LessonId;
  relatedLab?: number;
}

type Answer = [text: string, rationale: string];

/** The way questions are written down: the right answer first. They are shuffled before anybody sees them. */
export interface Draft {
  topic: string;
  bloom: Bloom;
  prompt: string;
  visual?: Visual;
  right: Answer;
  wrong: [Answer, Answer, Answer];
  explanation: string;
  lesson: LessonId;
  lab?: number;
}

const IDS: OptionId[] = ['a', 'b', 'c', 'd'];

/** Ids follow the order of the list and are stored with a student's results, so add new questions at the end. */
export const questions = (unit: number, drafts: Draft[]): Question[] =>
  drafts.map(({ right, wrong, lesson, lab, ...rest }, i) => ({
    ...rest,
    id: `u${unit}-${String(i + 1).padStart(2, '0')}`,
    unit,
    options: [right, ...wrong].map(([text, rationale], n) => ({ id: IDS[n], text, rationale })),
    correctId: 'a',
    lessonId: lesson,
    ...(lab ? { relatedLab: lab } : {}),
  }));
