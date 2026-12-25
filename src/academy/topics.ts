import { OPS, type Op } from '../engine/instructions';

/** Academy lessons in learning order. Ids are used by the labs to link to an explanation. */
export const LESSONS = [
  { id: 'ac-dc', title: 'AC vs. DC and industrial equipment', group: 'Fundamentals' },
  { id: 'circuits', title: 'Circuits, voltage and NO vs. NC', group: 'Fundamentals' },
  { id: 'relays', title: 'The control relay', group: 'Fundamentals' },
  { id: 'plc-hardware', title: 'What is a PLC? Hardware, I/O and memory', group: 'Fundamentals' },
  { id: 'scan', title: 'Inside the PLC: the scan cycle', group: 'Fundamentals' },
  { id: 'xic-xio', title: 'XIC vs. XIO: the #1 beginner trap', group: 'Fundamentals' },
  { id: 'and-or', title: 'AND (series) and OR (parallel)', group: 'Core patterns' },
  { id: 'seal-in', title: 'Seal-in vs. latch (OTL/OTU)', group: 'Core patterns' },
  { id: 'enable-bits', title: 'Internal enable bits (B3)', group: 'Core patterns' },
  { id: 'interlock', title: 'Mutual interlocking', group: 'Core patterns' },
  { id: 'one-shot', title: 'One-shots and the toggle', group: 'Core patterns' },
  { id: 'timers', title: 'Timers: TON, TOF and RTO', group: 'Core patterns' },
  { id: 'counters', title: 'Counters and compares', group: 'Core patterns' },
  { id: 'math-faults', title: 'Integer math and faults', group: 'Core patterns' },
  { id: 'state-machine', title: 'State machines (N7)', group: 'Core patterns' },
] as const;

export type LessonId = (typeof LESSONS)[number]['id'];
/** Anything the Academy can explain: a lesson or an instruction. */
export type Topic = LessonId | Op;

export const isOp = (topic: Topic): topic is Op => Object.hasOwn(OPS, topic);

/** Short label for a pill or a link. */
export const topicName = (topic: Topic): string => (isOp(topic) ? topic : LESSONS.find((l) => l.id === topic)!.title);
