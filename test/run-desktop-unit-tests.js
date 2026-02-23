/**
 * 桌面打包/更新相关单元测试
 * 1) DeepSeek 配置优先级（DB > ENV > 默认）
 * 2) 更新失败冷却策略
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

function nowISO() {
  return new Date().toISOString();
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

async function run() {
  const root = path.resolve(__dirname, '..');
  const reportPath = path.join(root, 'test', 'desktop-report.json');
  const tempDbDir = path.join('/tmp', `hiry-desktop-unit-${Date.now()}`);

  process.env.DB_PATH = tempDbDir;
  process.env.DEEPSEEK_API_KEY = 'env-deepseek-key';
  process.env.DEEPSEEK_MODEL = 'deepseek-chat';
  process.env.DEEPSEEK_BASE_URL = 'https://env.deepseek.example';
  ensureDir(tempDbDir);

  const dbModule = require(path.join(root, 'server', 'dist', 'database.js'));
  dbModule.initializeDatabase();
  const db = dbModule.default;

  const ai = require(path.join(root, 'server', 'dist', 'services', 'ai.js'));
  const updateState = require(path.join(root, 'desktop', 'dist', 'update-state.js'));

  const results = [];

  async function runCase(id, fn) {
    const started = Date.now();
    try {
      const detail = await fn();
      results.push({ id, pass: true, durationMs: Date.now() - started, detail });
    } catch (error) {
      results.push({
        id,
        pass: false,
        durationMs: Date.now() - started,
        detail: { error: error.message || String(error) },
      });
    }
  }

  await runCase('deepseek.env-fallback', async () => {
    db.prepare(`DELETE FROM config WHERE key = 'deepseek'`).run();
    const cfg = ai.resolveDeepSeekRuntimeConfig();
    assert.ok(cfg);
    assert.equal(cfg.apiKey, 'env-deepseek-key');
    assert.equal(cfg.model, 'deepseek-chat');
    assert.equal(cfg.baseUrl, 'https://env.deepseek.example');
    assert.equal(cfg.source, 'env');
    return cfg;
  });

  await runCase('deepseek.db-priority', async () => {
    db.prepare(`INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)`).run(
      'deepseek',
      JSON.stringify({
        apiKey: 'db-deepseek-key',
        model: 'deepseek-reasoner',
        baseUrl: 'https://db.deepseek.example',
      })
    );
    const cfg = ai.resolveDeepSeekRuntimeConfig();
    assert.ok(cfg);
    assert.equal(cfg.apiKey, 'db-deepseek-key');
    assert.equal(cfg.model, 'deepseek-reasoner');
    assert.equal(cfg.baseUrl, 'https://db.deepseek.example');
    assert.equal(cfg.source, 'db');
    return cfg;
  });

  await runCase('deepseek.db-partial-fallback-env-key', async () => {
    db.prepare(`INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)`).run(
      'deepseek',
      JSON.stringify({
        model: 'db-model-only',
      })
    );
    const cfg = ai.resolveDeepSeekRuntimeConfig();
    assert.ok(cfg);
    assert.equal(cfg.apiKey, 'env-deepseek-key');
    assert.equal(cfg.model, 'db-model-only');
    assert.equal(cfg.source, 'env');
    return cfg;
  });

  await runCase('updater.cooldown-same-version', async () => {
    const state = updateState.markUpdateFailed('1.0.1', 1000);
    assert.equal(
      updateState.shouldSkipUpdatePrompt(
        state,
        '1.0.1',
        1000 + updateState.UPDATE_FAILURE_COOLDOWN_MS - 1
      ),
      true
    );
    assert.equal(
      updateState.shouldSkipUpdatePrompt(
        state,
        '1.0.1',
        1000 + updateState.UPDATE_FAILURE_COOLDOWN_MS + 1
      ),
      false
    );
    return { cooldownMs: updateState.UPDATE_FAILURE_COOLDOWN_MS };
  });

  await runCase('updater.cooldown-different-version', async () => {
    const state = updateState.markUpdateFailed('1.0.1', Date.now());
    assert.equal(updateState.shouldSkipUpdatePrompt(state, '1.0.2'), false);
    return { ok: true };
  });

  const passed = results.filter((item) => item.pass).length;
  const failed = results.length - passed;
  const report = {
    generatedAt: nowISO(),
    totalCases: results.length,
    passed,
    failed,
    success: failed === 0,
    results,
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
  if (!report.success) {
    console.error(`[Desktop Unit] failed: ${failed}/${results.length}`);
    process.exitCode = 1;
  } else {
    console.log(`[Desktop Unit] passed: ${passed}/${results.length}`);
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
