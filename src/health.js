'use strict';
const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', '.git', 'runs', 'dist', 'coverage']);
const TEXT_EXT = new Set(['.js', '.ts', '.jsx', '.tsx', '.py', '.md', '.json', '.yml', '.yaml', '.sh', '.html', '.css']);
const LARGE_BYTES = 100 * 1024;
const MARKER = new RegExp('\\b(' + ['TO' + 'DO', 'FIX' + 'ME', 'HA' + 'CK', 'XX' + 'X'].join('|') + ')\\b[:\\s]?(.*)');

function walk(dir, root, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), root, out);
    } else if (entry.isFile()) {
      out.push(path.relative(root, path.join(dir, entry.name)));
    }
  }
  return out;
}

function scanRepo(root) {
  const startedAt = new Date().toISOString();
  const files = walk(root, root, []);
  const issues = [];
  const lower = files.map((f) => f.toLowerCase());
  const has = (names) => lower.some((f) => names.includes(path.basename(f)));

  if (!has(['readme.md', 'readme'])) issues.push({ type: 'missing-readme', severity: 'high', detail: 'No README found', fix: 'Add README.md with setup and usage' });
  if (!has(['license', 'license.md', 'licence', 'licence.md'])) issues.push({ type: 'missing-license', severity: 'medium', detail: 'No LICENSE found', fix: 'Add an open-source LICENSE (e.g. MIT)' });
  const hasTests = files.some((f) => /(^|\/)(test|tests|__tests__|spec)\//.test(f) || /\.(test|spec)\.[jt]sx?$/.test(f));
  if (!hasTests) issues.push({ type: 'missing-tests', severity: 'high', detail: 'No test files found', fix: 'Add tests under test/ and wire npm test' });
  if (!has(['package.json', 'pyproject.toml', 'requirements.txt', 'go.mod', 'cargo.toml'])) {
    issues.push({ type: 'missing-manifest', severity: 'low', detail: 'No dependency manifest found', fix: 'Add package.json or equivalent' });
  }

  let markers = 0;
  for (const rel of files) {
    const abs = path.join(root, rel);
    const size = fs.statSync(abs).size;
    if (size > LARGE_BYTES) {
      issues.push({ type: 'large-file', severity: 'medium', file: rel, detail: `${size} bytes (> ${LARGE_BYTES})`, fix: 'Split or move large file out of the repo' });
    }
    if (!TEXT_EXT.has(path.extname(rel).toLowerCase()) || size > LARGE_BYTES) continue;
    if (rel.endsWith('.md') || /(^|\/)(test|tests|__tests__)\//.test(rel)) continue; // markers in docs/tests are not debt
    const lines = fs.readFileSync(abs, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const m = line.match(MARKER);
      if (m) {
        markers += 1;
        issues.push({ type: 'marker', severity: m[1] === 'FIX' + 'ME' ? 'medium' : 'low', file: rel, line: i + 1, detail: `${m[1]}: ${(m[2] || '').trim()}`.slice(0, 160), fix: 'Resolve or file an issue and link it' });
      }
    });
  }

  const score = Math.max(0, 100 - issues.reduce((s, i) => s + ({ high: 15, medium: 7, low: 2 }[i.severity] || 2), 0));
  return {
    tool: 'night-shift-repo-health',
    version: '1.0.0',
    startedAt,
    finishedAt: new Date().toISOString(),
    target: path.resolve(root),
    filesScanned: files.length,
    markers,
    score,
    issueCount: issues.length,
    issues,
    handoff: issues.filter((i) => i.severity !== 'low').map((i) => ({ task: i.fix, file: i.file || null, severity: i.severity })),
  };
}

// Resolve parts under base and refuse anything escaping it (path traversal guard).
function resolveInside(base, ...parts) {
  const resolvedBase = path.resolve(base);
  const resolved = path.resolve(resolvedBase, ...parts);
  if (resolved !== resolvedBase && !resolved.startsWith(resolvedBase + path.sep)) {
    throw new Error(`Refusing path outside target directory: ${resolved}`);
  }
  return resolved;
}

function writeRun(root, report) {
  const rootReal = fs.realpathSync(root);
  if (!fs.statSync(rootReal).isDirectory()) throw new Error(`Target is not a directory: ${root}`);
  const runsDir = resolveInside(rootReal, 'runs');
  fs.mkdirSync(runsDir, { recursive: true });
  const stamp = String(report.startedAt).replace(/[^0-9A-Za-z-]/g, '-');
  const file = resolveInside(runsDir, `${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  const summary = [
    `# Night Shift morning report — ${report.startedAt}`,
    '',
    `- Target: \`${report.target}\``,
    `- Files scanned: ${report.filesScanned}`,
    `- Health score: **${report.score}/100**`,
    `- Issues: ${report.issueCount} (markers: ${report.markers})`,
    '',
    '## Fix handoff (for Tirion / human)',
    ...(report.handoff.length ? report.handoff.map((h) => `- [${h.severity}] ${h.task}${h.file ? ` — \`${h.file}\`` : ''}`) : ['- Nothing urgent. Repo is healthy.']),
    '',
  ].join('\n');
  fs.writeFileSync(resolveInside(runsDir, 'latest-summary.md'), summary);
  return file;
}

module.exports = { scanRepo, writeRun, resolveInside };
