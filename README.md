# Night Shift Repo-Health Crew 🌙

An overnight crew for the **Night Shift Hackathon** (WeMakeDevs × Sonar × Future AGI):
an **Omega** agent spec leads, a zero-dependency Node scanner does the real work,
**Tirion** applies the fixes, and nothing merges unless tests pass and the
**SonarQube Cloud** quality gate is green.

While you sleep, the crew scans your repo every hour, logs every run with a
timestamp, and leaves a morning report. Pull the plug mid-run — restart the
same command and it resumes from where it stopped.

## What it checks (real, no invented numbers)

- TODO / FIXME / HACK / XXX markers, with file + line
- Large files (> 100 KB)
- Missing README, LICENSE, tests, or dependency manifest
- A 0–100 health score and a severity-ranked fix handoff list

## Run it

```bash
npm test                      # 5 tests, zero dependencies
node src/cli.js               # one scan (cwd only) -> runs/<timestamp>.json + runs/latest-summary.md
npm run night                 # 6h unattended: hourly cycles, timestamped log
```

Pull-the-plug proof (fast demo):

```bash
node src/night-run.js --interval-sec 5 --cycles 3   # kill it mid-run (Ctrl+C)
node src/night-run.js --interval-sec 5 --cycles 3   # resumes: see RESUMED in runs/night-run.log
```

State lives in `runs/state.json`; every cycle appends to `runs/night-run.log`.

## Omega agent

`omega.agent.json` is the crew-lead spec (id, instructions, model). Validate/run:

```bash
omega validate --spec omega.agent.json
omega run --spec omega.agent.json --input "scan this repo and hand fixes to Tirion"
```

The spec uses Omega's key-free `echo` model so it validates with no API key;
point it at a real model for live reasoning. The scanner itself is plain Node
and needs no model at all.

## Tirion + SonarQube loop

1. Omega crew lead reads `runs/<timestamp>.json`, ranks issues by severity.
2. Each high/medium fix is handed to **Tirion** as a small single-file task.
3. Fix is accepted only when `npm test` passes **and** the SonarQube Cloud
   quality gate passes on `main`.
4. `runs/latest-summary.md` is the morning report.

## Layout

```
src/health.js      scanner (scanRepo, writeRun)
src/cli.js         one-shot scan
src/night-run.js   6h unattended loop with resume state
test/health.test.js
omega.agent.json   Omega crew-lead spec
runs/              timestamped run logs + morning report (generated)
```

MIT licensed. Built 23 Dec 2026 by Provash Sarker.
