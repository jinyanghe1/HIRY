import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

function readRootPackageJson() {
  const pkgPath = path.join(process.cwd(), 'package.json');
  const raw = fs.readFileSync(pkgPath, 'utf-8');
  return JSON.parse(raw);
}

function extractSemver(input) {
  if (!input) return '';
  const hit = String(input).match(/\d+\.\d+\.\d+/);
  return hit ? hit[0] : '';
}

function resolveElectronVersion() {
  const envVersion = extractSemver(process.env.ELECTRON_BUILD_VERSION);
  if (envVersion) return envVersion;

  const pkg = readRootPackageJson();
  const depVersion =
    extractSemver(pkg?.devDependencies?.electron) ||
    extractSemver(pkg?.dependencies?.electron);
  if (depVersion) return depVersion;

  throw new Error('无法解析 Electron 版本，请设置 ELECTRON_BUILD_VERSION');
}

function run() {
  const electronVersion = resolveElectronVersion();
  const arch = process.env.npm_config_arch || process.arch;

  console.log(`[native-rebuild] target electron=${electronVersion}, arch=${arch}`);

  const env = {
    ...process.env,
    npm_config_runtime: 'electron',
    npm_config_target: electronVersion,
    npm_config_arch: arch,
    npm_config_disturl: 'https://electronjs.org/headers',
  };

  const result = spawnSync(
    'npm',
    ['rebuild', 'better-sqlite3', '--prefix', 'server'],
    {
      stdio: 'inherit',
      env,
    }
  );

  if (result.status !== 0) {
    throw new Error(`重建 better-sqlite3 失败，exitCode=${result.status}`);
  }

  console.log('[native-rebuild] better-sqlite3 rebuilt for electron runtime');
}

run();
