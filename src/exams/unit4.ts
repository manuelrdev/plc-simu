import { questions } from './types';

const TIMERS = 'Timers: TON, TOF, RTO';
const PRESETS = 'Presets and time bases';
const SEQUENCES = 'Sequences and blinkers';
const CHATTER = 'Chatter prevention';
const COUNTERS = 'Counters';
const COMPARES = 'Compares';

export const unit4 = questions(4, [
  {
    topic: TIMERS, bloom: 'remember', lesson: 'timers', lab: 12,
    prompt: 'What does a TON timer do when its rung goes false before the preset is reached?',
    right: ['It sets its accumulator back to 0', 'Correct. The next attempt starts from the beginning.'],
    wrong: [
      ['It keeps its accumulator and waits', 'That is an RTO.'],
      ['It keeps on timing until it is done', 'TON times only while its rung is true.'],
      ['It turns on its DN bit right away', 'DN needs the full time.'],
    ],
    explanation: 'TON means timer on-delay. The rung has to stay true without a break for the whole preset. Any interruption resets ACC, TT and DN.',
  },
  {
    topic: TIMERS, bloom: 'remember', lesson: 'timers', lab: 12,
    prompt: 'How do you set the accumulator of an RTO back to 0?',
    right: ['With a RES instruction that has the address of the timer', 'Correct. Only RES clears it.'],
    wrong: [
      ['By making the rung of the timer false for one scan', 'This resets a TON. An RTO keeps its value.'],
      ['By switching the processor to PROGRAM and back to RUN', 'The accumulator of an RTO survives this.'],
      ['By letting the timer run until its DN bit turns on', 'At the preset it stops and keeps the value.'],
    ],
    explanation: 'RTO means retentive timer on. It adds up all the time that its rung was true, through interruptions and restarts, until a RES clears it.',
  },
  {
    topic: TIMERS, bloom: 'remember', lesson: 'timers',
    prompt: 'What does the TT bit of a timer tell you?',
    right: ['The timer is running and has not reached its preset yet', 'Correct. TT means timer timing.'],
    wrong: [
      ['The timer has reached its preset and has finished', 'That is DN for a TON or RTO.'],
      ['The rung in front of the timer is true at the moment', 'That is EN.'],
      ['The timer has been reset by a RES instruction', 'No bit shows this. ACC is simply 0.'],
    ],
    explanation: 'For a TON: EN follows the rung, TT is on between the start and the preset, and DN is on after the preset.',
  },
  {
    topic: TIMERS, bloom: 'remember', lesson: 'timers', lab: 12,
    prompt: 'Which timer keeps an output on for some time after its rung goes false?',
    right: ['TOF, the off-delay timer', 'Correct. Its DN bit stays on until the time is over.'],
    wrong: [
      ['TON, the on-delay timer', 'TON waits before it turns on.'],
      ['RTO, the retentive timer', 'RTO adds up the time while its rung is true.'],
      ['CTD, the count-down', 'CTD is a counter. It knows nothing about time.'],
    ],
    explanation: 'With a TOF, DN turns on together with the rung and stays on for the preset after the rung goes false. A cooling fan that runs on is the classic use.',
  },
  {
    topic: COUNTERS, bloom: 'remember', lesson: 'counters', lab: 16,
    prompt: 'When does a CTU add one to its accumulator?',
    right: ['When its rung changes from false to true', 'Correct. It counts the rising edge.'],
    wrong: [
      ['On every scan while its rung is true', 'Then one press would count dozens of times.'],
      ['When its rung changes from true to false', 'The falling edge only makes it ready for the next count.'],
      ['Once per second while its rung is true', 'That would be a timer.'],
    ],
    explanation: 'The CU bit remembers the rung of the last scan. The counter counts only when the rung is true now and was false before, so no one-shot is needed in front.',
  },
  {
    topic: COMPARES, bloom: 'remember', lesson: 'counters', lab: 16,
    prompt: 'What does LIM do when the low limit is smaller than the high limit?',
    right: ['It is true when the test value is between the limits or equal to one', 'Correct. Both ends belong to the range.'],
    wrong: [
      ['It is true when the test value is outside the two limits', 'That happens when the low limit is larger than the high limit.'],
      ['It changes the test value so that it fits between the limits', 'LIM only compares. It never writes a value.'],
      ['It is true when the test value is between them, but never equal', 'Values equal to a limit count as inside.'],
    ],
    explanation: 'LIM 5 X 10 means 5 ≤ X ≤ 10. It replaces a GEQ and a LEQ in series.',
  },
  {
    topic: PRESETS, bloom: 'remember', lesson: 'timers', lab: 12,
    prompt: 'Which formula gives the delay of a timer?',
    right: ['Delay = preset × time base', 'Correct. The preset is the number of ticks.'],
    wrong: [
      ['Delay = preset ÷ time base', 'A preset of 100 with base 0.01 would then be 10,000 s.'],
      ['Delay = preset + time base', 'The two are multiplied, not added.'],
      ['Delay = preset × scan time', 'Timers use a clock, not the scan time.'],
    ],
    explanation: 'The time base is the length of one tick: 1.0, 0.01 or 0.001 s on the MicroLogix 1100. The preset says how many ticks to wait.',
  },
  {
    topic: COUNTERS, bloom: 'remember', lesson: 'counters', lab: 16,
    prompt: 'What happens when a CTU with preset 10 gets its eleventh count?',
    right: ['ACC becomes 11 and DN stays on', 'Correct. A counter does not stop at its preset.'],
    wrong: [
      ['ACC stays at 10 and DN stays on', 'Timers stop at the preset, but counters keep counting.'],
      ['ACC goes back to 0 and DN turns off', 'That needs a RES instruction.'],
      ['ACC becomes 11 and DN turns off', 'DN is on for every value at or above the preset.'],
    ],
    explanation: 'DN means ACC ≥ PRE. The counter runs on up to 32767, and one more count sets the OV bit and wraps to −32768.',
  },
  {
    topic: PRESETS, bloom: 'apply', lesson: 'timers', lab: 12,
    prompt: 'A lamp should be on for 1.2 seconds. The timer has a time base of 0.01 s. Which preset do you enter?',
    right: ['120', 'Correct. 1.2 ÷ 0.01 = 120.'],
    wrong: [
      ['12', 'This gives 0.12 s.'],
      ['1200', 'This fits a time base of 0.001 s. Here it gives 12 s.'],
      ['1.2', 'Presets are whole numbers.'],
    ],
    explanation: 'Preset = delay ÷ time base = 1.2 s ÷ 0.01 s = 120.',
  },
  {
    topic: PRESETS, bloom: 'apply', lesson: 'timers', lab: 16,
    prompt: 'What is the longest delay of one timer with a time base of 0.001 s?',
    right: ['About 32.8 seconds', 'Correct. The preset cannot be larger than 32767.'],
    wrong: [
      ['About 65.5 seconds', 'Presets are signed, so 65535 is not possible.'],
      ['About 327.7 seconds', 'This is the limit for a time base of 0.01 s.'],
      ['There is no limit', 'The preset is a 16-bit integer.'],
    ],
    explanation: 'The largest 16-bit signed integer is 32767. 32767 × 0.001 s = 32.767 s. For longer delays use a larger time base or a counter.',
  },
  {
    topic: TIMERS, bloom: 'apply', lesson: 'timers', lab: 12,
    prompt: 'Which timer makes this DN bit?',
    visual: { kind: 'waveform', traces: [{ name: 'Rung', shape: '000111111110000000000' }, { name: 'DN', shape: '000111111111111100000' }] },
    right: ['TOF', 'Correct. DN turns on at once and turns off late.'],
    wrong: [
      ['TON', 'DN would turn on late and turn off together with the rung.'],
      ['RTO', 'DN would turn on late and stay on until a RES.'],
      ['CTU', 'A counter does not turn off by itself after some time.'],
    ],
    explanation: 'DN follows the rung without a delay when it turns on, and it stays on for a while after the rung is false. That is an off-delay.',
  },
  {
    topic: TIMERS, bloom: 'apply', lesson: 'timers', lab: 12,
    prompt: 'An RTO has a preset of 12 s. Its rung is true for 5 s, false for 10 s, and true for 4 s. How much longer must it be true?',
    right: ['3 s', 'Correct. It has collected 5 + 4 = 9 s.'],
    wrong: [
      ['8 s', 'This counts only the last 4 s, as a TON would.'],
      ['12 s', 'The RTO has not lost anything.'],
      ['0 s, it is done', 'The 10 s with a false rung do not count.'],
    ],
    explanation: '12 − (5 + 4) = 3 s. An RTO keeps its accumulator while the rung is false, but it adds nothing then.',
  },
  {
    topic: TIMERS, bloom: 'apply', lesson: 'timers', lab: 12,
    prompt: 'The conveyor should start after a button has been held for 3 s. An operator holds it for 2.9 s, lets go for a moment, and holds it for 2.9 s again. What happens?',
    visual: { kind: 'ladder', program: 'XIC I:0/3 TON T4:0 0.01 300\nXIC I:0/0 BST XIC T4:0/DN NXB XIC O:0/0 BND OTE O:0/0' },
    right: ['The conveyor does not start', 'Correct. The TON started from 0 the second time.'],
    wrong: [
      ['The conveyor starts 0.1 s after the second press', 'This would need an RTO, which adds up the time.'],
      ['The conveyor starts for 2.9 s and then stops', 'DN never turns on, so nothing starts.'],
      ['The conveyor starts as soon as the button is released', 'Releasing the button resets the timer.'],
    ],
    explanation: 'The time must be consecutive. Neither press reaches 300 ticks, so DN is never set.',
  },
  {
    topic: COMPARES, bloom: 'apply', lesson: 'counters', lab: 16,
    prompt: 'For which counts is the lamp on?',
    visual: { kind: 'ladder', program: 'GRT C5:0.ACC 4 LES C5:0.ACC 8 OTE O:0/0' },
    right: ['5, 6 and 7', 'Correct. More than 4 and less than 8.'],
    wrong: [
      ['4, 5, 6, 7 and 8', 'This would need GEQ and LEQ, or a LIM.'],
      ['4, 5, 6 and 7', 'GRT is not true when the values are equal.'],
      ['5, 6, 7 and 8', 'LES is not true when the values are equal.'],
    ],
    explanation: 'GRT 4 is true from 5 on. LES 8 is true up to 7. In series both must be true: 5, 6 and 7.',
  },
  {
    topic: COMPARES, bloom: 'apply', lesson: 'counters',
    prompt: 'The low limit is larger than the high limit here. N7:0 is 7. Is the lamp on?',
    visual: { kind: 'ladder', program: 'LIM 10 N7:0 5 OTE O:0/0' },
    right: ['No, because the range is now "10 or more, or 5 or less"', 'Correct. 7 lies in the gap.'],
    wrong: [
      ['Yes, because 7 lies between 5 and 10', 'That is right only when the low limit is the smaller one.'],
      ['Yes, because LIM sorts its two limits by itself', 'It does not. The order changes the meaning.'],
      ['No, because LIM faults when the limits are swapped', 'This is a legal use of LIM.'],
    ],
    explanation: 'With low > high, LIM is true outside the gap: value ≥ 10 or value ≤ 5. This is handy for "alarm when too high or too low".',
  },
  {
    topic: SEQUENCES, bloom: 'apply', lesson: 'timers', lab: 12,
    prompt: 'A light blinks 1.2 s on and 400 ms off. How many times does it turn on in 16 seconds?',
    right: ['10 times', 'Correct. One full blink takes 1.6 s.'],
    wrong: [
      ['13 times', 'This uses only the time when the light is on.'],
      ['40 times', 'This uses only the time when the light is off.'],
      ['20 times', 'This counts both changes, on and off.'],
    ],
    explanation: '1.2 s + 0.4 s = 1.6 s per blink. 16 ÷ 1.6 = 10. Two timers make such an uneven blinker: each one starts the other.',
  },
  {
    topic: SEQUENCES, bloom: 'apply', lesson: 'timers', lab: 13,
    prompt: 'Dispenser cycle: wait 2 s, top solenoid 1 s, wait 0.5 s, bottom solenoid 1 s, wait 0.5 s, finish. The bottom solenoid is on from when to when?',
    right: ['From 3.5 s to 4.5 s', 'Correct. 2 + 1 + 0.5 = 3.5.'],
    wrong: [
      ['From 3.0 s to 4.0 s', 'This forgets the pause between the two solenoids.'],
      ['From 2.5 s to 3.5 s', 'This forgets the second in which the top solenoid is on.'],
      ['From 4.0 s to 5.0 s', 'This adds the last pause too early.'],
    ],
    explanation: '0–2 s wait, 2–3 s top, 3–3.5 s wait, 3.5–4.5 s bottom, 4.5–5 s wait. The whole cycle takes 5 s.',
  },
  {
    topic: COUNTERS, bloom: 'apply', lesson: 'counters', lab: 16,
    prompt: 'The button at I:0/3 is pressed 11 times. Then RESET is pressed once, and I:0/3 another 9 times. What do the count and the lamp show?',
    visual: { kind: 'ladder', program: 'XIC I:0/3 CTU C5:0 10\nXIC C5:0/DN OTE O:0/1\nXIC I:0/5 RES C5:0', symbols: { 'I:0/3': 'COUNT', 'I:0/5': 'RESET', 'O:0/1': 'GREEN' } },
    right: ['The count is 9 and the lamp is off', 'Correct. RESET cleared the first 11 presses.'],
    wrong: [
      ['The count is 20 and the lamp is on', 'This ignores the RESET.'],
      ['The count is 9 and the lamp is on', 'RES clears DN as well, and 9 is below the preset.'],
      ['The count is 10 and the lamp is on', 'RES sets the count to 0, not to 1.'],
    ],
    explanation: 'After 11 presses ACC is 11 and the lamp is on. RES sets ACC to 0 and clears DN. Nine more presses give 9, one short of the preset.',
  },
  {
    topic: COUNTERS, bloom: 'analyze', lesson: 'counters', lab: 16,
    prompt: 'A stopwatch counts seconds up to 60, but the minutes always stay 0. Why?',
    visual: { kind: 'ladder', program: 'XIC T4:0/DN CTU C5:1 60\nXIC C5:1/DN RES C5:1\nXIC C5:1/DN CTU C5:2 60', symbols: { 'C5:1': 'SECONDS', 'C5:2': 'MINUTES' } },
    right: ['The seconds are reset before the minutes rung can see their DN bit', 'Correct. Swap the last two rungs.'],
    wrong: [
      ['The seconds counter needs a preset of 59 to make a full minute', 'With 60 counts, 60 is right.'],
      ['The minutes counter needs a one-shot in front of the CTU', 'A CTU reacts to the edge by itself.'],
      ['The minutes counter may not use the DN bit of another counter', 'Any rung may read any bit.'],
    ],
    explanation: 'Rungs are solved from top to bottom. Rung 1 clears DN, so rung 2 never finds it on. Use a bit first, and reset it afterwards.',
  },
  {
    topic: CHATTER, bloom: 'analyze', lesson: 'timers', lab: 15,
    prompt: 'Waves make a float switch bounce, and the pump must not follow each bounce. It should start at once and run on for 15 s after the float opens for good. What fits?',
    right: ['A TOF with 15 s, driven by the float', 'Correct. Every new contact starts the 15 s again.'],
    wrong: [
      ['A TON with 15 s, driven by the float', 'This would delay the start, and the bouncing would reset it.'],
      ['An RTO with 15 s, driven by the float', 'It would add up all contacts and then stay on for good.'],
      ['A CTU with 15 counts, driven by the float', 'This counts waves, not seconds.'],
    ],
    explanation: 'A TOF turns on together with the float. When the float opens, 15 s begin to run. If it closes again, the time starts over. So short bounces never reach the pump.',
  },
  {
    topic: CHATTER, bloom: 'analyze', lesson: 'timers', lab: 15,
    prompt: 'Pump #2 must help when Pump #1 has run for more than 30 s without a break. It never starts, although Pump #1 often runs for minutes. The float bounces. What is wrong?',
    visual: { kind: 'ladder', program: 'XIC I:0/5 TON T4:1 0.01 3000\nXIC T4:1/DN OTE O:0/1', symbols: { 'I:0/5': 'FLOAT LOW', 'O:0/1': 'PUMP 2' } },
    right: ['The timer watches the float and not the pump, so each bounce resets it', 'Correct. Drive it with O:0/0.'],
    wrong: [
      ['The preset is too large, because 3000 means 3000 seconds here', '3000 × 0.01 s = 30 s, which is right.'],
      ['The timer should be a TOF, because Pump #2 has to run on', 'The task is a delay before the start.'],
      ['The timer should be an RTO, so that all short runs are added up', 'The task says "without a break". An RTO would add separate runs.'],
    ],
    explanation: 'The condition is the running time of Pump #1. Its output is steady, because the 15 s run-on hides the bounces. So put XIC O:0/0 in front of the timer.',
  },
  {
    topic: SEQUENCES, bloom: 'analyze', lesson: 'interlock', lab: 13,
    prompt: 'A gravity dispenser sometimes drops the whole stack of blocks. What is the most likely cause?',
    right: ['For a moment, both solenoids are on together', 'Correct. The top gate must be closed before the bottom one opens.'],
    wrong: [
      ['For a moment, both solenoids are off together', 'Then both gates are closed and nothing can fall.'],
      ['The wait before the first solenoid is too long', 'A longer wait only makes the cycle slower.'],
      ['The green light turns off half a second late', 'The light has no effect on the gates.'],
    ],
    explanation: 'The two gates work like an air lock. The 0.5 s pauses make sure that one gate has closed before the other opens. An interlock between the two outputs adds more safety.',
  },
  {
    topic: COUNTERS, bloom: 'analyze', lesson: 'counters', lab: 16,
    prompt: 'A mechanical pushbutton drives a CTU. One press sometimes counts two or three. The program is right. What is happening, and what helps?',
    right: ['The contact bounces, and a short TON in front filters it', 'Correct. Count the DN bit of a timer with about 20 ms.'],
    wrong: [
      ['The operator holds it too long, and a one-shot in front helps', 'A CTU ignores the time. Each bounce is a real edge, so an ONS would not help.'],
      ['The counter is too fast, and a higher preset in it helps', 'The preset does not change how it counts.'],
      ['The scan is too slow, and a shorter program would help', 'A faster scan would catch even more bounces.'],
    ],
    explanation: 'Metal contacts open and close several times within a few milliseconds. The PLC sees real edges. A short on-delay accepts the press only when the signal has been steady.',
  },
  {
    topic: PRESETS, bloom: 'analyze', lesson: 'timers', lab: 18,
    prompt: 'A strobe runs with a 2 s preset. While ACC is 150 (1.5 s), the program moves 50 (0.5 s) into the preset. What happens to this TON in the next scan?',
    visual: { kind: 'ladder', program: 'XIC B3:1/1 MOV 50 T4:0.PRE\nXIC B3:0/0 TON T4:0 0.01 200' },
    right: ['It is done at once, because ACC is already above the new preset', 'Correct. DN means ACC ≥ PRE.'],
    wrong: [
      ['It starts again at 0 and then times the full 0.5 s', 'MOV changes only the preset. ACC stays.'],
      ['It finishes the old 2 s first and then uses the new value', 'The timer reads its preset in every scan.'],
      ['It faults, because ACC may never be above the preset', 'Only negative values cause a fault.'],
    ],
    explanation: 'The timer compares ACC with PRE in every scan. 150 ≥ 50, so DN turns on right away. Changing presets like this lets two timers handle many speeds.',
  },
  {
    topic: SEQUENCES, bloom: 'analyze', lesson: 'timers', lab: 18,
    prompt: 'The strobe lab allows two timers for four speeds. A student uses eight timers, two per speed. Which idea removes six of them?',
    right: ['Keep the speed number in N7 and MOV the matching preset into the timers', 'Correct. The data changes and the logic stays.'],
    wrong: [
      ['Use RTO timers, because each RTO can hold several presets at once', 'Every timer has a single preset.'],
      ['Use the smallest time base, because the timers then run faster', 'The time base does not add speeds.'],
      ['Use a RES on every timer, so that one timer can do the work of four', 'RES clears the accumulator. It does not choose a speed.'],
    ],
    explanation: 'Four rungs with EQU N7:0 and MOV load the preset for the chosen speed. The two timers of the blinker never change. This pattern is easy to extend.',
  },
]);
