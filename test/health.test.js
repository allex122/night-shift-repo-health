'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { scanRepo, writeRun } = require('../src/health');

let pass = 0;
const check = (name, fn) => { fn(); pass += 1; console.log('PASS', name); };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-'));
fs.writeFileSync(path.join(tmp, 'index.js'), '// TODO: refactor this\nconst x = 1;\n// FIXME: broken edge\n');

check('flags missing README/license/tests', () => {
  const r = scanRepo(tmp);
  const types = r.issues.map((i) => i.type);
  assert(types.includes('missing-readme'));
  assert(types.includes('missing-license'));
  assert(types.includes('missing-tests'));
});
check('finds TODO/FIXME markers with line numbers', () => {
  const r = scanRepo(tmp);
  const markers = r.issues.filter((i) => i.type === 'marker');
  assert.strictEqual(markers.length, 2);
  assert.strictEqual(markers[0].line, 1);
});
check('score drops below 100 and handoff is non-empty', () => {
  const r = scanRepo(tmp);
  assert(r.score < 100);
  assert(r.handoff.length > 0);
});
check('healthy repo scores 100', () => {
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
check('writeRun creates timestamped json + summary', () => {
  const r = scanRepo(tmp);
  const file = writeRun(tmp, r);
  assert(fs.existsSync(file));
  assert(fs.existsSync(path.join(tmp, 'runs', 'latest-summary.md')));
  assert.strictEqual(JSON.parse(fs.readFileSync(file, 'utf8')).score, 100);
});
console.log(`TOTAL ${pass} PASS`);
