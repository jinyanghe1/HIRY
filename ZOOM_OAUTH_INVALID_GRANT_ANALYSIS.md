# Zoom OAuth "invalid_grant" 错误分析与解决方案

## 🔍 问题分析

### 论坛信息总结
根据 Zoom 官方论坛讨论（https://devforum.zoom.us/t/oauth-2-0-reason-invalid-grant-error-invalid-grant/87409）：

**核心问题**：`redirect_uri` 在授权请求和 token 交换请求中不一致

### 当前代码流程

#### 前端 (ZoomCallback.tsx)
```
1. 用户点击"Connect Zoom"
   ↓
2. 打开授权页："https://zoom.us/oauth/authorize?response_type=code&client_id=XXX&redirect_uri=https://localhost:5173/settings/zoom/callback"
   ↓
3. 用户授权后，Zoom 重定向回：https://localhost:5173/settings/zoom/callback?code=xxxx
   ↓
4. 前端调用 exchangeZoomToken({ code })
   ↓
5. 后端请求 Zoom Token 端点
```

#### 后端 (zoom-oauth.ts)
```typescript
exchangeCodeForToken(code, clientId, clientSecret, redirectUri)
  ↓
POST https://zoom.us/oauth/token
  grant_type: "authorization_code"
  code: "xxxx"
  redirect_uri: redirectUri  // ← 必须与授权时的 redirect_uri 完全相同
  Authorization: Basic base64(clientId:clientSecret)
```

---

## ❌ 问题根源识别

### 1. **redirect_uri 不匹配** (最可能)

| 场景 | 授权端 | Token 端 | 结果 |
|------|------|--------|------|
| ✅ 正确 | `https://localhost:5173/settings/zoom/callback` | `https://localhost:5173/settings/zoom/callback` | 成功 |
| ❌ 错误1 | `https://localhost:5173/settings/zoom/callback` | `https://localhost:3001/settings/zoom/callback` | invalid_grant |
| ❌ 错误2 | `https://localhost:5173/settings/zoom/callback?state=abc` | `https://localhost:5173/settings/zoom/callback` | invalid_grant |
| ❌ 错误3 | `https://example.com/...` | `http://localhost:5173/...` (http vs https) | invalid_grant |

**代码中的疑点**：
- 在 Settings 页面中，生成授权 URL 时使用的 redirectUri 是什么？
- 在 ZoomCallback 接收到 code 后，调用后端时传递的 redirectUri 是什么？
- 这两个 redirectUri 是否完全相同？

### 2. **Authorization Header 编码问题** (次可能)

```typescript
// 当前实现 (zoom-oauth.ts L97-98)
const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
const headers = { Authorization: `Basic ${credentials}` };
```

**可能的问题**：
- 特殊字符未被正确转义（如果密钥包含 `:` 或 `/`）
- Base64 编码有问题

### 3. **Code 过期或已使用** (低概率)

- Zoom authorization code 有效期：10 分钟
- 如果多次调用 exchangeToken，第二次会报 invalid_grant

---

## 🛠️ 修复方案

### 方案 1: 增强日志记录与调试信息

**修改文件**：`server/src/services/zoom-oauth.ts`

添加详细的日志，输出请求参数以排查问题：

```typescript
export async function exchangeCodeForToken(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string
): Promise<ZoomTokenResponse> {
  // 📝 添加日志输出
  logger.info('🔄 Exchanging Zoom auth code for token', {
    clientId,
    redirectUri,
    codeLength: code.length,
    codePrefix: code.substring(0, 5) + '***',
  });

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  
  // ✅ 验证 credentials 编码
  logger.debug('Base64 credentials created', {
    credentialsLength: credentials.length,
    credentialsPrefix: credentials.substring(0, 10) + '***',
  });

  try {
    const response = await axios.post(
      'https://zoom.us/oauth/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    logger.info('✅ Zoom token exchange successful', {
      expiresIn: response.data.expires_in,
      tokenType: response.data.token_type,
    });

    return response.data;
  } catch (error: any) {
    // 📝 详细错误日志
    const errorData = error.response?.data;
    const status = error.response?.status;
    
    logger.error('❌ Zoom token exchange failed', {
      status,
      error: errorData?.error,
      reason: errorData?.reason,
      message: errorData?.message,
      requestData: {
        grant_type: 'authorization_code',
        code: code.substring(0, 5) + '***',
        redirect_uri: redirectUri,
      },
    });

    throw new Error(
      `Zoom OAuth 失败 [${status}]: ${errorData?.reason || errorData?.error || error.message}`
    );
  }
}
```

### 方案 2: 验证 redirectUri 匹配

**修改文件**：`server/src/routes/config.ts` (exchange-token 端点)

```typescript
router.post('/zoom/exchange-token', async (req: Request, res: Response) => {
  try {
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ success: false, message: '缺少授权码 (code)' });
    }

    const config = getOAuthConfig();
    if (!config || !config.clientId || !config.clientSecret) {
      return res.status(400).json({ 
        success: false, 
        message: 'Zoom OAuth 配置不完整，请先在设置页保存 Client ID 和 Client Secret' 
      });
    }
    if (!config.redirectUri) {
      return res.status(400).json({ 
        success: false, 
        message: 'Redirect URI 未配置，请重新保存 Zoom OAuth 设置' 
      });
    }

    // ✅ 新增：记录交换前的配置用于调试
    logger.info('🔐 Zoom OAuth token exchange requested', {
      clientId: config.clientId.substring(0, 5) + '***',
      redirectUri: config.redirectUri,
      codeLength: code.length,
    });

    // ✅ 验证 redirectUri 格式
    try {
      new URL(config.redirectUri); // 确保是有效的 URL
    } catch {
      return res.status(400).json({
        success: false,
        message: `无效的 Redirect URI: ${config.redirectUri}`,
      });
    }

    const tokenData = await exchangeCodeForToken(
      code,
      config.clientId,
      config.clientSecret,
      config.redirectUri
    );

    // 获取用户信息
    let userEmail = '';
    try {
      const userRes = await axios.get('https://api.zoom.us/v2/users/me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      userEmail = userRes.data.email || '';
      logger.info('✅ Zoom user info retrieved', { email: userEmail });
    } catch (err: any) {
      logger.warn('⚠️ Failed to get Zoom user info', { error: err.message });
    }

    // 保存到 DB
    saveOAuthTokens({
      ...config,
      mode: 'oauth',
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || '',
      expiresAt: Date.now() + (tokenData.expires_in * 1000),
      userEmail,
    });

    logger.info('💾 Zoom OAuth config saved to database');

    res.json({
      success: true,
      message: 'Zoom OAuth 授权成功',
      data: {
        email: userEmail,
        expiresAt: Date.now() + (tokenData.expires_in * 1000),
      },
    });
  } catch (error: any) {
    const msg = error.response?.data?.reason || error.response?.data?.message || error.message;
    logger.error('❌ Zoom OAuth token exchange failed', { 
      error: msg,
      details: error.response?.data,
    });
    res.status(500).json({ success: false, message: `授权失败: ${msg}` });
  }
});
```

### 方案 3: 修复前端 Settings 页面

**问题**：Settings 页面中生成授权 URL 时的 redirectUri 必须与后端保存的一致。

检查点：
- 确保 redirectUri 包含完整的域名和路径
- 不包含多余的查询参数（如 `?state=xxx`）
- HTTP/HTTPS 协议一致

**建议实现**：

```typescript
// client/src/pages/Settings.tsx 中的 Zoom 配置部分

const handleConnectZoom = async () => {
  // 确定当前环境的 redirectUri
  const protocol = window.location.protocol; // 'https:' or 'http:'
  const host = window.location.host;         // 'localhost:5173' or 'example.com'
  
  // ✅ 构建完整的、不带多余参数的 redirectUri
  const redirectUri = `${protocol}//${host}/settings/zoom/callback`;
  
  // 保存 redirectUri 到数据库（供后端使用）
  await configApi.updateZoomOAuth({
    clientId: inputs.clientId,
    clientSecret: inputs.clientSecret,
    redirectUri, // ← 关键：前后端必须相同
  });

  // 获取授权 URL
  const response = await configApi.getZoomOAuthUrl({
    clientId: inputs.clientId,
    redirectUri, // ← 必须与上面相同
  });

  // 跳转到 Zoom 授权页
  window.location.href = response.data.url;
};
```

---

## 📋 检查清单（排查步骤）

### 第 1 步：启用调试日志
```bash
# 查看服务器日志，找到 "Zoom OAuth token exchange requested" 的日志
tail -f server/logs/combined.log | grep -i zoom
```

记下：
- [ ] 前端发送的 code 长度
- [ ] 后端记录的 redirectUri
- [ ] Token 交换请求的详细参数

### 第 2 步：验证 redirectUri 一致性
```bash
# Settings 页面中的 redirectUri  →  应该是？
# 后端 DB 中的 config.redirectUri  →  应该是？
# 校验：两者是否完全相同（包括 http/https, port, path）
```

检查数据库：
```bash
sqlite3 data/hiry.db "SELECT key, value FROM config WHERE key = 'zoom_oauth';"
```

### 第 3 步：检查 Zoom OAuth 应用配置
访问 https://marketplace.zoom.us/develop/apps：
- [ ] 确认 Redirect URL 设置为正确的 URI
- [ ] 不带多余参数
- [ ] 协议一致（http/https）

### 第 4 步：手动测试
```bash
# 使用 curl 测试 token 交换（替换实际值）
curl -X POST https://zoom.us/oauth/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -H "Authorization: Basic $(echo -n 'CLIENT_ID:CLIENT_SECRET' | base64)" \
  -d "grant_type=authorization_code&code=AUTH_CODE&redirect_uri=EXACT_REDIRECT_URI"
```

---

## 🎯 推荐修复优先级

1. **优先级 1 - 必做**：
   - [ ] 在 zoom-oauth.ts 中添加详细调试日志
   - [ ] 验证前后端 redirectUri 完全相同
   - [ ] 检查 Zoom OAuth 应用设置中的 Redirect URLs

2. **优先级 2 - 强烈推荐**：
   - [ ] 添加 redirectUri 格式验证
   - [ ] 在前端动态构建 redirectUri（避免硬编码）
   - [ ] 保存 redirectUri 到数据库之前验证格式

3. **优先级 3 - 可选**：
   - [ ] 添加 code 防重放机制（内存缓存已使用的 code）
   - [ ] 实现 PKCE 流程（提高安全性）
   - [ ] 添加状态参数 (state param) 用于 CSRF 防护

---

## 📝 代码修复建议

### 文件 1：`server/src/services/zoom-oauth.ts`

添加详细的日志和错误处理（见上面的方案 1）。

### 文件 2：`server/src/routes/config.ts`

在 `/zoom/exchange-token` 端点添加验证和日志（见上面的方案 2）。

### 文件 3：Settings 页面

确保 redirectUri 动态构建且一致（见上面的方案 3）。

---

## 🧪 测试验证

### 测试场景：
1. ✅ 正常授权流程（应该成功）
2. ✅ 重复使用同一个 code（应该报 invalid_grant）
3. ✅ 修改 redirectUri 后重试（应该报 invalid_grant）
4. ✅ 多个浏览器同时授权（应该都成功）

---

## 📚 参考资源

- [Zoom OAuth 官方文档](https://developers.zoom.us/docs/integrations/oauth/)
- [Zoom OAuth "Invalid Grant" 论坛讨论](https://devforum.zoom.us/t/oauth-2-0-reason-invalid-grant-error-invalid-grant/87409)
- [RFC 6749 - OAuth 2.0 授权框架](https://tools.ietf.org/html/rfc6749)

---

**下一步**：应用以上修复方案，重新测试 Zoom OAuth 流程。
