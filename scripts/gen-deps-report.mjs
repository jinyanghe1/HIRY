import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const outputPath = path.join(root, 'DEPENDENCIES.txt');

const targets = [
  { label: 'Root', packagePath: 'package.json', lockPath: 'package-lock.json' },
  { label: 'Server', packagePath: 'server/package.json', lockPath: 'server/package-lock.json' },
  { label: 'Client', packagePath: 'client/package.json', lockPath: 'client/package-lock.json' },
];

function readJson(relativePath) {
  const fullPath = path.join(root, relativePath);
  if (!fs.existsSync(fullPath)) return null;
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
}

function lockHash(relativePath) {
  const fullPath = path.join(root, relativePath);
  if (!fs.existsSync(fullPath)) return 'N/A';
  const content = fs.readFileSync(fullPath);
  return crypto.createHash('sha256').update(content).digest('hex');
}

function renderDeps(deps) {
  const pairs = Object.entries(deps || {}).sort(([a], [b]) => a.localeCompare(b));
  if (pairs.length === 0) return ['- (none)'];
  return pairs.map(([name, version]) => `- ${name}: ${version}`);
}

const lines = [];
lines.push('# HIRY Dependencies Report');
lines.push(`Generated At: ${new Date().toISOString()}`);
lines.push('');

for (const target of targets) {
  const pkg = readJson(target.packagePath);
  const lockfileSha = lockHash(target.lockPath);

  lines.push(`## ${target.label}`);
  lines.push(`- Package: ${(pkg && pkg.name) || 'unknown'}@${(pkg && pkg.version) || 'unknown'}`);
  lines.push(`- Package File: ${target.packagePath}`);
  lines.push(`- Lock File: ${target.lockPath}`);
  lines.push(`- Lock SHA256: ${lockfileSha}`);
  lines.push('');
  lines.push('### dependencies');
  lines.push(...renderDeps(pkg && pkg.dependencies));
  lines.push('');
  lines.push('### devDependencies');
  lines.push(...renderDeps(pkg && pkg.devDependencies));
  lines.push('');
}

fs.writeFileSync(outputPath, lines.join('\n'), 'utf-8');
console.log(`[deps] generated ${path.relative(root, outputPath)}`);
