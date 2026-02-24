import { spawnSync } from 'child_process';

const targetElectron = process.env.ELECTRON_BUILD_VERSION || '36.5.0';
let failed = false;

function run(label, cmd, args, extraEnv = {}) {
  console.log(`[dist-dmg-offline] ${label}`);
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });

  if (result.status !== 0) {
    failed = true;
    throw new Error(`${label} failed, exitCode=${result.status}`);
  }
}

function safeRun(label, cmd, args) {
  console.log(`[dist-dmg-offline] ${label}`);
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    env: process.env,
  });
  return result.status === 0;
}

try {
  run('build desktop', 'npm', ['run', 'build:desktop']);
  run('generate dependencies report', 'npm', ['run', 'gen:deps-report']);
  run('rebuild better-sqlite3 for electron', 'node', ['scripts/rebuild-electron-native.mjs'], {
    ELECTRON_BUILD_VERSION: targetElectron,
  });
  run('build dmg', 'npx', [
    'electron-builder',
    '--mac',
    'dmg',
    '--publish',
    'never',
    `-c.electronVersion=${targetElectron}`,
    '-c.electronDist=node_modules/electron/dist',
  ]);
} catch (error) {
  console.error(`[dist-dmg-offline] ${error instanceof Error ? error.message : String(error)}`);
} finally {
  const restored = safeRun('restore better-sqlite3 for local node', 'npm', [
    'rebuild',
    'better-sqlite3',
    '--prefix',
    'server',
    '--force',
  ]);

  if (!restored) {
    console.error('[dist-dmg-offline] failed to restore better-sqlite3 for local node runtime');
    process.exit(1);
  }

  if (failed) {
    process.exit(1);
  }
}
