import type { Op } from '../engine/instructions';

export interface Command {
  /** What it does, in plain English. */
  rule: string;
  /** One explanation per operand, in order. */
  operands: string[];
  /** When to reach for it, with labs that use it. */
  when: string;
  mistake: string;
  /** A typical rung, as text. */
  example: string;
}

const COMPARE_OPERANDS = (b = 'A number, or another word to compare with.') => ['The word to test, such as N7:0 or C5:0.ACC.', b];
const MATH_DEST = 'Where the result goes. It can be the same word as Source A.';

/** The instruction dictionary. Names, symbols and operand labels come from the engine. */
export const COMMANDS: Record<Op, Command> = {
  XIC: {
    rule: 'Asks "is this bit 1?". If yes, the rung continues.',
    operands: ['The bit to look at: an input, an output, a B3 bit, or a flag such as T4:0/DN.'],
    when: 'For anything that must be ON to let the rung through: a pressed NO button, a healthy NC E-stop, a finished timer. Used in every lab from Experiment 4 on.',
    mistake: 'Choosing XIC because the wired contact is closed. XIC looks at the bit, not at the button. A healthy NC E-stop gives a 1, so it needs XIC.',
    example: 'XIC I:0/3 OTE O:0/0 // Motor runs while green is held',
  },
  XIO: {
    rule: 'Asks "is this bit 0?". If yes, the rung continues.',
    operands: ['The bit to look at.'],
    when: 'For anything that must be OFF to let the rung through: an NO stop button, the other output of an interlock, a timer that is not done yet. See Experiments 4, 10 and 13.',
    mistake: 'Using XIO on an NC E-stop because it "looks closed". The rung is then true only while the E-stop is pressed.',
    example: 'XIO O:0/0 OTE O:0/2 // Red light while the motor is off',
  },
  ONS: {
    rule: 'True for one single scan when the logic before it changes from false to true.',
    operands: ['A storage bit, such as B3:1/0. The instruction uses it to remember the last scan. Nothing else may use this bit.'],
    when: 'When one press must do something once: add 1, toggle a bit, start one cycle. See Experiments 11, 13 and 18.',
    mistake: 'Using the same storage bit for two one-shots. They overwrite each other and one of them stops working.',
    example: 'XIC I:0/5 ONS B3:1/0 OTE B3:1/1 // One pulse per press',
  },
  OTE: {
    rule: 'Writes 1 to its bit while the rung is true, and 0 while the rung is false.',
    operands: ['The output or B3 bit to write.'],
    when: 'For nearly every output. It always follows its rung, so it is off after a restart.',
    mistake: 'Using two OTEs with the same address. The lower rung wins and the upper one seems dead. Use one OTE and put the reasons in parallel.',
    example: 'XIC I:0/0 XIC I:0/3 OTE O:0/0 // Motor',
  },
  OTL: {
    rule: 'Writes 1 when the rung is true. When the rung is false it does nothing, so the bit stays on.',
    operands: ['The bit to latch.'],
    when: 'For facts that must be remembered until somebody clears them: an alarm, "Pump #2 ran last", a car error. See Experiments 11 and 19.',
    mistake: 'Latching a motor. The bit survives an E-stop and a power loss, so the motor can start by itself. Use a seal-in for motors.',
    example: 'XIC T4:0/DN OTL O:0/0 // Error stays on',
  },
  OTU: {
    rule: 'Writes 0 when the rung is true. When the rung is false it does nothing.',
    operands: ['The bit to clear. Use the same address as the OTL.'],
    when: 'Together with OTL, usually from a reset button. See Experiments 11 and 19.',
    mistake: 'Forgetting it. A latch without an unlatch can never be turned off by the program.',
    example: 'XIC I:0/2 OTU O:0/0 // Reset the error',
  },
  OSR: {
    rule: 'Turns its output bit on for one scan when the rung goes true.',
    operands: ['A storage bit that remembers the last scan.', 'The bit that is on for one scan.'],
    when: 'The same job as ONS, but as an output. It is handy when several rungs need the pulse.',
    mistake: 'Looking for the pulse in a rung above it. The bit is only on for the rungs below, and for the rungs above in the next scan.',
    example: 'XIC I:0/5 OSR B3:1/0 B3:1/1 // One pulse per press',
  },
  TON: {
    rule: 'Counts time while the rung is true. DN turns on when the time is up. A false rung resets it to 0.',
    operands: ['The timer, such as T4:0. Every timer needs its own number.', 'The size of one count: 1.0 s, 0.01 s or 0.001 s.', 'How many counts to wait. Delay = preset × time base.'],
    when: 'For "wait this long, then...": Part 1 of Experiment 12, the dispenser in Experiment 13, all signal times in Experiment 20.',
    mistake: 'Expecting it to remember. If the rung drops out for one scan, the time starts again from 0. Use RTO to add up time.',
    example: 'XIC I:0/3 TON T4:0 1.0 3 // Green held for 3 s',
  },
  TOF: {
    rule: 'DN turns on as soon as the rung is true. When the rung goes false, DN stays on for the preset time.',
    operands: ['The timer, such as T4:1.', 'The size of one count: 1.0 s, 0.01 s or 0.001 s.', 'How many counts DN stays on after the rung goes false.'],
    when: 'To keep something running a little longer: Part 2 of Experiment 12. Also to filter a bouncing sensor in Experiment 15.',
    mistake: 'Resetting it with RES, or expecting DN to turn on at the end of the time. DN turns off at the end.',
    example: 'XIC I:0/5 TOF T4:0 1.0 15 // Keep pumping for 15 s',
  },
  RTO: {
    rule: 'Counts time while the rung is true and keeps its total while the rung is false. Only RES clears it.',
    operands: ['The timer, such as T4:2.', 'The size of one count: 1.0 s, 0.01 s or 0.001 s.', 'The total to reach.'],
    when: 'To add up time over several presses or runs: Part 3 of Experiment 12, or hours of operation for maintenance.',
    mistake: 'Forgetting the RES rung. DN then stays on forever, also after an E-stop.',
    example: 'XIC I:0/7 RTO T4:2 1.0 12 // 12 s in total',
  },
  CTU: {
    rule: 'Adds 1 each time the rung changes from false to true. DN is on while the count is at or above the preset.',
    operands: ['The counter, such as C5:0.', 'The count at which DN turns on.'],
    when: 'To count presses, blocks, cars or seconds. See Experiments 16 and 17.',
    mistake: 'Believing that it stops at the preset. It keeps counting. Reset it with RES if it should start over.',
    example: 'XIC I:0/6 CTU C5:0 5 // Count blocks at PE2',
  },
  CTD: {
    rule: 'Subtracts 1 each time the rung changes from false to true.',
    operands: ['The counter. Use the same one as a CTU to count both ways.', 'DN is on while the count is at or above this number.'],
    when: 'To track how many are inside: CTU at the entry and CTD at the exit of a parking lot. Try it in the sandbox.',
    mistake: 'Expecting it to stop at 0. The count goes on to negative numbers.',
    example: 'XIC I:0/2 CTD C5:0 10 // One car left',
  },
  RES: {
    rule: 'Sets a timer or counter back to 0 and clears its flags.',
    operands: ['The timer or counter to clear.'],
    when: 'For every RTO and every counter. See Experiments 12, 16 and 17.',
    mistake: 'Placing it above the rung that still needs the DN bit. The bit is gone before the lower rung sees it.',
    example: 'XIC I:0/5 RES C5:0 // Reset button',
  },
  EQU: {
    rule: 'True when both numbers are equal.',
    operands: COMPARE_OPERANDS(),
    when: 'To act on one step of a state machine: "if the interval is 1, then yellow". See Experiments 18 and 20.',
    mistake: 'Testing a running timer for one exact value. The scan can jump past it. Use GEQ.',
    example: 'EQU N7:0 1 OTE O:0/1 // Yellow in interval 1',
  },
  NEQ: {
    rule: 'True when the two numbers are different.',
    operands: COMPARE_OPERANDS(),
    when: 'For "in every step except this one", or to avoid dividing by zero. See Experiment 20.',
    mistake: 'Using two NEQs in parallel to exclude two values. One of them is always true. Put them in series.',
    example: 'NEQ N7:0 0 DIV N7:3 N7:0 N7:2 // Never divide by zero',
  },
  LES: {
    rule: 'True when A is smaller than B.',
    operands: COMPARE_OPERANDS('The limit. A must be below it.'),
    when: 'For the upper end of a range that does not include the limit: "less than 8" in Experiment 16.',
    mistake: 'Swapping A and B. Read it aloud from top to bottom: "A is less than B".',
    example: 'LES C5:0.ACC 8 OTE O:0/2 // Count below 8',
  },
  LEQ: {
    rule: 'True when A is smaller than B or equal to it.',
    operands: COMPARE_OPERANDS('The limit. A may be equal to it.'),
    when: 'For "at most": at most 10 parts, at most 60 °C.',
    mistake: 'Using LEQ where the text says "less than". At the limit itself the two behave differently.',
    example: 'LEQ N7:0 10 OTE O:0/2 // At most 10',
  },
  GRT: {
    rule: 'True when A is larger than B.',
    operands: COMPARE_OPERANDS('The limit. A must be above it.'),
    when: 'For "more than 4" in Experiment 16, or "a speed is selected" in Experiment 18.',
    mistake: 'Confusing it with GEQ. "More than 4" starts at 5.',
    example: 'GRT C5:0.ACC 4 OTE O:0/2 // Count above 4',
  },
  GEQ: {
    rule: 'True when A is larger than B or equal to it.',
    operands: COMPARE_OPERANDS('The limit. A may be equal to it.'),
    when: 'For "at 12 or more, start over" in Experiment 16. It is safer than EQU, because it still works if a value is skipped.',
    mistake: 'Using it with a preset that DN already covers. For a counter at its preset, XIC C5:0/DN is simpler.',
    example: 'GEQ C5:0.ACC 12 RES C5:0 // Start over at 12',
  },
  LIM: {
    rule: 'True when the test value is between the low and the high limit. Both limits count as inside.',
    operands: ['The smallest value that is allowed.', 'The word to test.', 'The largest value that is allowed.'],
    when: 'To replace a GEQ and a LEQ with one instruction. Used in Experiment 20.',
    mistake: 'Entering the limits the wrong way round. If Low is above High, it is true outside the range.',
    example: 'LIM 5 C5:0.ACC 7 OTE O:0/2 // Count is 5, 6 or 7',
  },
  ADD: {
    rule: 'Dest = A + B, on every scan while the rung is true.',
    operands: ['A number or a word.', 'A number or a word.', MATH_DEST],
    when: 'To step a number forward or build a sum. See Experiments 18 and 19.',
    mistake: 'Leaving out the ONS. A button held for a second adds 1 a hundred times.',
    example: 'XIC I:0/1 ONS B3:1/0 ADD N7:0 1 N7:0 // Next speed',
  },
  SUB: {
    rule: 'Dest = A − B, on every scan while the rung is true.',
    operands: ['The number to subtract from.', 'The number to subtract.', MATH_DEST],
    when: 'For a difference: how many are left, or how far a level is from its target.',
    mistake: 'Swapping A and B, which gives a negative result.',
    example: 'XIC I:0/1 SUB 100 N7:0 N7:1 // Parts left',
  },
  MUL: {
    rule: 'Dest = A × B, on every scan while the rung is true.',
    operands: ['A number or a word.', 'A number or a word.', MATH_DEST],
    when: 'To convert units, such as seconds into counts of a time base.',
    mistake: 'Letting the result pass 32,767. The word overflows and the processor faults.',
    example: 'XIC I:0/1 MUL N7:0 100 T4:0.PRE // Seconds to counts',
  },
  DIV: {
    rule: 'Dest = A ÷ B, rounded to the nearest whole number.',
    operands: ['The number to divide.', 'The divisor. It must not be 0.', MATH_DEST],
    when: 'For averages, and for speed from distance and time. See Experiment 19.',
    mistake: 'Dividing by 0, for example an average before the first car. The processor faults.',
    example: 'XIC B3:0/4 DIV N7:3 N7:0 N7:2 // Average speed',
  },
  MOV: {
    rule: 'Copies a number into a word on every scan while the rung is true. The source does not change.',
    operands: ['The number or word to copy.', 'The word to write. It may be a preset, such as T4:0.PRE.'],
    when: 'To change a preset while running (Experiment 18), to go to the next step of a state machine (Experiment 20), or to clear a word with 0.',
    mistake: 'Expecting the old value to come back when the rung goes false. Dest keeps the last value.',
    example: 'EQU N7:0 2 MOV 100 T4:0.PRE // Speed 2: one second',
  },
};
