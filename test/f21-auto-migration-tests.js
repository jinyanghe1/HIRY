#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const {
  assert,
  createElectronStub,
  createLoggerStub,
  createTsModuleLoader,
  ensureDir,
  fileExists,
  listDirs,
  makeSandboxRoots,
  printReport,
  readText,
  rmrf,
  runCases,
  writeText,
} = require('./helpers/f21-test-utils');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const REPORT_PATH = path.join(__dirname, 'f21-auto-migration-report.json');

function loadDataManagerForSandbox(roots) {
  const loader = createTsModuleLoader(PROJECT_ROOT);
  const loggerStub = createLoggerStub();
  const electronStub = createElectronStub({
    userDataRoot: roots.userDataRoot,
    cacheRoot: roots.cacheRoot,
    appPath: roots.appPath,
  });

  const dataManagerModule = loader.loadTsModule('desktop/dataManager.ts', {
    electron: electronStub,
    '../logger': loggerStub.module,
  });

  return {
    dataManager: dataManagerModule,
    loggerEntries: loggerStub.entries,
  };
}

function getRuntimePaths(roots) {
  const userDataPath = path.join(roots.userDataRoot, 'HIRY');
  const cachePath = path.join(roots.cacheRoot, 'HIRY');
  return {
    userDataPath,
    cachePath,
    backupPath: path.join(userDataPath, 'backups'),
    dbPath: path.join(userDataPath, 'hiry.db'),
    walPath: path.join(userDataPath, 'hiry.db-wal'),
    shmPath: path.join(userDataPath, 'hiry.db-shm'),
    envPath: path.join(userDataPath, '.env'),
  };
}

function createLegacyDataFixture(legacyDir, options = {}) {
  ensureDir(legacyDir);
  const dbText = options.dbText || 'legacy-db';
  writeText(path.join(legacyDir, 'hiry.db'), dbText);

  if (options.withWal !== false) {
    writeText(path.join(legacyDir, 'hiry.db-wal'), options.walText || 'legacy-wal');
  }
  if (options.withShm !== false) {
    writeText(path.join(legacyDir, 'hiry.db-shm'), options.shmText || 'legacy-shm');
  }
  if (options.withEnv !== false) {
    writeText(path.join(legacyDir, '.env'), options.envText || 'KEY=legacy\n');
  }
}

function readBackupFolders(backupPath) {
  return listDirs(backupPath).sort();
}

async function main() {
  const cases = [];

  cases.push({
    id: 'A-01',
    name: 'initializeDataDirectories creates userData/cache/backups',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-a01-');
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        dataManager.initializeDataDirectories();

        const paths = getRuntimePaths(roots);
        assert.ok(fileExists(paths.userDataPath), 'userDataPath should exist');
        assert.ok(fileExists(paths.cachePath), 'cachePath should exist');
        assert.ok(fileExists(paths.backupPath), 'backupPath should exist');

        return {
          userDataPath: paths.userDataPath,
          cachePath: paths.cachePath,
          backupPath: paths.backupPath,
        };
      } finally {
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'A-02',
    name: 'migrateOldDataIfNeeded copies db/wal/shm/.env from OLD_DB_PATH',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-a02-');
      const oldEnv = process.env.OLD_DB_PATH;
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        createLegacyDataFixture(roots.oldDataRoot, {
          dbText: 'db-v1',
          walText: 'wal-v1',
          shmText: 'shm-v1',
          envText: 'ZOOM_TOKEN=test-token\n',
        });

        process.env.OLD_DB_PATH = roots.oldDataRoot;
        dataManager.migrateOldDataIfNeeded();

        assert.equal(readText(runtime.dbPath), 'db-v1');
        assert.equal(readText(runtime.walPath), 'wal-v1');
        assert.equal(readText(runtime.shmPath), 'shm-v1');
        assert.equal(readText(runtime.envPath), 'ZOOM_TOKEN=test-token\n');

        return {
          migratedFiles: ['hiry.db', 'hiry.db-wal', 'hiry.db-shm', '.env'],
          targetDir: runtime.userDataPath,
        };
      } finally {
        if (oldEnv === undefined) delete process.env.OLD_DB_PATH;
        else process.env.OLD_DB_PATH = oldEnv;
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'A-03',
    name: 'migration creates a pre-migration backup folder with metadata',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-a03-');
      const oldEnv = process.env.OLD_DB_PATH;
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        createLegacyDataFixture(roots.oldDataRoot, { dbText: 'legacy-db-a03' });

        process.env.OLD_DB_PATH = roots.oldDataRoot;
        dataManager.migrateOldDataIfNeeded();

        const backups = readBackupFolders(runtime.backupPath);
        assert.ok(backups.length >= 1, 'should create at least one backup folder');
        const backupDir = path.join(runtime.backupPath, backups[0]);
        const metadataPath = path.join(backupDir, 'metadata.json');
        assert.ok(fileExists(metadataPath), 'metadata.json should exist');

        const metadata = JSON.parse(readText(metadataPath));
        assert.ok(metadata.timestamp, 'metadata.timestamp should exist');
        assert.ok(metadata.appVersion, 'metadata.appVersion should exist');

        return {
          backupFolder: backups[0],
          metadataKeys: Object.keys(metadata),
        };
      } finally {
        if (oldEnv === undefined) delete process.env.OLD_DB_PATH;
        else process.env.OLD_DB_PATH = oldEnv;
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'A-04',
    name: 'migration is safe when target db already exists (no overwrite)',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-a04-');
      const oldEnv = process.env.OLD_DB_PATH;
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        ensureDir(runtime.userDataPath);
        writeText(runtime.dbPath, 'target-db-current');

        createLegacyDataFixture(roots.oldDataRoot, {
          dbText: 'legacy-db-should-not-overwrite',
        });
        process.env.OLD_DB_PATH = roots.oldDataRoot;

        dataManager.migrateOldDataIfNeeded();

        assert.equal(readText(runtime.dbPath), 'target-db-current');
        assert.ok(!fileExists(runtime.envPath), 'env should not be migrated when target db already exists');

        return {
          dbContent: readText(runtime.dbPath),
          skippedBecauseTargetExists: true,
        };
      } finally {
        if (oldEnv === undefined) delete process.env.OLD_DB_PATH;
        else process.env.OLD_DB_PATH = oldEnv;
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'A-05',
    name: 'migration no-ops safely when no legacy source exists',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-a05-');
      const oldEnv = process.env.OLD_DB_PATH;
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);

        process.env.OLD_DB_PATH = path.join(roots.base, 'missing-legacy');
        dataManager.migrateOldDataIfNeeded();

        assert.ok(!fileExists(runtime.dbPath), 'db should not be created');
        assert.ok(fileExists(runtime.userDataPath), 'userData directory should still exist');

        return {
          dbCreated: false,
          userDataDirExists: true,
        };
      } finally {
        if (oldEnv === undefined) delete process.env.OLD_DB_PATH;
        else process.env.OLD_DB_PATH = oldEnv;
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'A-06',
    name: 'migration is idempotent on second run (no overwrite, no extra backup)',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-a06-');
      const oldEnv = process.env.OLD_DB_PATH;
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        createLegacyDataFixture(roots.oldDataRoot, {
          dbText: 'legacy-first',
          envText: 'A=1\n',
        });

        process.env.OLD_DB_PATH = roots.oldDataRoot;
        dataManager.migrateOldDataIfNeeded();
        const firstDbContent = readText(runtime.dbPath);
        const backupCountAfterFirst = readBackupFolders(runtime.backupPath).length;

        writeText(path.join(roots.oldDataRoot, 'hiry.db'), 'legacy-second');
        writeText(path.join(roots.oldDataRoot, '.env'), 'A=2\n');
        dataManager.migrateOldDataIfNeeded();

        const secondDbContent = readText(runtime.dbPath);
        const backupCountAfterSecond = readBackupFolders(runtime.backupPath).length;

        assert.equal(firstDbContent, 'legacy-first');
        assert.equal(secondDbContent, 'legacy-first');
        assert.equal(backupCountAfterSecond, backupCountAfterFirst);

        return {
          backupCountAfterFirst,
          backupCountAfterSecond,
          dbContent: secondDbContent,
        };
      } finally {
        if (oldEnv === undefined) delete process.env.OLD_DB_PATH;
        else process.env.OLD_DB_PATH = oldEnv;
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'A-07',
    name: 'createBackup captures db/wal/shm/env for migration rollback readiness',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-a07-');
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        dataManager.initializeDataDirectories();

        writeText(runtime.dbPath, 'db-backup-ready');
        writeText(runtime.walPath, 'wal-backup-ready');
        writeText(runtime.shmPath, 'shm-backup-ready');
        writeText(runtime.envPath, 'X=1\n');

        const backupPath = dataManager.createBackup('f21-a07-backup');
        assert.ok(fileExists(path.join(backupPath, 'hiry.db')));
        assert.ok(fileExists(path.join(backupPath, 'hiry.db-wal')));
        assert.ok(fileExists(path.join(backupPath, 'hiry.db-shm')));
        assert.ok(fileExists(path.join(backupPath, '.env')));
        assert.ok(fileExists(path.join(backupPath, 'metadata.json')));

        return {
          backupPath,
          files: fs.readdirSync(backupPath).sort(),
        };
      } finally {
        rmrf(roots.base);
      }
    },
  });

  const report = await runCases({
    suiteName: 'F21 Scheme A - Auto Migration Granular Tests',
    cases,
    reportPath: REPORT_PATH,
  });

  printReport(report);
  process.exitCode = report.success ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
