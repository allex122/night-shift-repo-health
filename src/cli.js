#!/usr/bin/env node
'use strict';
const path = require('path');
const { scanRepo, writeRun } = require('./health');

const target = path.resolve(process.argv[2] || '.');
const report = scanRepo(target);
const file = writeRun(target, report);
console.log(`[${report.startedAt}] scanned ${report.filesScanned} files, score ${report.score}/100, ${report.issueCount} issue(s)`);
console.log(`run log: ${file}`);
console.log(`summary: ${path.join(target, 'runs', 'latest-summary.md')}`);
