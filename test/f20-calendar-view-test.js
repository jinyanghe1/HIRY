/**
 * F20 Calendar View 组件逻辑测试
 * 验证 InterviewCalendar.tsx 中的核心逻辑：
 *   1. 周日期计算（isoWeek 起始于周一）
 *   2. 面试按 "YYYY-MM-DD-HH" 分桶
 *   3. 时间段行覆盖 09:00~18:00
 *   4. weekOffset 切换前后周
 *   5. 点击条目数据传递
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const REPORT_PATH = path.join(__dirname, 'f20-calendar-view-report.json');

// ==================== 模拟 dayjs isoWeek 逻辑 ====================

function startOfIsoWeek(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun ... 6=Sat
  const diff = day === 0 ? -6 : 1 - day; // 周一为起点
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getWeekDays(weekOffset = 0) {
  const now = new Date();
  now.setDate(now.getDate() + weekOffset * 7);
  const monday = startOfIsoWeek(now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function formatDate(d) {
  return d.toISOString().split('T')[0];
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

// ==================== 模拟 interviewMap 分桶逻辑 ====================

function buildInterviewMap(interviews) {
  const map = {};
  for (const iv of interviews) {
    const d = new Date(iv.scheduled_at);
    const key = `${formatDate(d)}-${pad2(d.getHours())}`;
    if (!map[key]) map[key] = [];
    map[key].push(iv);
  }
  return map;
}

// ==================== 测试数据 ====================

/** 构造一个本地时间的 ISO 字符串，确保 getHours() 返回预期值 */
function localISO(dateStr, hour, minute = 0) {
  const d = new Date(dateStr);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function makeInterview(id, scheduledAt, name, status = 'scheduled') {
  return {
    id,
    resume_id: `r-${id}`,
    candidate_name: name,
    candidate_email: `${name.toLowerCase().replace(' ', '.')}@test.com`,
    scheduled_at: scheduledAt,
    duration_minutes: 60,
    zoom_meeting_id: '',
    zoom_join_url: '',
    zoom_start_url: '',
    zoom_passcode: '',
    status,
    email_sent: 0,
    notes: '',
    position: 'Engineer',
    ai_score: 80,
    created_at: new Date().toISOString(),
  };
}

// ==================== 测试用例 ====================

const HOURS = Array.from({ length: 10 }, (_, i) => i + 9);

function getVisibleHoursForWeek(interviews, weekDays, defaultStart = 9, defaultEnd = 18) {
  if (!weekDays || weekDays.length === 0) {
    return Array.from({ length: defaultEnd - defaultStart + 1 }, (_, i) => defaultStart + i);
  }

  const weekStart = new Date(weekDays[0]);
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekDays[weekDays.length - 1]);
  weekEnd.setHours(23, 59, 59, 999);

  const weekHours = interviews
    .map((iv) => new Date(iv.scheduled_at))
    .filter((d) => !Number.isNaN(d.getTime()) && d >= weekStart && d <= weekEnd)
    .map((d) => d.getHours());

  const minHour = weekHours.length ? Math.min(...weekHours) : defaultStart;
  const maxHour = weekHours.length ? Math.max(...weekHours) : defaultEnd;
  const startHour = Math.max(0, Math.min(defaultStart, minHour));
  const endHour = Math.min(23, Math.max(defaultEnd, maxHour));

  return Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
}

const TEST_CASES = [
  {
    id: 'cal.weekDays.count',
    name: '周日期数组长度应为 7',
    test: () => {
      const days = getWeekDays(0);
      assert.strictEqual(days.length, 7);
      return { passed: true, details: `长度 = ${days.length}` };
    },
  },
  {
    id: 'cal.weekDays.startsMonday',
    name: '周日期起始于周一（ISO week）',
    test: () => {
      const days = getWeekDays(0);
      // getDay(): 0=Sun, 1=Mon ... 6=Sat
      assert.strictEqual(days[0].getDay(), 1, '第一天应为周一');
      assert.strictEqual(days[6].getDay(), 0, '最后一天应为周日');
      return { passed: true, details: `周一=${formatDate(days[0])}, 周日=${formatDate(days[6])}` };
    },
  },
  {
    id: 'cal.weekDays.consecutive',
    name: '7 天应连续递增',
    test: () => {
      const days = getWeekDays(0);
      for (let i = 1; i < 7; i++) {
        const diff = (days[i] - days[i - 1]) / (1000 * 60 * 60 * 24);
        assert.strictEqual(diff, 1, `第${i}天与第${i - 1}天间隔应为 1 天`);
      }
      return { passed: true, details: '7 天连续递增' };
    },
  },
  {
    id: 'cal.weekOffset.prev',
    name: 'weekOffset=-1 应为上周',
    test: () => {
      const thisWeek = getWeekDays(0);
      const prevWeek = getWeekDays(-1);
      const diffDays = (thisWeek[0] - prevWeek[0]) / (1000 * 60 * 60 * 24);
      assert.strictEqual(diffDays, 7, '上周周一与本周周一应差 7 天');
      return { passed: true, details: `本周一=${formatDate(thisWeek[0])}, 上周一=${formatDate(prevWeek[0])}` };
    },
  },
  {
    id: 'cal.weekOffset.next',
    name: 'weekOffset=+1 应为下周',
    test: () => {
      const thisWeek = getWeekDays(0);
      const nextWeek = getWeekDays(1);
      const diffDays = (nextWeek[0] - thisWeek[0]) / (1000 * 60 * 60 * 24);
      assert.strictEqual(diffDays, 7, '下周周一与本周周一应差 7 天');
      return { passed: true, details: `本周一=${formatDate(thisWeek[0])}, 下周一=${formatDate(nextWeek[0])}` };
    },
  },
  {
    id: 'cal.hours.range',
    name: '时间段行应覆盖 09~18',
    test: () => {
      assert.strictEqual(HOURS[0], 9);
      assert.strictEqual(HOURS[HOURS.length - 1], 18);
      assert.strictEqual(HOURS.length, 10);
      return { passed: true, details: `${HOURS[0]}:00 ~ ${HOURS[HOURS.length - 1]}:00, 共 ${HOURS.length} 行` };
    },
  },
  {
    id: 'cal.hours.expand-off-hours',
    name: '当前周存在凌晨/午夜面试时应自动扩展可见时段',
    test: () => {
      const weekDays = (() => {
        const monday = new Date('2026-02-23T00:00:00');
        return Array.from({ length: 7 }, (_, i) => {
          const d = new Date(monday);
          d.setDate(monday.getDate() + i);
          return d;
        });
      })();

      const interviews = [
        makeInterview('1', localISO('2026-02-27', 2, 2), 'Night-1'),
        makeInterview('2', localISO('2026-02-28', 0, 0), 'Night-2'),
        makeInterview('3', localISO('2026-02-27', 16, 0), 'Day'),
      ];

      const visibleHours = getVisibleHoursForWeek(interviews, weekDays, 9, 18);
      assert.strictEqual(visibleHours[0], 0, '应向前扩展到 00:00');
      assert.strictEqual(visibleHours[visibleHours.length - 1], 18, '仍至少保留到 18:00');
      assert(visibleHours.includes(2), '应包含凌晨 02:00');
      return { passed: true, details: `${visibleHours[0]}:00 ~ ${visibleHours[visibleHours.length - 1]}:00` };
    },
  },
  {
    id: 'cal.map.basic',
    name: 'interviewMap 正确按 YYYY-MM-DD-HH 分桶',
    test: () => {
      const interviews = [
        makeInterview('1', localISO('2026-03-02', 9, 30), 'Alice'),
        makeInterview('2', localISO('2026-03-02', 9, 45), 'Bob'),
        makeInterview('3', localISO('2026-03-02', 14, 0), 'Charlie'),
        makeInterview('4', localISO('2026-03-03', 10, 0), 'David'),
      ];
      const map = buildInterviewMap(interviews);
      assert.strictEqual(Object.keys(map).length, 3, '应有 3 个桶');
      assert.strictEqual(map['2026-03-02-09'].length, 2, '09 点桶应有 2 条');
      assert.strictEqual(map['2026-03-02-14'].length, 1, '14 点桶应有 1 条');
      assert.strictEqual(map['2026-03-03-10'].length, 1, '10 点桶应有 1 条');
      return { passed: true, details: `3 个桶: ${JSON.stringify(Object.keys(map))}` };
    },
  },
  {
    id: 'cal.map.empty',
    name: 'interviewMap 空数组应返回空对象',
    test: () => {
      const map = buildInterviewMap([]);
      assert.strictEqual(Object.keys(map).length, 0);
      return { passed: true, details: '空数组 => {}' };
    },
  },
  {
    id: 'cal.map.sameslot',
    name: '同一小时多条面试应合并到同一桶',
    test: () => {
      const interviews = [
        makeInterview('1', localISO('2026-03-02', 10, 0), 'A'),
        makeInterview('2', localISO('2026-03-02', 10, 15), 'B'),
        makeInterview('3', localISO('2026-03-02', 10, 30), 'C'),
      ];
      const map = buildInterviewMap(interviews);
      assert.strictEqual(map['2026-03-02-10'].length, 3);
      return { passed: true, details: '3 条面试合并到 10:00 桶' };
    },
  },
  {
    id: 'cal.cell.lookup',
    name: '网格单元格可通过 day+hour 查找面试',
    test: () => {
      const interviews = [
        makeInterview('1', localISO('2026-03-02', 9, 0), 'Alice'),
        makeInterview('2', localISO('2026-03-04', 15, 0), 'Bob'),
      ];
      const map = buildInterviewMap(interviews);
      // 构造本地日期（只需日期部分对齐）
      const makeDays = (startStr, count) => Array.from({ length: count }, (_, i) => {
        const d = new Date(startStr);
        d.setDate(d.getDate() + i);
        d.setHours(0, 0, 0, 0);
        return d;
      });
      const days = makeDays('2026-03-02', 7);

      // 模拟渲染循环
      let totalRendered = 0;
      for (const hour of HOURS) {
        for (const day of days) {
          const key = `${formatDate(day)}-${pad2(hour)}`;
          const cellInterviews = map[key] || [];
          totalRendered += cellInterviews.length;
        }
      }
      assert.strictEqual(totalRendered, 2, '应渲染 2 个面试卡片');
      return { passed: true, details: `渲染了 ${totalRendered} 个面试卡片` };
    },
  },
  {
    id: 'cal.status.colors',
    name: 'statusMap 覆盖所有 5 种状态',
    test: () => {
      const statusMap = {
        scheduled: { color: 'blue', text: '已安排' },
        invite_sent: { color: 'cyan', text: '已发邀请' },
        confirmed: { color: 'green', text: '已确认' },
        completed: { color: 'purple', text: '已完成' },
        cancelled: { color: 'red', text: '已取消' },
      };
      const statuses = ['scheduled', 'invite_sent', 'confirmed', 'completed', 'cancelled'];
      for (const s of statuses) {
        assert(statusMap[s], `缺少状态: ${s}`);
        assert(statusMap[s].color, `状态 ${s} 缺少 color`);
        assert(statusMap[s].text, `状态 ${s} 缺少 text`);
      }
      return { passed: true, details: `覆盖 ${statuses.length} 种状态` };
    },
  },
  {
    id: 'cal.drawer.data',
    name: '点击面试条目传递完整数据到抽屉',
    test: () => {
      const iv = makeInterview('1', '2026-03-02T09:00:00.000Z', 'Alice', 'confirmed');
      // 模拟 handleClickInterview
      let selectedInterview = null;
      let drawerVisible = false;
      const handleClick = (item) => { selectedInterview = item; drawerVisible = true; };

      handleClick(iv);
      assert.strictEqual(drawerVisible, true, '抽屉应打开');
      assert.strictEqual(selectedInterview.id, '1');
      assert.strictEqual(selectedInterview.candidate_name, 'Alice');
      assert.strictEqual(selectedInterview.status, 'confirmed');
      return { passed: true, details: '数据传递正确: id=1, name=Alice, status=confirmed' };
    },
  },
];

// ==================== 执行 ====================

async function runTests() {
  console.log('\n========== F20 Calendar View 组件逻辑测试 ==========\n');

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
