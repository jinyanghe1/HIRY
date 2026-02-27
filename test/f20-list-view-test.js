/**
 * F20 List View 组件逻辑测试
 * 验证 InterviewList.tsx 中的核心逻辑：
 *   1. 时间范围过滤（近7天 / 本月 / 自定义）
 *   2. 状态过滤
 *   3. 排序（asc / desc）
 *   4. 组合过滤 + 排序
 *   5. 筛选结果计数
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const REPORT_PATH = path.join(__dirname, 'f20-list-view-report.json');

// ==================== 模拟 dayjs 逻辑 ====================

function startOfDay(d) { const r = new Date(d); r.setHours(0,0,0,0); return r; }
function endOfDay(d) { const r = new Date(d); r.setHours(23,59,59,999); return r; }
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0); }
function endOfMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999); }

// ==================== 过滤 / 排序函数 (与组件逻辑一致) ====================

function filterByDatePreset(interviews, preset, customFrom, customTo) {
  const now = new Date();
  if (preset === '7days') {
    const to = addDays(now, 7);
    return interviews.filter(iv => {
      const d = new Date(iv.scheduled_at);
      return d > now && d < to;
    });
  }
  if (preset === 'month') {
    const from = startOfMonth(now);
    const to = endOfMonth(now);
    return interviews.filter(iv => {
      const d = new Date(iv.scheduled_at);
      return d >= from && d <= to;
    });
  }
  if (preset === 'custom' && customFrom && customTo) {
    const from = startOfDay(customFrom);
    const to = endOfDay(customTo);
    return interviews.filter(iv => {
      const d = new Date(iv.scheduled_at);
      return d >= from && d <= to;
    });
  }
  return interviews;
}

function filterByStatus(interviews, status) {
  if (!status) return interviews;
  return interviews.filter(iv => iv.status === status);
}

function sortInterviews(interviews, order) {
  return [...interviews].sort((a, b) => {
    const diff = new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
    return order === 'asc' ? diff : -diff;
  });
}

// ==================== 构造测试数据 ====================

function localISO(dateStr, hour, minute) {
  const d = new Date(dateStr);
  d.setHours(hour, minute || 0, 0, 0);
  return d.toISOString();
}

const now = new Date();
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

function makeIV(id, daysFromNow, hour, status) {
  const d = addDays(today, daysFromNow);
  d.setHours(hour, 0, 0, 0);
  return {
    id: String(id),
    candidate_name: `Candidate-${id}`,
    candidate_email: `c${id}@test.com`,
    scheduled_at: d.toISOString(),
    duration_minutes: 60,
    status: status || 'scheduled',
    position: 'Engineer',
  };
}

// 固定测试集：涵盖过去、今天、未来7天、本月、下月
const SAMPLE = [
  makeIV(1, -3, 10, 'completed'),       // 3天前
  makeIV(2, 1, 9, 'scheduled'),          // 明天（确保在 now 之后）
  makeIV(3, 2, 14, 'confirmed'),         // 2天后
  makeIV(4, 5, 11, 'scheduled'),         // 5天后
  makeIV(5, 10, 16, 'invite_sent'),      // 10天后
  makeIV(6, 20, 9, 'scheduled'),         // 20天后
  makeIV(7, 45, 10, 'cancelled'),        // 45天后
];

// ==================== 测试用例 ====================

const TEST_CASES = [
  {
    id: 'list.filter.7days',
    name: '近7天过滤：只返回 now ~ now+7d 内的面试',
    test: () => {
      const result = filterByDatePreset(SAMPLE, '7days', null, null);
      // 应包含 id 2(+1d), 3(+2d), 4(+5d)；不含 1(-3d), 5(+10d), 6(+20d), 7(+45d)
      const ids = result.map(r => r.id);
      assert(ids.includes('2'), '应包含+1天');
      assert(ids.includes('3'), '应包含+2天');
      assert(ids.includes('4'), '应包含+5天');
      assert(!ids.includes('1'), '不应包含-3天');
      assert(!ids.includes('5'), '不应包含+10天');
      return { passed: true, details: `近7天: ${result.length} 条, ids=[${ids}]` };
    },
  },
  {
    id: 'list.filter.month',
    name: '本月过滤：只返回本月内面试',
    test: () => {
      const result = filterByDatePreset(SAMPLE, 'month', null, null);
      const monthEnd = endOfMonth(now);
      result.forEach(iv => {
        const d = new Date(iv.scheduled_at);
        assert(d >= startOfMonth(now), `${iv.id} 应 >= 月初`);
        assert(d <= monthEnd, `${iv.id} 应 <= 月末`);
      });
      return { passed: true, details: `本月: ${result.length} 条` };
    },
  },
  {
    id: 'list.filter.custom',
    name: '自定义日期范围过滤',
    test: () => {
      const from = addDays(today, 1);
      const to = addDays(today, 6);
      const result = filterByDatePreset(SAMPLE, 'custom', from, to);
      result.forEach(iv => {
        const d = new Date(iv.scheduled_at);
        assert(d >= startOfDay(from), `${iv.id} 应 >= from`);
        assert(d <= endOfDay(to), `${iv.id} 应 <= to`);
      });
      // 应包含 2(+1d), 3(+2d), 4(+5d)
      const ids = result.map(r => r.id);
      assert(ids.includes('2'), '应包含+1天');
      assert(ids.includes('3'), '应包含+2天');
      assert(ids.includes('4'), '应包含+5天');
      assert(!ids.includes('1'), '不应包含-3天');
      return { passed: true, details: `自定义范围: ${result.length} 条, ids=[${ids}]` };
    },
  },
  {
    id: 'list.filter.noPreset',
    name: '无日期预设时返回全部数据',
    test: () => {
      const result = filterByDatePreset(SAMPLE, null, null, null);
      assert.strictEqual(result.length, SAMPLE.length);
      return { passed: true, details: `无预设: 全部 ${result.length} 条` };
    },
  },
  {
    id: 'list.filter.status.scheduled',
    name: '状态过滤: scheduled',
    test: () => {
      const result = filterByStatus(SAMPLE, 'scheduled');
      assert(result.length > 0, '应有结果');
      result.forEach(iv => assert.strictEqual(iv.status, 'scheduled'));
      return { passed: true, details: `scheduled: ${result.length} 条` };
    },
  },
  {
    id: 'list.filter.status.completed',
    name: '状态过滤: completed',
    test: () => {
      const result = filterByStatus(SAMPLE, 'completed');
      result.forEach(iv => assert.strictEqual(iv.status, 'completed'));
      return { passed: true, details: `completed: ${result.length} 条` };
    },
  },
  {
    id: 'list.filter.status.null',
    name: '状态为 null 时返回全部',
    test: () => {
      const result = filterByStatus(SAMPLE, null);
      assert.strictEqual(result.length, SAMPLE.length);
      return { passed: true, details: `无状态筛选: ${result.length} 条` };
    },
  },
  {
    id: 'list.sort.asc',
    name: '时间升序排序',
    test: () => {
      const result = sortInterviews(SAMPLE, 'asc');
      for (let i = 1; i < result.length; i++) {
        const prev = new Date(result[i - 1].scheduled_at).getTime();
        const curr = new Date(result[i].scheduled_at).getTime();
        assert(prev <= curr, `[${i}] ${result[i - 1].id} 应 <= ${result[i].id}`);
      }
      return { passed: true, details: `升序: 第一条 id=${result[0].id}, 最后 id=${result[result.length - 1].id}` };
    },
  },
  {
    id: 'list.sort.desc',
    name: '时间降序排序',
    test: () => {
      const result = sortInterviews(SAMPLE, 'desc');
      for (let i = 1; i < result.length; i++) {
        const prev = new Date(result[i - 1].scheduled_at).getTime();
        const curr = new Date(result[i].scheduled_at).getTime();
        assert(prev >= curr, `[${i}] ${result[i - 1].id} 应 >= ${result[i].id}`);
      }
      return { passed: true, details: `降序: 第一条 id=${result[0].id}, 最后 id=${result[result.length - 1].id}` };
    },
  },
  {
    id: 'list.combined.statusAndDate',
    name: '组合: 状态 + 近7天',
    test: () => {
      let result = filterByDatePreset(SAMPLE, '7days', null, null);
      result = filterByStatus(result, 'scheduled');
      result.forEach(iv => {
        assert.strictEqual(iv.status, 'scheduled');
        const d = new Date(iv.scheduled_at);
        assert(d > now, '应在当前之后');
        assert(d < addDays(now, 7), '应在7天内');
      });
      return { passed: true, details: `组合筛选: ${result.length} 条` };
    },
  },
  {
    id: 'list.combined.filterThenSort',
    name: '组合: 过滤后排序结果仍有序',
    test: () => {
      let result = filterByDatePreset(SAMPLE, '7days', null, null);
      result = sortInterviews(result, 'desc');
      for (let i = 1; i < result.length; i++) {
        const prev = new Date(result[i - 1].scheduled_at).getTime();
        const curr = new Date(result[i].scheduled_at).getTime();
        assert(prev >= curr, '降序应保持');
      }
      return { passed: true, details: `过滤+降序: ${result.length} 条, 顺序正确` };
    },
  },
  {
    id: 'list.empty.result',
    name: '不匹配的筛选返回空数组',
    test: () => {
      const result = filterByStatus(SAMPLE, 'nonexistent_status');
      assert.strictEqual(result.length, 0);
      return { passed: true, details: '不存在的状态 => 0 条' };
    },
  },
];

// ==================== 执行 ====================

async function runTests() {
  console.log('\n========== F20 List View 组件逻辑测试 ==========\n');

  const results = { total: TEST_CASES.length, passed: 0, failed: 0, details: [], timestamp: new Date().toISOString() };

  for (const tc of TEST_CASES) {
    try {
      const r = tc.test();
      results.passed++;
      console.log(`  ✓ [${tc.id}] ${tc.name}`);
      console.log(`    └─ ${r.details}`);
      results.details.push({ id: tc.id, name: tc.name, passed: true, details: r.details });
    } catch (err) {
      results.failed++;
      console.log(`  ✗ [${tc.id}] ${tc.name}`);
      console.log(`    └─ ${err.message}`);
      results.details.push({ id: tc.id, name: tc.name, passed: false, details: err.message });
    }
  }

  console.log(`\n========== 结果: ${results.passed}/${results.total} 通过, ${results.failed} 失败 ==========\n`);
  fs.writeFileSync(REPORT_PATH, JSON.stringify(results, null, 2));
  console.log(`报告已保存: ${REPORT_PATH}`);

  if (results.failed > 0) process.exit(1);
}

runTests();
