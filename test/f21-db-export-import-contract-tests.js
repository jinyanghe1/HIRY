#!/usr/bin/env node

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
const REPORT_PATH = path.join(__dirname, 'f21-db-export-import-report.json');
const STRICT_B = process.env.F21_B_STRICT === '1';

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
  return {
    userDataPath,
    backupPath: path.join(userDataPath, 'backups'),
    dbPath: path.join(userDataPath, 'hiry.db'),
    walPath: path.join(userDataPath, 'hiry.db-wal'),
    shmPath: path.join(userDataPath, 'hiry.db-shm'),
    envPath: path.join(userDataPath, '.env'),
  };
}

function inspectDataManagerIPCRegistration() {
  const loader = createTsModuleLoader(PROJECT_ROOT);
  const loggerStub = createLoggerStub();
  const handlers = new Map();

  const ipcMainStub = {
    handle(channel, fn) {
      handlers.set(channel, fn);
    },
  };

  const dataManagerStub = {
    getUserDataPath: () => '/tmp/hiry-user',
    getDatabasePath: () => '/tmp/hiry-user/hiry.db',
    getEnvFilePath: () => '/tmp/hiry-user/.env',
    getBackupPath: () => '/tmp/hiry-user/backups',
    getCachePath: () => '/tmp/hiry-cache',
    getUserDataStats: () => ({
      databaseSize: '1 MB',
      backupSize: '2 MB',
      totalSize: '3 MB',
      backupCount: 1,
    }),
    listBackups: () => [{ name: 'backup-1', time: '2026-02-26', size: '1 MB' }],
    createBackup: (name) => `/tmp/hiry-user/backups/${name || 'auto-backup'}`,
    restoreBackup: () => undefined,
    deleteBackup: () => undefined,
  };

  let loadError = null;
  try {
    const mod = loader.loadTsModule('desktop/dataManagerIPC.ts', {
      electron: { ipcMain: ipcMainStub },
      '../logger': loggerStub.module,
      './dataManager': dataManagerStub,
    });
    mod.registerDataManagerIPC();
  } catch (error) {
    loadError = error;
  }

  return {
    handlers,
    loadError,
  };
}

function discoverFeatureBTransferModule() {
  const loader = createTsModuleLoader(PROJECT_ROOT);
  const loggerStub = createLoggerStub();
  const electronStub = createElectronStub({
    userDataRoot: '/tmp/f21-b-user-data',
    cacheRoot: '/tmp/f21-b-cache',
    appPath: '/Applications/HIRY.app/Contents/Resources/app.asar',
  });

  const candidates = [
    'desktop/dataTransfer.ts',
    'desktop/data-transfer.ts',
    'desktop/dist/dataTransfer.js',
    'desktop/dist/data-transfer.js',
  ];

  const fs = require('fs');
  const found = candidates.find((rel) => fs.existsSync(path.join(PROJECT_ROOT, rel)));
  if (!found) {
    return {
      found: false,
      reason: 'No Feature B transfer module file found yet',
    };
  }

  try {
    const mod = found.endsWith('.ts')
      ? loader.loadTsModule(found, {
          electron: electronStub,
          '../logger': loggerStub.module,
          './dataManager': {},
        })
      : loader.loadJsModule(found, {
          electron: electronStub,
        });

    const exportFnName = [
      'exportDatabase',
      'exportDb',
      'exportDatabaseFile',
      'exportDatabaseSnapshot',
    ].find((name) => typeof mod[name] === 'function');

    const importFnName = [
      'importDatabase',
      'importDb',
      'importDatabaseFile',
      'importDatabaseSnapshot',
    ].find((name) => typeof mod[name] === 'function');

    const validateFnName = [
      'validateSQLiteDatabaseFile',
      'validateImportDatabaseFile',
      'validateImportFile',
    ].find((name) => typeof mod[name] === 'function');

    return {
      found: true,
      path: found,
      module: mod,
      exportFnName,
      importFnName,
      validateFnName,
    };
  } catch (error) {
    return {
      found: true,
      path: found,
      loadError: error,
    };
  }
}

function pendingSkip(reason) {
  return STRICT_B ? null : reason;
}

async function main() {
  const ipcInspection = inspectDataManagerIPCRegistration();
  const featureBModule = discoverFeatureBTransferModule();

  const featureBImplementedSignal =
    (ipcInspection.handlers && (
      ipcInspection.handlers.has('data-manager:export-db') ||
      ipcInspection.handlers.has('data-manager:import-db')
    )) ||
    (featureBModule.found && !featureBModule.loadError &&
      (featureBModule.exportFnName || featureBModule.importFnName));

  const pendingReason = 'Feature B (manual export/import database) is not implemented yet; tests are prepared and currently skipped. Set F21_B_STRICT=1 to enforce.';

  const cases = [];

  cases.push({
    id: 'B-01',
    name: 'dataManager backup foundation: createBackup stores db/wal/shm/.env',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-b01-');
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        dataManager.initializeDataDirectories();

        writeText(runtime.dbPath, 'db-before-export');
        writeText(runtime.walPath, 'wal-before-export');
        writeText(runtime.shmPath, 'shm-before-export');
        writeText(runtime.envPath, 'K=V\n');

        const backupPath = dataManager.createBackup('b01-pre-import');
        assert.ok(fileExists(path.join(backupPath, 'hiry.db')));
        assert.ok(fileExists(path.join(backupPath, 'hiry.db-wal')));
        assert.ok(fileExists(path.join(backupPath, 'hiry.db-shm')));
        assert.ok(fileExists(path.join(backupPath, '.env')));
        assert.ok(fileExists(path.join(backupPath, 'metadata.json')));

        return {
          backupPath,
          files: require('fs').readdirSync(backupPath).sort(),
        };
      } finally {
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'B-02',
    name: 'dataManager backup foundation: restoreBackup restores db and env',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-b02-');
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        dataManager.initializeDataDirectories();

        writeText(runtime.dbPath, 'db-original');
        writeText(runtime.envPath, 'STATE=original\n');
        writeText(runtime.walPath, 'wal-original');

        dataManager.createBackup('restore-target');

        writeText(runtime.dbPath, 'db-mutated');
        writeText(runtime.envPath, 'STATE=mutated\n');
        writeText(runtime.walPath, 'wal-mutated');

        dataManager.restoreBackup('restore-target');

        assert.equal(readText(runtime.dbPath), 'db-original');
        assert.equal(readText(runtime.envPath), 'STATE=original\n');
        assert.equal(readText(runtime.walPath), 'wal-original');

        return {
          restored: true,
          db: readText(runtime.dbPath),
        };
      } finally {
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'B-03',
    name: 'dataManager backup foundation: deleteBackup removes backup directory',
    run: async () => {
      const roots = makeSandboxRoots('hiry-f21-b03-');
      try {
        const { dataManager } = loadDataManagerForSandbox(roots);
        const runtime = getRuntimePaths(roots);
        dataManager.initializeDataDirectories();

        writeText(runtime.dbPath, 'db-data');
        const backupPath = dataManager.createBackup('delete-me');
        assert.ok(fileExists(backupPath));

        dataManager.deleteBackup('delete-me');
        assert.ok(!fileExists(backupPath), 'backup directory should be removed');

        return {
          remainingBackups: listDirs(runtime.backupPath),
        };
      } finally {
        rmrf(roots.base);
      }
    },
  });

  cases.push({
    id: 'B-04',
    name: 'dataManagerIPC registers existing data-management handlers (baseline)',
    run: async () => {
      if (ipcInspection.loadError) {
        throw ipcInspection.loadError;
      }
      const expected = [
        'data-manager:get-paths',
        'data-manager:get-stats',
        'data-manager:list-backups',
        'data-manager:create-backup',
        'data-manager:restore-backup',
        'data-manager:delete-backup',
      ];

      for (const name of expected) {
        assert.ok(ipcInspection.handlers.has(name), `missing baseline handler: ${name}`);
      }

      const createBackupHandler = ipcInspection.handlers.get('data-manager:create-backup');
      const result = await createBackupHandler(null, 'manual-test');
      assert.equal(result.success, true);
      assert.equal(typeof result.message, 'string');

      return {
        registeredHandlers: Array.from(ipcInspection.handlers.keys()).sort(),
      };
    },
  });

  cases.push({
    id: 'B-05',
    name: 'IPC contract: registers data-manager:export-db handler',
    skip:
      !featureBImplementedSignal && !STRICT_B
        ? pendingReason
        : null,
    run: async () => {
      if (ipcInspection.loadError) throw ipcInspection.loadError;
      assert.ok(
        ipcInspection.handlers.has('data-manager:export-db'),
        'missing handler data-manager:export-db'
      );
      return { handler: 'data-manager:export-db' };
    },
  });

  cases.push({
    id: 'B-06',
    name: 'IPC contract: registers data-manager:import-db handler',
    skip:
      !featureBImplementedSignal && !STRICT_B
        ? pendingReason
        : null,
    run: async () => {
      if (ipcInspection.loadError) throw ipcInspection.loadError;
      assert.ok(
        ipcInspection.handlers.has('data-manager:import-db'),
        'missing handler data-manager:import-db'
      );
      return { handler: 'data-manager:import-db' };
    },
  });

  cases.push({
    id: 'B-07',
    name: 'Feature B module contract: exports database export/import functions',
    skip:
      (!featureBModule.found || featureBModule.loadError) && !STRICT_B
        ? pendingReason
        : null,
    run: async () => {
      if (!featureBModule.found) {
        throw new Error(featureBModule.reason || 'Feature B transfer module not found');
      }
      if (featureBModule.loadError) {
        throw featureBModule.loadError;
      }
      assert.ok(featureBModule.exportFnName, 'missing export database function');
      assert.ok(featureBModule.importFnName, 'missing import database function');
      return {
        modulePath: featureBModule.path,
        exportFnName: featureBModule.exportFnName,
        importFnName: featureBModule.importFnName,
        validateFnName: featureBModule.validateFnName || null,
      };
    },
  });

  cases.push({
    id: 'B-08',
    name: 'Export contract (pending): checkpoint must run before database file copy',
    skip:
      (!featureBModule.found || !featureBModule.exportFnName) && !STRICT_B
        ? pendingReason
        : pendingSkip('Needs Feature B implementation + test hook to verify checkpoint/copy order'),
    run: async () => {
      throw new Error(
        'Pending test: implement Feature B export function with injectable checkpoint/copy hooks for deterministic verification'
      );
    },
  });

  cases.push({
    id: 'B-09',
    name: 'Import contract (pending): reject invalid sqlite file/header and missing core tables',
    skip:
      (!featureBModule.found || !featureBModule.importFnName) && !STRICT_B
        ? pendingReason
        : pendingSkip('Needs Feature B implementation + validation API exposure'),
    run: async () => {
      throw new Error(
        'Pending test: implement import validation hooks (sqlite header + required table checks)'
      );
    },
  });

  cases.push({
    id: 'B-10',
    name: 'Import contract (pending): pre-import backup, wal/shm cleanup, rollback on failure',
    skip:
      (!featureBModule.found || !featureBModule.importFnName) && !STRICT_B
        ? pendingReason
        : pendingSkip('Needs Feature B implementation + fault injection path'),
    run: async () => {
      throw new Error(
        'Pending test: implement import flow with rollback semantics and expose deterministic failure injection for tests'
      );
    },
  });

  const report = await runCases({
    suiteName: 'F21 Scheme B - Manual DB Export/Import Granular Tests (Contract + Foundation)',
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
