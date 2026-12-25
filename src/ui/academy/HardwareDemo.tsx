import { useState } from 'react';
import { Segmented } from '../controls';
import { Figure } from './LiveLadder';

/** Rows of [name, details, examples]. */
const TABLES = {
  hardware: {
    label: 'Hardware',
    head: ['Type', 'What you get', 'Trade-off'],
    rows: [
      ['Brick (embedded)', 'Processor, supply and fixed I/O in one case', 'Low cost. If one I/O point fails, you replace the whole unit.'],
      ['Mini back-plane', 'Embedded I/O, and expansion modules that snap on. The MicroLogix 1100 is one, with Ethernet built in.', 'Moderate cost and room to grow.'],
      ['Rack (modular)', 'A chassis with a card for each job', 'High cost. The most I/O, the best networking, and cards that can be swapped.'],
    ],
  },
  inputs: {
    label: '4 input types',
    head: ['Type', 'Signals', 'Typical devices'],
    rows: [
      ['Discrete', '24 VDC, 120 VAC: on or off', 'Pushbuttons, limit and float switches, photoeyes, proximity sensors, selectors'],
      ['Analog', '0–10 VDC, −10 to +10 VDC, 4–20 mA', 'Temperature, pressure and level transmitters'],
      ['Networked', 'Ethernet/IP, DeviceNet, ControlNet, Remote I/O', 'Remote stations and smart sensors'],
      ['Special purpose', 'Thermocouple, RTD, high-speed counter, TTL', 'Furnaces, encoders, fast pulses'],
    ],
  },
  outputs: {
    label: '4 output types',
    head: ['Type', 'Signals', 'Typical devices'],
    rows: [
      ['Discrete', 'Transistor: 24 VDC. Triac: 120 VAC. Relay: dry contact for AC or DC.', 'Lamps, solenoids, starter coils, horns'],
      ['Analog', '0–10 VDC, −10 to +10 VDC, 4–20 mA', 'Speed command of a drive, proportional valves'],
      ['Networked', 'Ethernet/IP, DeviceNet, ControlNet, Remote I/O', 'Drives and valve blocks'],
      ['Special purpose', 'Servo, high-speed analog, TTL, isolated output', 'Positioning and electronics'],
    ],
  },
  memory: {
    label: 'Memory',
    head: ['Kind', 'How it works', 'Example'],
    rows: [
      ['Fixed data tables', 'Every kind of data has a numbered file: O, I, S, B3, T4, C5, N7. RSLogix 500 works this way.', 'B3:0/0, T4:0.ACC, N7:2'],
      ['Open, tag-based', 'You create variables with names. Studio 5000 works this way.', 'Conveyor_Run'],
    ],
  },
  design: {
    label: 'Design rules',
    head: ['Step', 'Question', 'Result'],
    rows: [
      ['1. Process', 'What does the whole machine do, step by step?', 'A description that everybody agrees with'],
      ['2. Operator', 'What must people see and control?', 'Buttons, lights and screens'],
      ['3. Data', 'What has to be recorded?', 'Counts, times and alarms'],
      ['4. I/O', 'Which devices are connected, and are they NO or NC?', 'The I/O list'],
      ['5. Motion', 'How fast and how exact must it be?', 'High-speed inputs, drives or servos'],
      ['6. Voltages', 'Which power and control voltages are there?', 'Supplies, contactors and output types'],
      ['7. Review', 'What have we missed?', 'A check by colleagues before anything is built'],
    ],
  },
} as const;
type Tab = keyof typeof TABLES;

export function HardwareDemo() {
  const [tab, setTab] = useState<Tab>('hardware');
  const { head, rows } = TABLES[tab];
  return (
    <Figure>
      <Segmented label="Topic" value={tab} onChange={setTab} options={(Object.keys(TABLES) as Tab[]).map((id) => ({ id, label: TABLES[id].label }))} />
      <table className="mt-3 w-full text-xs">
        <thead><tr className="text-left text-muted">{head.map((h) => <th key={h} className="py-1.5 pr-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name} className="border-t border-line align-top">
              <th scope="row" className="py-2 pr-3 text-left font-bold whitespace-nowrap">{name}</th>
              {cells.map((c) => <td key={c} className="py-2 pr-3">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Figure>
  );
}
