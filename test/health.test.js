'use strict';
const { test } = require('node:test');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { scanRepo, writeRun } = require('../src/health');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-'));
fs.writeFileSync(path.join(tmp, 'index.js'), '// TODO: refactor this\nconst x = 1;\n// FIXME: broken edge\n');

test('flags missing README/license/tests', () => {
  const r = scanRepo(tmp);
  const types = r.issues.map((i) => i.type);
  assert(types.includes('missing-readme'));
  assert(types.includes('missing-license'));
  assert(types.includes('missing-tests'));
});

test('finds TODO/FIXME markers with line numbers', () => {
  const r = scanRepo(tmp);
  const markers = r.issues.filter((i) => i.type === 'marker');
  assert.strictEqual(markers.length, 2);
  assert.strictEqual(markers[0].line, 1);
});

test('score drops below 100 and handoff is non-empty', () => {
  const r = scanRepo(tmp);
  assert(r.score < 100);
  assert(r.handoff.length > 0);
});

test('healthy repo scores 100', () => {
  fs.writeFileSync(path.join(tmp, 'README.md'), '# x\n');
  fs.writeFileSync(path.join(tmp, 'LICENSE'), 'MIT\n');
  fs.writeFileSync(path.join(tmp, 'package.json'), '{}\n');
  fs.mkdirSync(path.join(tmp, 'test'));
  fs.writeFileSync(path.join(tmp, 'test', 'a.test.js'), '');
  fs.writeFileSync(path.join(tmp, 'index.js'), 'const x = 1;\n');
  const r = scanRepo(tmp);
  assert.strictEqual(r.score, 100);
  assert.strictEqual(r.issueCount, 0);
});

test('writeRun creates timestamped json + summary', () => {
  const r = scanRepo(tmp);
  const file = writeRun(tmp, r);
  assert(fs.existsSync(file));
  assert(fs.existsSync(path.join(tmp, 'runs', 'latest-summary.md')));
  assert.strictEqual(JSON.parse(fs.readFileSync(file, 'utf8')).score, 100);
});

test('--json flag prints health score as JSON', () => {
  const { execSync } = require('child_process');
  const cliPath = path.resolve(__dirname, '../src/cli.js');
  // Run cli.js with --json in tmp dir
  const out = execSync(`node ${cliPath} --json`, { cwd: tmp, encoding: 'utf8' });
  const parsed = JSON.parse(out);
  assert.strictEqual(typeof parsed.score, 'number');
  assert.strictEqual(parsed.score, 100);
  assert.strictEqual(parsed.tool, 'night-shift-repo-health');
});

