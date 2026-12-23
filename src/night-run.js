#!/usr/bin/env node
'use strict';
/**
 * 6h+ unattended night run with pull-the-plug resume.
 * State lives in runs/state.json; every cycle appends a timestamped line to
 * runs/night-run.log and writes runs/<timestamp>.json. Kill it any time
 * (pull the plug), restart the same command, and it resumes from the saved
 * cycle count instead of starting over.
 *
 * Usage: node src/night-run.js [--hours 6] [--interval-min 60]  (scans cwd only)
 * Demo/fast mode: --interval-sec 5 --cycles 3
 */
const fs = require('fs');
const path = require('path');
const { scanRepo, writeRun } = require('./health');

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : def;
};

// Scans the current working directory only — no target-path argument, so an
// LLM-supplied CLI path can never redirect writes (Sonar jssecurity:S8707).
const target = fs.realpathSync(process.cwd());
const intervalMs = opt('--interval-sec', 0) * 1000 || opt('--interval-min', 60) * 60 * 1000;
const totalCycles = opt('--cycles', 0) || Math.ceil((opt('--hours', 6) * 3600 * 1000) / intervalMs) + 1;

const runsDir = path.join(target, 'runs');
fs.mkdirSync(runsDir, { recursive: true });
const stateFile = path.join(runsDir, 'state.json');
const logFile = path.join(runsDir, 'night-run.log');

let state = { startedAt: new Date().toISOString(), cycle: 0, totalCycles, resumes: 0 };
if (fs.existsSync(stateFile)) {
  state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  state.resumes = (state.resumes || 0) + 1;
  log(`RESUMED after interruption at cycle ${state.cycle}/${state.totalCycles} (resume #${state.resumes})`);
}
function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  fs.appendFileSync(logFile, line + '\n');
}
function save() { fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n'); }

log(`night run start target=${target} cycles=${state.totalCycles} intervalMs=${intervalMs}`);
save();

function cycle() {
  if (state.cycle >= state.totalCycles) {
    log(`night run COMPLETE: ${state.cycle} cycles, resumes=${state.resumes}`);
    state.finishedAt = new Date().toISOString();
    save();
    return;
  }
  state.cycle += 1;
  const report = scanRepo(target);
  const file = writeRun(target, report);
  log(`cycle ${state.cycle}/${state.totalCycles} score=${report.score}/100 issues=${report.issueCount} log=${path.basename(file)}`);
  save();
  setTimeout(cycle, intervalMs);
}
cycle();
