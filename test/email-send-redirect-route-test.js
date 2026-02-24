/**
 * 邮件路由重定向单元测试
 * 验证 client/src/App.tsx 中：
 * 1) 存在 path="email/send" 的页面路由
 * 2) 存在 path="emails/send" 的重定向路由
 * 3) 重定向目标为 /email/send，且使用 replace
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

function nowISO() {
  return new Date().toISOString();
}

function parseJsxAttributeText(attr) {
  if (!attr || !attr.initializer) return '';
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text;
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression && ts.isStringLiteral(attr.initializer.expression)) {
    return attr.initializer.expression.text;
  }
  return '';
}

function isTruthyJsxAttribute(attr) {
  // <Navigate replace />
  if (!attr) return false;
  if (!attr.initializer) return true;
  // <Navigate replace={true} />
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    return attr.initializer.expression.kind === ts.SyntaxKind.TrueKeyword;
  }
  return false;
}

function collectJsxAttributes(node) {
  const map = new Map();
  const attrs = node.attributes ? node.attributes.properties : [];
  attrs.forEach((attr) => {
    if (ts.isJsxAttribute(attr)) {
      map.set(attr.name.text, attr);
    }
  });
  return map;
}

function run() {
  const root = path.resolve(__dirname, '..');
  const appPath = path.join(root, 'client', 'src', 'App.tsx');
  const reportPath = path.join(root, 'test', 'email-send-redirect-route-report.json');

  const source = fs.readFileSync(appPath, 'utf-8');
  const sourceFile = ts.createSourceFile('App.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

  let hasEmailSendRoute = false;
  let hasEmailsSendRedirectRoute = false;
  let redirectTargetCorrect = false;
  let redirectUsesReplace = false;

  function checkRouteElement(routeNode) {
    const attrMap = collectJsxAttributes(routeNode);
    const pathAttr = attrMap.get('path');
    const elementAttr = attrMap.get('element');
    const routePath = parseJsxAttributeText(pathAttr);

    if (routePath === 'email/send') {
      hasEmailSendRoute = true;
    }

    if (routePath !== 'emails/send') {
      return;
    }
    hasEmailsSendRedirectRoute = true;

    if (!elementAttr || !elementAttr.initializer || !ts.isJsxExpression(elementAttr.initializer)) {
      return;
    }

    const expr = elementAttr.initializer.expression;
    if (!expr || (!ts.isJsxSelfClosingElement(expr) && !ts.isJsxElement(expr))) {
      return;
    }

    const navigateNode = ts.isJsxSelfClosingElement(expr) ? expr : expr.openingElement;
    if (navigateNode.tagName.getText(sourceFile) !== 'Navigate') {
      return;
    }

    const navigateAttrs = collectJsxAttributes(navigateNode);
    const toAttr = navigateAttrs.get('to');
    const replaceAttr = navigateAttrs.get('replace');

    redirectTargetCorrect = parseJsxAttributeText(toAttr) === '/email/send';
    redirectUsesReplace = isTruthyJsxAttribute(replaceAttr);
  }

  function visit(node) {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(sourceFile) === 'Route') {
      checkRouteElement(node);
    }
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(sourceFile) === 'Route') {
      checkRouteElement(node.openingElement);
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  assert.equal(hasEmailSendRoute, true, '缺少 path="email/send" 页面路由');
  assert.equal(hasEmailsSendRedirectRoute, true, '缺少 path="emails/send" 重定向路由');
  assert.equal(redirectTargetCorrect, true, 'emails/send 未重定向到 /email/send');
  assert.equal(redirectUsesReplace, true, 'emails/send 重定向未使用 replace');

  const report = {
    generatedAt: nowISO(),
    success: true,
    checks: {
      hasEmailSendRoute,
      hasEmailsSendRedirectRoute,
      redirectTargetCorrect,
      redirectUsesReplace,
    },
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
  console.log('[Email Send Redirect Test] passed');
}

try {
  run();
} catch (error) {
  const root = path.resolve(__dirname, '..');
  const reportPath = path.join(root, 'test', 'email-send-redirect-route-report.json');
  const failedReport = {
    generatedAt: nowISO(),
    success: false,
    error: error.message || String(error),
  };
  fs.writeFileSync(reportPath, JSON.stringify(failedReport, null, 2), 'utf-8');
  console.error('[Email Send Redirect Test] failed:', error.message || error);
  process.exit(1);
}

