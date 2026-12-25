# PLC-SIMU: EET 343 Edition

**Learn ladder logic on machines you cannot break.** PLC-SIMU is a desktop trainer for relay wiring and RSLogix 500 style ladder programming. Guided lessons explain each idea, you write the program, a simulated MicroLogix 1100 scans it, and a conveyor, tank or traffic intersection does exactly what you told it to.

![Home screen with the learning roadmap](docs/home.png)

## Download

The [download page](https://manuelrdev.github.io/plc-simu/) picks the right file for your system. Or choose it here:

| System | Download |
| --- | --- |
| **macOS**, Apple silicon (M1 and later) | [PLC-SIMU-mac-arm64.dmg](https://github.com/manuelrdev/plc-simu/releases/latest/download/PLC-SIMU-mac-arm64.dmg) |
| **macOS**, Intel | [PLC-SIMU-mac-x64.dmg](https://github.com/manuelrdev/plc-simu/releases/latest/download/PLC-SIMU-mac-x64.dmg) |
| **Windows** 10 and 11 | [PLC-SIMU-win-x64.exe](https://github.com/manuelrdev/plc-simu/releases/latest/download/PLC-SIMU-win-x64.exe) |
| **Linux**, any distribution | [PLC-SIMU-linux-x86_64.AppImage](https://github.com/manuelrdev/plc-simu/releases/latest/download/PLC-SIMU-linux-x86_64.AppImage) |
| **Linux**, Debian and Ubuntu | [PLC-SIMU-linux-amd64.deb](https://github.com/manuelrdev/plc-simu/releases/latest/download/PLC-SIMU-linux-amd64.deb) |

The installers are not signed with a paid certificate, so your system asks once before the first start:

- **macOS:** open the app, close the warning, then go to System Settings → Privacy & Security and choose **Open Anyway**.
- **Windows:** choose **More info**, then **Run anyway**.
- **Linux AppImage:** make the file executable first: `chmod +x PLC-SIMU-linux-x86_64.AppImage`.

## What is inside

- **20 guided experiments** in five units, from a pushbutton and a lamp to a 4-way intersection with left-turn arrows. Home shows your progress.
- **An exam for every unit.** 125 questions with diagrams, and a 30-question final. Study mode explains every answer, and you can drill the ones you missed.
- **PLC Academy.** Fifteen short lessons, from AC and DC to state machines, most with live circuits, and a dictionary of all 25 instructions with the mistake that everybody makes once.
- **A coach for every lab.** Milestones with "think first" questions, a live I/O map, and four levels of hints that end in a guided walkthrough. Auto-Test operates your machine and tells you what went wrong and what to read again.
- **A real scan cycle.** Timers, counters, one-shots, compares, math and processor faults follow RSLogix 500 rules. In STEP mode you see what each scan reads, solves and writes.
- **A relay trainer** with wires that run neatly through ducts, colours for +24 V, 0 V and switched wires, and moving dashes where current flows.
- **A free sandbox** with six machines and no goals.

| | |
| --- | --- |
| ![A running ladder program next to a conveyor that dispenses blocks](docs/conveyor.png) | ![Hardwired relay trainer](docs/relay.png) |
| ![Traffic intersection](docs/traffic.png) | ![Exam question with a ladder diagram](docs/exam.png) |

## Good to know

- Your work is saved automatically. **Save** writes all labs and your progress to one `.plcsimu` file that you can back up or hand in. Files from older versions still open.
- **Settings** checks GitHub for a new version and downloads the installer for your system.
- Shift-click a pushbutton to keep it held while you press another one.
- The MicroLogix 1100 uses `ONS` for an in-line one-shot. `OSR` is an output with a storage bit and an output bit.
- The simulated scan takes 10 ms. A real controller is faster, so a self-resetting timer loses slightly more time here.

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or later.

```bash
npm install
npm start        # build and open the app
npm test         # all tests, including a solution for every lab
npm run dist     # make installers for your system
```

The scan engine is in `src/engine`, the machines in `src/sim`, the lab guides, walkthroughs and auto-tests in `src/labs`, the lessons in `src/academy`, and the exam questions in `src/exams`. The download page is `docs/index.html`. The tests run every walkthrough against its own auto-test.

---

An independent study tool. It is not affiliated with or endorsed by Rockwell Automation or Pittsburg State University. RSLogix, MicroLogix and Allen-Bradley are trademarks of Rockwell Automation.
