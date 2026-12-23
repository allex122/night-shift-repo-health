#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { scanRepo, writeRun } = require('./health');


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

const target = safeTarget(process.argv[2]);
const report = scanRepo(target);
const file = writeRun(target, report);
console.log(`[${report.startedAt}] scanned ${report.filesScanned} files, score ${report.score}/100, ${report.issueCount} issue(s)`);
console.log(`run log: ${file}`);
console.log(`summary: ${path.join(target, 'runs', 'latest-summary.md')}`);
