import { questions } from './types';

const MATH = 'Integer math';
const FAULTS = 'Faults and status bits';
const SPEED = 'Speed and averages';
const ERRORS = 'Error trapping';
const TRAFFIC = 'Traffic state machine';
const DESIGN = 'Machine control design';

const RED = { 'O:0/0': 'NS GREEN', 'O:0/1': 'NS YELLOW', 'O:0/2': 'NS RED' };

export const unit5 = questions(5, [
  {
    topic: MATH, bloom: 'remember', lesson: 'math-faults', lab: 19,
    prompt: 'Which values can an N7 word hold?',
    right: ['Whole numbers from −32,768 to 32,767', 'Correct. It is a 16-bit signed integer.'],
    wrong: [
      ['Whole numbers from 0 to 65,535', 'This is the range of an unsigned word.'],
      ['Any number with up to two decimals', 'Integers have no decimals.'],
      ['Whole numbers from −999 to 999', 'The limit comes from 16 bits, not from three digits.'],
    ],
    explanation: '16 bits give 65,536 different values. Half of them are negative: −32,768 to −1. The rest are 0 to 32,767.',
  },
  {
    topic: FAULTS, bloom: 'remember', lesson: 'math-faults',
    prompt: 'Which bit is set when a math result does not fit, and what happens if it is still set at the end of the scan?',
    right: ['S:5/0 is set, and the processor stops with fault 0020h', 'Correct.'],
    wrong: [
      ['S:1/15 is set, and the processor repeats the last scan', 'S:1/15 is the first-pass bit.'],
      ['S:13/0 is set, and the result is rounded to the limit', 'S:13 is part of the math register.'],
      ['S:5/0 is set, and the timers are set back to zero', 'The bit is right, but the processor faults.'],
    ],
    explanation: 'S:5/0 is the overflow trap bit. A program may check it and unlatch it before the end of the scan. If it does not, the processor goes to fault mode with code 0020h.',
  },
  {
    topic: FAULTS, bloom: 'remember', lesson: 'math-faults',
    prompt: 'What causes fault 0034h?',
    right: ['A timer with a negative preset or accumulator', 'Correct. Time cannot be negative.'],
    wrong: [
      ['A counter that has gone past its preset', 'This is normal. The counter sets DN and goes on.'],
      ['A division by zero in a math instruction', 'This sets S:5/0 and leads to fault 0020h.'],
      ['A program with two OTE for the same bit', 'This is bad practice, but not a fault.'],
    ],
    explanation: 'It happens when a program calculates a preset, for example with SUB, and the result goes below zero. Check a value with LIM or GRT before you move it into a preset.',
  },
  {
    topic: FAULTS, bloom: 'remember', lesson: 'math-faults', lab: 20,
    prompt: 'What is the bit S:1/15 used for?',
    right: ['To set starting values, because it is 1 only during the first scan', 'Correct. It is the first-pass bit.'],
    wrong: [
      ['To stop the machine, because it is 1 while the E-stop is pressed', 'No status bit knows about your E-stop.'],
      ['To measure time, because it changes once in every second', 'This would be a clock bit.'],
      ['To find a low battery, because it is 1 when memory is at risk', 'The first-pass bit has nothing to do with the battery.'],
    ],
    explanation: 'XIC S:1/15 in front of a MOV loads a safe start value, such as state 0 of a sequence, once after every start of the processor.',
  },
  {
    topic: TRAFFIC, bloom: 'remember', lesson: 'state-machine', lab: 20,
    prompt: 'What is the main advantage of a state machine that keeps its step in one N7 word?',
    right: ['The machine can never be in two steps at the same time', 'Correct. One word holds one number.'],
    wrong: [
      ['The program needs no timers and no sensors any more', 'Something still has to end each step.'],
      ['The outputs can be written by many rungs without a conflict', 'Double coils are still a mistake.'],
      ['The processor scans the program faster than with bits', 'Speed is not the reason.'],
    ],
    explanation: 'With one bit per step, two bits could be on by mistake. A single number makes this impossible, and you can read the present step directly.',
  },
  {
    topic: TRAFFIC, bloom: 'remember', lesson: 'state-machine', lab: 20,
    prompt: 'Why does a traffic signal have an all-red interval between two directions?',
    right: ['To let the last vehicles leave the intersection', 'Correct. In this lab it lasts 1.5 s.'],
    wrong: [
      ['To let the lamps cool down before they change', 'The lamps do not need this.'],
      ['To give the PLC enough time to read its inputs', 'A scan takes only milliseconds.'],
      ['To warn drivers that the signal turns yellow soon', 'Yellow comes before red, not after it.'],
    ],
    explanation: 'A car that enters at the end of yellow is still crossing when its signal turns red. The all-red time protects it from the cross traffic.',
  },
  {
    topic: DESIGN, bloom: 'remember', lesson: 'plc-hardware',
    prompt: 'What is the first rule when you design the control of a machine?',
    right: ['Understand the whole machine and its process', 'Correct. Everything else follows from this.'],
    wrong: [
      ['Buy the largest PLC that the budget allows', 'You can choose the hardware only when you know the task.'],
      ['Write the ladder program and test it on site', 'Without a clear task you would program guesses.'],
      ['Draw the operator screens in their final colors', 'The operator needs come after the process is clear.'],
    ],
    explanation: 'First the process, then the operator communication, the data to collect, the I/O list, speed and positioning, and the voltages. Then let colleagues review the plan.',
  },
  {
    topic: MATH, bloom: 'apply', lesson: 'math-faults',
    prompt: 'N7:0 is 32,000. The button is pressed. What happens?',
    visual: { kind: 'ladder', program: 'XIC I:0/0 ONS B3:0/0 ADD N7:0 1000 N7:0' },
    right: ['The result is too large, S:5/0 is set, and the processor faults', 'Correct. 33,000 is above 32,767.'],
    wrong: [
      ['N7:0 becomes 33,000, because ADD can use 32 bits', 'The destination has only 16 bits.'],
      ['N7:0 stays at 32,000, because ADD checks the limit', 'ADD does not skip itself.'],
      ['N7:0 becomes 1,000, because the word starts again at 0', 'A word does not start again at zero.'],
    ],
    explanation: '32,000 + 1,000 = 33,000, which does not fit. The overflow sets S:5/0. If nothing clears it before the end of the scan, fault 0020h follows.',
  },
  {
    topic: MATH, bloom: 'apply', lesson: 'math-faults', lab: 19,
    prompt: 'DIV has Source A = 7 and Source B = 2. What is written to the integer destination?',
    right: ['4', 'Correct. 3.5 is rounded up.'],
    wrong: [
      ['3', 'The unrounded quotient 3 is kept in S:14, but the destination is rounded.'],
      ['3.5', 'An integer has no decimals.'],
      ['1', 'This is the remainder. It is kept in S:13.'],
    ],
    explanation: '7 ÷ 2 = 3.5. The destination gets the rounded value 4. The math register keeps the details: the quotient 3 in S:14 and the remainder 1 in S:13.',
  },
  {
    topic: SPEED, bloom: 'apply', lesson: 'state-machine', lab: 19,
    prompt: 'The sensors are 150 ft apart, and mph = 10227 ÷ T4:0.ACC with a time base of 0.01 s. A car needs 2.27 s. How fast is it?',
    right: ['45 mph', 'Correct. 10227 ÷ 227 = 45.05.'],
    wrong: [
      ['66 mph', 'This is the speed in feet per second.'],
      ['4505 mph', 'ACC is 227 and not 2.27, because it counts hundredths.'],
      ['23 mph', 'This is half the right value.'],
    ],
    explanation: 'ACC = 2.27 s ÷ 0.01 s = 227. 10227 ÷ 227 ≈ 45. Check: 150 ft ÷ 2.27 s = 66 ft/s, and 66 ÷ 1.4667 = 45 mph.',
  },
  {
    topic: SPEED, bloom: 'apply', lesson: 'state-machine', lab: 19,
    prompt: 'You move the two sensors to 75 ft apart. Which number replaces 10227 in the speed formula?',
    right: ['About 5114', 'Correct. Half the distance needs half the constant.'],
    wrong: [
      ['About 20454', 'This is for twice the distance.'],
      ['Still 10227', 'The constant contains the distance.'],
      ['About 2557', 'This is a quarter. The distance counts only once.'],
    ],
    explanation: 'Constant = distance ÷ 1.4667 × 100. For 150 ft this is 10227, and for 75 ft it is 5114. A car at the same speed needs half the time, so the result stays right.',
  },
  {
    topic: SPEED, bloom: 'apply', lesson: 'state-machine', lab: 19,
    prompt: 'The sum of all speeds is 150 for 3 cars. The next car drives 70 mph. What should N7:2, the average, show?',
    visual: { kind: 'io-table', head: ['Word', 'Meaning', 'Before the car'], rows: [['N7:0', 'Car count', '3'], ['N7:3', 'Sum of speeds', '150'], ['N7:2', 'Average', '50']] },
    right: ['55', 'Correct. (150 + 70) ÷ 4.'],
    wrong: [
      ['60', 'This is (50 + 70) ÷ 2. It gives the new car as much weight as the first three together.'],
      ['73', 'This divides the new sum by the old count of 3.'],
      ['50', 'The average must react to the new car.'],
    ],
    explanation: 'Sum: 150 + 70 = 220. Count: 3 + 1 = 4. Average: 220 ÷ 4 = 55. Update the count and the sum first, then divide.',
  },
  {
    topic: MATH, bloom: 'apply', lesson: 'math-faults',
    prompt: 'The program calculates N7:0 = 300 × 200 ÷ 100. The final result of 600 fits easily. What is the problem?',
    visual: { kind: 'ladder', program: 'MUL 300 200 N7:0\nDIV N7:0 100 N7:0' },
    right: ['The product 60,000 does not fit, so the first step overflows', 'Correct. Divide first, or use smaller numbers.'],
    wrong: [
      ['The two rungs use the same word, which is not allowed', 'They may. The second rung works on the result of the first.'],
      ['The DIV comes after the MUL, so it uses the old value', 'Lower rungs see the new value.'],
      ['The MUL works with constants, but it needs two addresses', 'Constants are allowed as sources.'],
    ],
    explanation: 'Every step of a calculation must fit into 16 bits, not just the last one. 300 ÷ 100 × 200 = 600 stays small all the time.',
  },
  {
    topic: TRAFFIC, bloom: 'apply', lesson: 'state-machine', lab: 20,
    prompt: 'North-south turns green at t = 0. A car stands on the E-W sensor from t = 0 on. When does E-W turn green?',
    visual: { kind: 'io-table', head: ['Rule', 'Time'], rows: [['Demand needed before a change', '4 s'], ['Minimum green, north-south', '9 s'], ['Yellow', '4 s'], ['All red', '1.5 s']] },
    right: ['At 14.5 s', 'Correct. 9 + 4 + 1.5.'],
    wrong: [
      ['At 9.5 s', 'This starts yellow at 4 s and ignores the minimum green.'],
      ['At 18.5 s', 'The 4 s of demand run during the minimum green, not after it.'],
      ['At 13 s', 'This forgets the all-red interval.'],
    ],
    explanation: 'The demand is accepted at 4 s, but green lasts at least 9 s. Yellow from 9 to 13 s, all red from 13 to 14.5 s, then E-W turns green.',
  },
  {
    topic: TRAFFIC, bloom: 'apply', lesson: 'state-machine', lab: 20,
    prompt: 'E-W turns green. The last car leaves its sensor after 3 s, and no other car comes. How long is E-W green in total?',
    right: ['13 s', 'Correct. 3 s plus 10 s with a clear sensor.'],
    wrong: [
      ['10 s', 'The 10 s start when the sensor clears, not when green begins.'],
      ['21 s', 'This is the maximum. It applies only while cars keep coming.'],
      ['3 s', 'The signal waits for another 10 s in case more cars come.'],
    ],
    explanation: 'A requested green ends 10 s after its sensor clears, or after 21 s at the latest. 3 + 10 = 13 s, which is less than 21 s.',
  },
  {
    topic: TRAFFIC, bloom: 'apply', lesson: 'state-machine', lab: 20,
    prompt: 'N7:0 is the interval (0 green, 1 yellow, 2 all red), and N7:1 is the direction (1 = N-S straight). When is this lamp on?',
    visual: { kind: 'ladder', program: 'EQU N7:1 1 EQU N7:0 1 OTE O:0/1', symbols: { 'N7:1': 'DIRECTION', 'N7:0': 'INTERVAL' } },
    right: ['While N-S straight is in its yellow interval', 'Correct. Direction 1 and interval 1.'],
    wrong: [
      ['While N-S straight is in its green interval', 'Green is interval 0.'],
      ['While all directions have a red signal', 'All red is interval 2.'],
      ['While any of the directions shows yellow', 'The first EQU limits it to direction 1.'],
    ],
    explanation: 'Two EQU in series mean AND. Each lamp is decoded from the two numbers, so yellow can appear only in one direction at a time.',
  },
  {
    topic: SPEED, bloom: 'apply', lesson: 'counters', lab: 19,
    prompt: 'Each axle gives one pulse per sensor. After three normal two-axle cars, how many pulses has sensor 1 given, and what should N7:0 show?',
    right: ['6 pulses, and N7:0 shows 3', 'Correct. Two pulses belong to one car.'],
    wrong: [
      ['3 pulses, and N7:0 shows 3', 'Every car has two axles, so it gives two pulses.'],
      ['6 pulses, and N7:0 shows 6', 'This counts axles and not cars.'],
      ['12 pulses, and N7:0 shows 3', 'This adds the pulses of both sensors.'],
    ],
    explanation: '3 cars × 2 axles = 6 pulses on each sensor. The program must treat the two pulses as one car, for example by counting only when a car is complete.',
  },
  {
    topic: SPEED, bloom: 'analyze', lesson: 'state-machine', lab: 19,
    prompt: 'Cars pass at 40, 40, 40 and 80 mph. A student calculates new average = (old average + new speed) ÷ 2 and gets 60. Why is this wrong?',
    right: ['The last car counts as much as all earlier cars together', 'Correct. The true average is 200 ÷ 4 = 50.'],
    wrong: [
      ['The integer division rounds, and this makes the error of 10', 'Rounding changes the result by less than 1.'],
      ['The fastest car must always be left out of an average', 'Every valid car counts.'],
      ['The average must be calculated before the car is counted', 'The order is not the reason for this error.'],
    ],
    explanation: 'Keep a running sum and a count. (40 + 40 + 40 + 80) ÷ 4 = 50. Averaging an average gives the newest value a weight of one half.',
  },
  {
    topic: FAULTS, bloom: 'analyze', lesson: 'math-faults', lab: 19,
    prompt: 'The processor faults with 0020h as soon as it goes to RUN. This rung calculates the average. What is the cause and the cure?',
    visual: { kind: 'ladder', program: 'DIV N7:3 N7:0 N7:2', symbols: { 'N7:3': 'SUM', 'N7:0': 'COUNT', 'N7:2': 'AVERAGE' } },
    right: ['COUNT is 0 at the start, so divide only when COUNT is above 0', 'Correct. GRT N7:0 0 in front of the DIV solves it.'],
    wrong: [
      ['SUM is 0 at the start, so load it with 1 in the first scan', '0 divided by a number is fine. The divisor is the problem.'],
      ['AVERAGE is still empty, so clear it with a MOV before the DIV', 'DIV overwrites its destination anyway.'],
      ['DIV runs on every scan, so replace it with a SUB instruction', 'SUB does not calculate an average.'],
    ],
    explanation: 'Before the first car, COUNT is 0. Dividing by zero sets S:5/0, and at the end of the scan the processor faults. Protect every DIV whose divisor can be 0.',
  },
  {
    topic: ERRORS, bloom: 'analyze', lesson: 'state-machine', lab: 19,
    prompt: 'Sensor 2 pulses, but no car is being timed. What has most likely happened, and what should the program do?',
    right: ['A car came the wrong way, so latch the error and do not count it', 'Correct. Sensor 2 came before sensor 1.'],
    wrong: [
      ['A car was very fast, so calculate its speed with a time of 1', 'Even a fast car hits sensor 1 first.'],
      ['A car stopped between the sensors, so reset all the numbers', 'Then sensor 1 would have started the timing.'],
      ['A truck with three axles passed, so count it as two cars', 'It would also hit sensor 1 first.'],
    ],
    explanation: 'The order of the events carries the information. Remember to allow for the second axle of a car that has just been measured, because it also gives a pulse.',
  },
  {
    topic: ERRORS, bloom: 'analyze', lesson: 'timers', lab: 19,
    prompt: 'A car hits sensor 1 and then turns into a driveway. The next car is shown with 3 mph. What is missing in the program?',
    right: ['A timeout that raises an error when sensor 2 does not follow in time', 'Correct. The timer kept running for the lost car.'],
    wrong: [
      ['A second counter that counts the pulses of sensor 2 separately', 'Counting alone does not notice a missing car.'],
      ['A larger number in place of 10227 to make up for slow cars', 'This would make all other speeds wrong.'],
      ['A filter that removes all speeds below 5 mph from the display', 'This hides the symptom and leaves the timer running.'],
    ],
    explanation: 'Every wait needs a time limit. If a car is being timed and T4:0 reaches its preset, the car has stalled or left. Latch an error and stop the timing.',
  },
  {
    topic: TRAFFIC, bloom: 'analyze', lesson: 'state-machine', lab: 20,
    prompt: 'Two designs for the red lamp are compared. Why is this one safer than a rung that lists every state in which red should be on?',
    visual: { kind: 'ladder', program: 'XIO O:0/0 XIO O:0/1 OTE O:0/2', symbols: RED },
    right: ['Red is on whenever green and yellow are off, even in an unknown state', 'Correct. A forgotten state shows red and not darkness.'],
    wrong: [
      ['Red turns on faster, because the rung has just two contacts in it', 'The difference is a few microseconds.'],
      ['Red stays on when the PLC stops, because XIO works without power', 'No ladder logic runs when the PLC has stopped.'],
      ['Red can be on together with green, which warns the drivers better', 'The rung makes sure that this cannot happen.'],
    ],
    explanation: 'This is safe by construction. Whatever happens to the state numbers, the signal is never dark and never shows red together with green or yellow.',
  },
  {
    topic: MATH, bloom: 'analyze', lesson: 'math-faults', lab: 19,
    prompt: 'A part counter with ADD jumps by about 50 for every part, and the PLC faults after a while. Why?',
    visual: { kind: 'ladder', program: 'XIC I:0/5 ADD N7:0 1 N7:0', symbols: { 'I:0/5': 'PE1', 'N7:0': 'PARTS' } },
    right: ['ADD runs in every scan while the part blocks the sensor', 'Correct. Put an ONS in front, or use a CTU.'],
    wrong: [
      ['ADD reads and writes the same word, so it doubles the value', 'Using the same word is normal for counting.'],
      ['The sensor counts the reflections of 50 parts at the same time', 'The input is one bit. It is on for many scans.'],
      ['The value is written to N7, but parts must be counted in C5', 'N7 works well with a one-shot.'],
    ],
    explanation: 'A part in front of the sensor for 0.5 s with a 10 ms scan gives 50 additions. The value soon passes 32,767, and the overflow causes fault 0020h.',
  },
  {
    topic: TRAFFIC, bloom: 'analyze', lesson: 'state-machine',
    prompt: 'START moves the machine from step 0 to step 1. While the button is held, step 1 seems to be skipped. Why?',
    visual: { kind: 'ladder', program: 'EQU N7:0 0 XIC I:0/0 MOV 1 N7:0\nEQU N7:0 1 XIC I:0/0 MOV 2 N7:0', symbols: { 'N7:0': 'STEP', 'I:0/0': 'START' } },
    right: ['Rung 1 sees the new step in the same scan and moves on at once', 'Correct. The button is still 1.'],
    wrong: [
      ['MOV needs one full scan before the new value can be read', 'The new value is there for the next rung.'],
      ['EQU compares only when the processor has just been started', 'EQU compares in every scan.'],
      ['The two MOV instructions write the same word, so both fail', 'Both work, one after the other. That is the problem.'],
    ],
    explanation: 'Lower rungs see what upper rungs have written. Use a one-shot for the button, or let each step end with its own timer or sensor.',
  },
  {
    topic: DESIGN, bloom: 'analyze', lesson: 'plc-hardware',
    prompt: 'A team wrote the program first. At start-up they find that the panel has no input for the guard switch, and operators cannot see why the machine stops. Which step would have prevented both?',
    right: ['Listing the I/O and the operator needs, with a review by colleagues', 'Correct. Both gaps show up on paper.'],
    wrong: [
      ['Choosing a processor with a faster scan and more program memory', 'Neither problem is about speed or memory.'],
      ['Writing longer comments for each rung of the finished program', 'Comments help readers, but the input would still be missing.'],
      ['Testing the finished program for more hours before the start-up', 'Testing finds the gaps late, when they are expensive.'],
    ],
    explanation: 'Good design goes from the process to operator communication, data, I/O, speed and voltages. A second pair of eyes finds gaps before anything is bought or wired.',
  },
]);
