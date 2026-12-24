# PLC-SIMU: EET 343 Edition

**Learn ladder logic on machines you cannot break.** PLC-SIMU is a desktop trainer for relay wiring and RSLogix 500 style ladder programming. You write the program, a simulated MicroLogix 1100 scans it, and a conveyor, tank or traffic intersection does exactly what you told it to.

![A running ladder program next to a conveyor that dispenses and counts blocks](docs/conveyor.png)

## Download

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

- **20 experiments**, from a pushbutton and a lamp to a 4-way intersection with left-turn arrows.
- **A real scan cycle.** Timers, counters, one-shots, compares, math and processor faults follow RSLogix 500 rules. Run it live, or step one scan at a time.
- **A ladder editor** with drag and drop, nested branches, live power flow, data tables, and errors in plain English.
- **A coach, not an answer key.** Each lab explains why it works and has three levels of hints. Auto-Test operates your machine and tells you what went wrong.

| | |
| --- | --- |
| ![Traffic intersection](docs/traffic.png) | ![Hardwired relay trainer](docs/relay.png) |
| ![Condensate tank](docs/tank.png) | ![Dark mode](docs/dark.png) |

## Good to know

- Your work is saved automatically. **Save…** writes all 20 labs to one `.plcsimu` file that you can back up or hand in.
- Shift-click a pushbutton to keep it held while you press another one.
- The MicroLogix 1100 uses `ONS` for an in-line one-shot. `OSR` is an output with a storage bit and an output bit.
- The simulated scan takes 10 ms. A real controller is faster, so a self-resetting timer loses slightly more time here.

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or later.

```bash
npm install
npm start        # build and open the app
npm test         # engine tests, plus a reference solution for every lab
npm run dist     # make installers for your system
```

The scan engine is in `src/engine`, the machines in `src/sim`, and the lab guides and auto-tests in `src/labs`. The reference solutions are in `tests/solutions.ts`, so look there only if you want the answers.

---

An independent study tool. It is not affiliated with or endorsed by Rockwell Automation or Pittsburg State University. RSLogix, MicroLogix and Allen-Bradley are trademarks of Rockwell Automation.
