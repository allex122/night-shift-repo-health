#!/usr/bin/env node
'use strict';
/**
 * 6h+ unattended night run with pull-the-plug resume.
 * State lives in runs/state.json; every cycle appends a timestamped line to
 * runs/night-run.log and writes runs/<timestamp>.json. Kill it any time
 * (pull the plug), restart the same command, and it resumes from the saved
 * cycle count instead of starting over.
 *
 * Usage: node src/night-run.js [targetDir] [--hours 6] [--interval-min 60]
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

// Only scan the current working directory or a folder inside it: a CLI
// argument must never point the scanner/writer at arbitrary paths.
function safeTarget(arg) {
  const cwd = fs.realpathSync(process.cwd());
  const resolved = fs.existsSync(path.resolve(cwd, arg || '.')) ? fs.realpathSync(path.resolve(cwd, arg || '.')) : path.resolve(cwd, arg || '.');
  if (resolved !== cwd && !resolved.startsWith(cwd + path.sep)) {
    console.error(`Refusing target outside current directory: ${resolved}`);
    process.exit(2);
  }
  return resolved;
}

const target = safeTarget(args.find((a) => !a.startsWith('--') && Number.isNaN(Number(a))));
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
