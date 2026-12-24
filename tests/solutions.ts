import type { Wire } from '../src/sim/relay';

/** Reference answers used to prove that every lab can be solved. Not shipped in the app. */
export const relaySolutions: Record<number, Wire[]> = {
  1: [
    ['PS.+', 'S1.3'], ['S1.4', 'GL.1'], ['GL.2', 'PS.-'],
    ['PS.+', 'S2.1'], ['S2.2', 'RL.1'], ['RL.2', 'PS.-'],
  ],
  2: [
    ['PS.+', 'S1.3'], ['S1.4', 'CR.A1'], ['CR.A2', 'PS.-'],
    ['PS.+', 'CR.11'], ['CR.14', 'GL.1'], ['GL.2', 'PS.-'],
    ['PS.+', 'CR.21'], ['CR.22', 'RL.1'], ['RL.2', 'PS.-'],
  ],
  3: [
    ['PS.+', 'S2.1'], ['S2.2', 'S1.3'], ['S1.4', 'CR.A1'], ['CR.A2', 'PS.-'],
    ['S1.3', 'CR.11'], ['S1.4', 'CR.14'],
    ['PS.+', 'CR.21'], ['CR.24', 'GL.1'], ['GL.2', 'PS.-'], ['CR.22', 'RL.1'], ['RL.2', 'PS.-'],
  ],
};

export const ladderSolutions: Record<number, string> = {
  4: `
    XIC I:0/0 XIC I:0/3 OTE O:0/0 // Jog the conveyor while green is held
    XIC O:0/0 OTE O:0/1
    XIO O:0/0 OTE O:0/2`,
  5: `
    XIC I:0/0 XIO I:0/4 BST XIC I:0/3 NXB XIC O:0/0 BND OTE O:0/0 // Start/stop with seal-in
    XIC O:0/0 OTE O:0/1 // Running
    XIO O:0/0 OTE O:0/2 // Stopped`,
  6: `
    XIC I:0/0 XIC I:0/2 XIO I:0/4 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0
    XIC I:0/0 XIC I:0/1 XIC I:0/3 OTE B3:0/1
    BST XIC B3:0/0 NXB XIC B3:0/1 BND OTE O:0/0
    XIC O:0/0 OTE O:0/1
    XIO O:0/0 OTE O:0/2
    XIC I:0/1 OTE O:0/3`,
  7: `
    XIC I:0/0 XIC I:0/2 XIO I:0/6 BST XIC I:0/5 NXB XIC O:0/0 BND OTE O:0/0
    XIC O:0/0 OTE O:0/1
    XIC I:0/6 OTE O:0/3`,
  8: `
    XIC I:0/0 XIC I:0/1 XIC I:0/2 XIO B3:0/3 XIO B3:0/4 XIO B3:0/5 BST XIC B3:0/0 NXB XIC B3:0/1 NXB XIC B3:0/2 NXB XIC O:0/0 BND OTE O:0/0
    XIC O:0/0 OTE O:0/1
    XIO O:0/0 OTE O:0/2`,
  9: `
    XIC I:0/0 XIC I:0/5 XIC I:0/3 BST XIC I:0/2 NXB XIC O:0/0 BND OTE O:0/0 // Pump down from middle to bottom float
    BST XIC I:0/1 NXB XIC O:0/1 XIO I:0/4 BND OTE O:0/1 // High-level alarm, latched until RESET
    XIC O:0/0 OTE O:0/2 // Pump running light`,
  10: `
    XIO I:0/2 XIO O:0/1 BST XIC I:0/0 NXB XIC O:0/0 BND OTE O:0/0
    XIO I:0/2 XIO O:0/0 BST XIC I:0/1 NXB XIC O:0/1 BND OTE O:0/1`,
  11: `
    XIC I:0/0 XIC I:0/1 XIO I:0/4 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0 // AUTO run
    XIC I:0/0 XIC I:0/2 XIC I:0/3 OTE B3:0/1 // JOG run
    XIC I:0/5 ONS B3:1/0 OTE B3:1/1 // One pulse per press
    BST XIC B3:1/1 XIO B3:0/2 NXB XIO B3:1/1 XIC B3:0/2 BND OTE B3:0/2 // Toggle the selected pump
    BST XIC B3:0/0 NXB XIC B3:0/1 BND XIO B3:0/2 OTE O:0/0
    BST XIC B3:0/0 NXB XIC B3:0/1 BND XIC B3:0/2 OTE O:0/1
    BST XIC O:0/0 NXB XIC O:0/1 BND OTE O:0/2
    XIO O:0/0 XIO O:0/1 OTE O:0/3`,
  12: `
    XIC I:0/0 XIC I:0/2 XIO I:0/6 BST XIC I:0/5 NXB XIC B3:0/0 BND OTE B3:0/0 // Block is travelling
    XIC B3:0/0 TOF T4:0 1.0 2 // 2 second overrun
    XIC I:0/0 XIC I:0/2 XIC T4:0/DN BST XIC B3:0/0 NXB XIC O:0/0 BND OTE O:0/0 // Conveyor
    XIC O:0/0 XIO T4:2/DN TON T4:1 0.01 50 // Blinker
    XIC T4:1/DN TON T4:2 0.01 50
    XIC O:0/0 XIO T4:1/DN OTE O:0/4
    XIC I:0/1 XIC I:0/7 TON T4:3 1.0 2
    XIC T4:3/DN OTE O:0/1
    XIC I:0/1 XIC I:0/8 TOF T4:4 1.0 2
    XIC T4:4/DN OTE O:0/3
    XIC I:0/1 XIC I:0/9 RTO T4:5 1.0 3
    XIC I:0/3 RES T4:5
    XIC T4:5/DN OTE O:0/2`,
  13: `
    XIC I:0/0 XIC I:0/3 ONS B3:1/0 OTL B3:0/0
    BST XIO I:0/0 NXB XIC T4:2/DN BND OTU B3:0/0
    XIC B3:0/0 TON T4:0 1.0 1
    XIC T4:0/DN TON T4:1 1.0 1
    XIC T4:1/DN TON T4:2 1.0 2
    XIC B3:0/0 XIO T4:0/DN OTE O:0/4
    XIC T4:0/DN XIO T4:1/DN OTE O:0/5
    XIC T4:1/DN XIO T4:2/DN OTE O:0/0
    XIO B3:0/0 OTE O:0/1
    XIC B3:0/0 OTE O:0/3`,
  14: `
    XIC I:0/0 XIO I:0/4 BST XIC I:0/3 NXB XIC B3:0/0 BND OTE B3:0/0 // Automatic
    XIO B3:0/0 MOV 0 N7:0
    XIC B3:0/0 EQU N7:0 0 MOV 1 N7:0
    EQU N7:0 1 TON T4:0 1.0 1
    XIC T4:0/DN EQU N7:0 1 MOV 2 N7:0
    EQU N7:0 2 TON T4:1 1.0 1
    XIC T4:1/DN EQU N7:0 2 MOV 3 N7:0
    EQU N7:0 3 XIC I:0/6 MOV 4 N7:0
    EQU N7:0 4 TON T4:2 1.0 3
    XIC T4:2/DN EQU N7:0 4 MOV 5 N7:0
    EQU N7:0 5 XIO I:0/6 MOV 1 N7:0
    EQU N7:0 1 OTE O:0/4
    EQU N7:0 2 OTE O:0/5
    BST EQU N7:0 3 NXB EQU N7:0 5 BND OTE O:0/0
    EQU N7:0 4 OTE O:0/3
    XIC B3:0/0 OTE O:0/1
    XIO B3:0/0 OTE O:0/2`,
  15: `
    XIO I:0/4 TON T4:0 1.0 2 // Low for 2 s
    XIC I:0/4 TON T4:1 1.0 2 // Full for 2 s
    XIC I:0/0 XIC I:0/1 XIO T4:1/DN BST XIC T4:0/DN NXB XIC B3:0/0 BND OTE B3:0/0
    XIC B3:0/0 TON T4:2 1.0 10
    BST XIC B3:0/0 NXB XIC I:0/0 XIC I:0/2 XIC I:0/3 BND OTE O:0/0
    XIC T4:2/DN OTE O:0/1`,
  16: `
    XIC I:0/2 XIO T4:0/DN TON T4:0 1.0 1
    XIC T4:0/DN CTU C5:1 60
    XIC C5:1/DN CTU C5:2 60
    BST XIC C5:1/DN NXB XIC I:0/1 BND RES C5:1
    XIC C5:2/DN CTU C5:3 99
    BST XIC C5:2/DN NXB XIC I:0/1 BND RES C5:2
    XIC I:0/1 RES C5:3
    LES C5:1.ACC 30 OTE O:0/2
    GEQ C5:1.ACC 30 OTE O:0/1`,
  17: `
    XIC I:0/0 XIC I:0/3 ONS B3:1/0 BST RES C5:0 NXB OTL B3:0/0 BND // New batch
    BST XIO I:0/0 NXB XIC T4:2/DN BND OTU B3:0/0 // End of batch
    XIC B3:0/0 XIO C5:0/DN XIO T4:1/DN TON T4:0 1.0 1
    XIC T4:0/DN TON T4:1 1.0 1
    XIC B3:0/0 XIO C5:0/DN XIO T4:0/DN OTE O:0/4 // Load the chamber
    XIC T4:0/DN OTE O:0/5 // Drop the block
    XIC I:0/6 CTU C5:0 5 // Count at the exit
    XIC B3:0/0 XIC C5:0/DN TON T4:2 1.0 2 // Overrun
    XIC B3:0/0 OTE O:0/0
    XIC B3:0/0 OTE O:0/1
    XIC C5:0/DN XIO B3:0/0 OTE O:0/2`,
  18: `
    XIC I:0/1 ONS B3:0/0 ADD N7:0 1 N7:0
    GRT N7:0 2 MOV 0 N7:0
    EQU N7:0 0 BST MOV 100 T4:0.PRE NXB MOV 100 T4:1.PRE BND
    EQU N7:0 1 BST MOV 50 T4:0.PRE NXB MOV 50 T4:1.PRE BND
    EQU N7:0 2 BST MOV 20 T4:0.PRE NXB MOV 20 T4:1.PRE BND
    XIO I:0/0 XIO T4:1/DN TON T4:0 0.01 100
    XIC T4:0/DN TON T4:1 0.01 100
    XIO I:0/0 XIO T4:0/DN OTE O:0/0
    XIC T4:0/DN OTE O:0/1`,
  19: `
    XIC I:0/2 BST MOV 0 N7:0 NXB MOV 0 N7:1 NXB MOV 0 N7:2 NXB MOV 0 N7:3 NXB OTU O:0/0 NXB OTU B3:0/0 NXB OTU B3:0/1 NXB RES C5:0 BND // Reset
    XIC I:0/0 ONS B3:1/0 OTE B3:0/3 // Sensor 1 pulse
    XIC I:0/1 ONS B3:1/1 OTE B3:0/4 // Sensor 2 pulse
    XIC B3:0/3 XIO O:0/0 BST CTU C5:0 3 NXB OTL B3:0/0 BND // Count axles and start timing
    XIC C5:0/DN OTL O:0/0 // Truck
    XIC B3:0/4 XIO B3:0/0 XIO B3:0/1 OTL O:0/0 // Wrong way
    XIC B3:0/0 XIO O:0/0 TON T4:0 0.01 800
    XIC T4:0/DN OTL O:0/0 // Stalled
    XIC B3:0/4 XIC B3:0/1 OTU B3:0/1 // Second axle has left
    XIC B3:0/4 XIC B3:0/0 XIO O:0/0 BST DIV 10227 T4:0.ACC N7:1 NXB ADD N7:0 1 N7:0 NXB ADD N7:3 N7:1 N7:3 NXB DIV N7:3 N7:0 N7:2 NXB OTL B3:0/1 NXB RES C5:0 NXB OTU B3:0/0 BND`,
  20: `
    XIC S:1/15 BST MOV 0 N7:0 NXB MOV 1 N7:1 BND // Start with N-S straight green
    BST XIC I:0/1 NXB XIC I:0/3 BND XIO O:0/5 OTL B3:0/0 // N-S left demand
    XIC O:0/5 OTU B3:0/0
    BST XIC I:0/5 NXB XIC I:0/7 BND XIO O:0/11 OTL B3:0/2 // E-W left demand
    XIC O:0/11 OTU B3:0/2
    BST XIC I:0/4 NXB XIC I:0/6 BND XIO O:0/8 OTL B3:0/3 // E-W demand
    XIC O:0/8 OTU B3:0/3
    EQU N7:0 0 TON T4:0 1.0 6 // Green time
    XIC T4:0/DN BST NEQ N7:1 1 NXB XIC B3:0/0 NXB XIC B3:0/2 NXB XIC B3:0/3 BND MOV 1 N7:0
    EQU N7:0 1 TON T4:1 1.0 3 // Yellow time
    XIC T4:1/DN MOV 2 N7:0
    EQU N7:0 2 TON T4:2 0.01 150 // All-red time
    XIC T4:2/DN BST MOV N7:1 N7:2 NXB MOV 1 N7:1 NXB MOV 0 N7:0 BND // Default next phase
    XIC T4:2/DN NEQ N7:2 0 XIC B3:0/0 MOV 0 N7:1
    XIC T4:2/DN LIM 1 N7:2 2 XIC B3:0/3 MOV 3 N7:1
    XIC T4:2/DN EQU N7:2 1 XIC B3:0/2 MOV 2 N7:1
    EQU N7:1 1 EQU N7:0 0 OTE O:0/2 // N-S straight
    EQU N7:1 1 EQU N7:0 1 OTE O:0/1
    XIO O:0/2 XIO O:0/1 OTE O:0/0
    EQU N7:1 0 EQU N7:0 0 OTE O:0/5 // N-S left
    EQU N7:1 0 EQU N7:0 1 OTE O:0/4
    XIO O:0/5 XIO O:0/4 OTE O:0/3
    EQU N7:1 3 EQU N7:0 0 OTE O:0/8 // E-W straight
    EQU N7:1 3 EQU N7:0 1 OTE O:0/7
    XIO O:0/8 XIO O:0/7 OTE O:0/6
    EQU N7:1 2 EQU N7:0 0 OTE O:0/11 // E-W left
    EQU N7:1 2 EQU N7:0 1 OTE O:0/10
    XIO O:0/11 XIO O:0/10 OTE O:0/9`,
};
