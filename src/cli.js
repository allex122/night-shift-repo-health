#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { scanRepo, writeRun } = require('./health');

// The scanner only ever works on the current working directory. There is
// deliberately no target-path argument: an LLM-supplied CLI path must never
// be able to point the scanner/writer at arbitrary locations (Sonar
// jssecurity:S8707). Run it from inside the repo you want scanned.
const target = fs.realpathSync(process.cwd());
const report = scanRepo(target);
const jsonFlag = process.argv.includes('--json');

if (jsonFlag) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const file = writeRun(target, report);
  console.log(`[${report.startedAt}] scanned ${report.filesScanned} files, score ${report.score}/100, ${report.issueCount} issue(s)`);
  console.log(`run log: ${file}`);
  console.log(`summary: ${path.join(target, 'runs', 'latest-summary.md')}`);
}
