#!/usr/bin/env node
/**
 * Zoom OAuth Service 单元测试
 * 测试 buildAuthorizationUrl、token 存储/读取、连接状态逻辑
 */

const path = require('path');

// 设置测试环境 DB
const testDbDir = path.join(__dirname, '..', 'data');
process.env.DB_PATH = testDbDir;

let passCount = 0;
let failCount = 0;
const results = [];

function assert(condition, testName) {
  if (condition) {
    passCount++;
    results.push({ name: testName, status: 'PASS' });
  } else {
    failCount++;
    results.push({ name: testName, status: 'FAIL' });
    console.error(`  FAIL: ${testName}`);
  }
}

async function runTests() {
  console.log('=== Zoom OAuth Service Unit Tests ===\n');

  // 动态 import (ESM compat via ts build)
  // 需要先 build server
  let zoomOAuth;
  try {
    zoomOAuth = require('../server/dist/services/zoom-oauth');
  } catch (err) {
    console.error('无法加载 zoom-oauth 模块，请先运行 cd server && npm run build');
    console.error(err.message);
    process.exit(1);
  }

  const db = require('../server/dist/database').default;

  // ---- Test 1: buildAuthorizationUrl ----
  {
    const url = zoomOAuth.buildAuthorizationUrl('test_client_id', 'http://localhost:3000/callback');
    assert(url.includes('https://zoom.us/oauth/authorize'), 'buildAuthorizationUrl: base URL correct');
    assert(url.includes('client_id=test_client_id'), 'buildAuthorizationUrl: client_id param');
    assert(url.includes('redirect_uri='), 'buildAuthorizationUrl: redirect_uri param');
    assert(url.includes('response_type=code'), 'buildAuthorizationUrl: response_type=code');
  }

  // ---- Test 2: saveOAuthTokens + getOAuthConfig ----
  {
    // 清除之前可能存在的数据
    db.prepare('DELETE FROM config WHERE key = ?').run('zoom_oauth');

    const testConfig = {
      mode: 'oauth',
      clientId: 'test_cid',
      clientSecret: 'test_secret',
      redirectUri: 'http://localhost:3000/callback',
      accessToken: 'test_access_token',
      refreshToken: 'test_refresh_token',
      expiresAt: Date.now() + 3600000,
      userEmail: 'test@example.com',
    };

    zoomOAuth.saveOAuthTokens(testConfig);
    const loaded = zoomOAuth.getOAuthConfig();
    assert(loaded !== null, 'getOAuthConfig: returns config after save');
    assert(loaded.mode === 'oauth', 'getOAuthConfig: mode is oauth');
    assert(loaded.clientId === 'test_cid', 'getOAuthConfig: clientId preserved');
    assert(loaded.accessToken === 'test_access_token', 'getOAuthConfig: accessToken preserved');
    assert(loaded.refreshToken === 'test_refresh_token', 'getOAuthConfig: refreshToken preserved');
    assert(loaded.userEmail === 'test@example.com', 'getOAuthConfig: userEmail preserved');
  }

  // ---- Test 3: getConnectionStatus (OAuth mode) ----
  {
    const status = zoomOAuth.getConnectionStatus();
    assert(status.mode === 'oauth', 'getConnectionStatus (OAuth): mode is oauth');
    assert(status.connected === true, 'getConnectionStatus (OAuth): connected is true');
    assert(status.email === 'test@example.com', 'getConnectionStatus (OAuth): email correct');
    assert(typeof status.expiresAt === 'number', 'getConnectionStatus (OAuth): expiresAt is number');
  }

  // ---- Test 4: clearOAuthTokens ----
  {
    zoomOAuth.clearOAuthTokens();
    const status = zoomOAuth.getConnectionStatus();
    // After clearing zoom_oauth, it may fall back to 'zoom' key (S2S) or return null
    const isCleared = status.mode === null || status.mode === 's2s';
    assert(isCleared, 'clearOAuthTokens: zoom_oauth key removed');
  }

  // ---- Test 5: getConnectionStatus (no config) ----
  {
    db.prepare('DELETE FROM config WHERE key = ?').run('zoom_oauth');
    db.prepare('DELETE FROM config WHERE key = ?').run('zoom');
    const status = zoomOAuth.getConnectionStatus();
    assert(status.mode === null, 'getConnectionStatus (none): mode is null');
    assert(status.connected === false, 'getConnectionStatus (none): connected is false');
  }

  // ---- Test 6: S2S fallback from 'zoom' key ----
  {
    const s2sConfig = JSON.stringify({
      accountId: 'test_account',
      clientId: 'test_cid_s2s',
      clientSecret: 'test_secret_s2s',
      userId: 'hr@company.com',
    });
    db.prepare('INSERT OR REPLACE INTO config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run('zoom', s2sConfig);

    const config = zoomOAuth.getOAuthConfig();
    assert(config !== null, 'S2S fallback: config loaded from zoom key');
    assert(config.mode === 's2s', 'S2S fallback: mode is s2s');
    assert(config.accountId === 'test_account', 'S2S fallback: accountId preserved');
    assert(config.clientId === 'test_cid_s2s', 'S2S fallback: clientId preserved');

    const status = zoomOAuth.getConnectionStatus();
    assert(status.mode === 's2s', 'getConnectionStatus (S2S): mode is s2s');
    assert(status.connected === true, 'getConnectionStatus (S2S): connected is true');
    assert(status.email === 'hr@company.com', 'getConnectionStatus (S2S): email is userId');
  }

  // ---- Test 7: OAuth config takes priority over S2S ----
  {
    const oauthConfig = {
      mode: 'oauth',
      clientId: 'oauth_cid',
      clientSecret: 'oauth_secret',
      accessToken: 'oauth_token',
      refreshToken: 'oauth_refresh',
      expiresAt: Date.now() + 3600000,
      userEmail: 'oauth@example.com',
    };
    zoomOAuth.saveOAuthTokens(oauthConfig);

    const config = zoomOAuth.getOAuthConfig();
    assert(config.mode === 'oauth', 'Priority: zoom_oauth takes priority over zoom');
    assert(config.clientId === 'oauth_cid', 'Priority: reads from zoom_oauth key');
  }

  // Cleanup
  db.prepare('DELETE FROM config WHERE key = ?').run('zoom_oauth');
  db.prepare('DELETE FROM config WHERE key = ?').run('zoom');

  // ---- Summary ----
  console.log('\n=== Results ===');
  results.forEach(r => {
    const icon = r.status === 'PASS' ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m';
    console.log(`  [${icon}] ${r.name}`);
  });
  console.log(`\nTotal: ${passCount + failCount} | Pass: ${passCount} | Fail: ${failCount}`);

  if (failCount > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
