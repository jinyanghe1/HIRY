const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

function nowIso() {
  return new Date().toISOString();
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function rmrf(targetPath) {
  if (fs.existsSync(targetPath)) {
    fs.rmSync(targetPath, { recursive: true, force: true });
  }
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeText(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf-8');
}

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf-8');
}

function fileExists(filePath) {
  return fs.existsSync(filePath);
}

function listDirs(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs.readdirSync(dirPath).filter((name) => {
    return fs.statSync(path.join(dirPath, name)).isDirectory();
  });
}

function listFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs.readdirSync(dirPath).filter((name) => {
    return fs.statSync(path.join(dirPath, name)).isFile();
  });
}

function safeJsonParse(text, fallback) {
  try {
    return JSON.parse(text);
  } catch (_error) {
    return fallback;
  }
}

function tryRequireTypescript() {
  try {
    return require('typescript');
  } catch (_error) {
    return null;
  }
}

function resolveFileCandidate(basePath) {
  const candidates = [
    basePath,
    `${basePath}.js`,
    `${basePath}.ts`,
    `${basePath}.json`,
    path.join(basePath, 'index.js'),
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.json'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function createTsModuleLoader(rootDir) {
  const ts = tryRequireTypescript();
  if (!ts) {
    throw new Error('typescript module is required to load .ts files in tests');
  }

  const moduleCache = new Map();

  function loadAnyModule(filePath, mocks) {
    const absPath = path.resolve(filePath);
    if (moduleCache.has(absPath)) {
      return moduleCache.get(absPath).exports;
    }

    const ext = path.extname(absPath);
    if (ext === '.json') {
      return safeJsonParse(fs.readFileSync(absPath, 'utf-8'), {});
    }
    if (ext === '.js') {
      return require(absPath);
    }
    if (ext !== '.ts') {
      return require(absPath);
    }

    const source = fs.readFileSync(absPath, 'utf-8');
    const transpiled = ts.transpileModule(source, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
        resolveJsonModule: true,
      },
      fileName: absPath,
    }).outputText;

    const module = { exports: {} };
    moduleCache.set(absPath, module);

    const dirname = path.dirname(absPath);
    const wrapped = new Function(
      'exports',
      'require',
      'module',
      '__filename',
      '__dirname',
      transpiled
    );

    function localRequire(request) {
      if (Object.prototype.hasOwnProperty.call(mocks, request)) {
        return mocks[request];
      }

      if (request.startsWith('.')) {
        const resolved = resolveFileCandidate(path.resolve(dirname, request));
        if (!resolved) {
          const err = new Error(`Cannot resolve module '${request}' from ${absPath}`);
          err.code = 'MODULE_NOT_FOUND';
          throw err;
        }
        if (Object.prototype.hasOwnProperty.call(mocks, resolved)) {
          return mocks[resolved];
        }
        return loadAnyModule(resolved, mocks);
      }

      return require(request);
    }

    wrapped(module.exports, localRequire, module, absPath, dirname);
    return module.exports;
  }

  return {
    loadTsModule(tsPath, mocks = {}) {
      return loadAnyModule(path.resolve(rootDir, tsPath), mocks);
    },
    loadJsModule(jsPath, mocks = {}) {
      return loadAnyModule(path.resolve(rootDir, jsPath), mocks);
    },
  };
}

async function runCases(options) {
  const suiteName = options.suiteName;
  const cases = options.cases || [];
  const reportPath = options.reportPath;

  const results = [];
  for (const testCase of cases) {
    const started = Date.now();
    if (testCase.skip) {
      results.push({
        id: testCase.id,
        name: testCase.name,
        skipped: true,
        passed: false,
        durationMs: 0,
        details: testCase.skip,
      });
      continue;
    }

    try {
      const details = await testCase.run();
      results.push({
        id: testCase.id,
        name: testCase.name,
        skipped: false,
        passed: true,
        durationMs: Date.now() - started,
        details: details || {},
      });
    } catch (error) {
      results.push({
        id: testCase.id,
        name: testCase.name,
        skipped: false,
        passed: false,
        durationMs: Date.now() - started,
        details: {
          error: error && error.message ? error.message : String(error),
        },
      });
    }
  }

  const passedTests = results.filter((item) => item.passed).length;
  const failedTests = results.filter((item) => !item.passed && !item.skipped).length;
  const skippedTests = results.filter((item) => item.skipped).length;
  const report = {
    suiteName,
    generatedAt: nowIso(),
    totalTests: results.length,
    passedTests,
    failedTests,
    skippedTests,
    success: failedTests === 0,
    results,
  };

  if (reportPath) {
    ensureDir(path.dirname(reportPath));
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
  }

  return report;
}

function printReport(report) {
  const title = report.suiteName || 'Test Suite';
  console.log('\n' + '='.repeat(60));
  console.log(title);
  console.log('='.repeat(60));
  console.log(`Total: ${report.totalTests}`);
  console.log(`Pass : ${report.passedTests}`);
  console.log(`Fail : ${report.failedTests}`);
  console.log(`Skip : ${report.skippedTests}`);

  for (const result of report.results) {
    if (result.skipped) {
      console.log(`- SKIP ${result.id}: ${result.name} (${result.details})`);
      continue;
    }
    if (result.passed) {
      console.log(`- PASS ${result.id}: ${result.name}`);
    } else {
      console.log(`- FAIL ${result.id}: ${result.name} -> ${result.details.error}`);
    }
  }
  console.log('='.repeat(60));
}

function createLoggerStub() {
  const entries = [];
  function push(level, message, meta) {
    entries.push({ level, message, meta });
  }

  return {
    entries,
    module: {
      __esModule: true,
      default: {
        info(message, meta) {
          push('info', message, meta);
        },
        warn(message, meta) {
          push('warn', message, meta);
        },
        error(message, meta) {
          push('error', message, meta);
        },
      },
    },
  };
}

function createElectronStub(paths) {
  const userDataRoot = paths.userDataRoot;
  const cacheRoot = paths.cacheRoot;
  const appPath = paths.appPath;

  return {
    app: {
      getPath(name) {
        if (name === 'userData') return userDataRoot;
        if (name === 'cache') return cacheRoot;
        throw new Error(`Unsupported app.getPath('${name}') in test stub`);
      },
      getAppPath() {
        return appPath;
      },
    },
  };
}

function makeSandboxRoots(prefix) {
  const base = makeTempDir(prefix || 'hiry-f21-');
  const roots = {
    base,
    userDataRoot: path.join(base, 'electron-user-data'),
    cacheRoot: path.join(base, 'electron-cache'),
    appPath: path.join(base, 'Applications', 'HIRY.app', 'Contents', 'Resources', 'app.asar'),
    oldDataRoot: path.join(base, 'legacy-data'),
  };
  ensureDir(roots.userDataRoot);
  ensureDir(roots.cacheRoot);
  ensureDir(path.dirname(roots.appPath));
  return roots;
}

module.exports = {
  assert,
  ensureDir,
  rmrf,
  makeTempDir,
  makeSandboxRoots,
  writeText,
  readText,
  fileExists,
  listDirs,
  listFiles,
  safeJsonParse,
  createTsModuleLoader,
  runCases,
  printReport,
  createLoggerStub,
  createElectronStub,
};
