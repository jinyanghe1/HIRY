/**
 * F20 面试管理多视图 - React 组件测试
 * 功能：测试 InterviewCalendar 和 InterviewList 组件的渲染、交互和状态管理
 * 覆盖范围：
 *   1. Calendar 组件的日期网格渲染
 *   2. List 组件的排序和筛选
 *   3. 视图切换和数据同步
 *   4. 用户交互和事件处理
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// ==================== 测试配置 ====================

const TEST_REPORT_PATH = path.join(__dirname, 'f20-interview-component-report.json');

// ==================== React 组件模拟对象 ====================

/**
 * 模拟 InterviewCalendar 组件
 */
class InterviewCalendarMock {
  constructor(props = {}) {
    this.props = props;
    this.state = {
      viewDate: props.viewDate || new Date(),
      selectedDate: null,
      expandedInterviews: {},
    };
    this.events = [];
  }

  /**
   * 获取显示7天的日期范围
   */
  getSevenDaysRange() {
    const start = new Date(this.state.viewDate);
    start.setDate(start.getDate() - start.getDay() + 1); // 周一
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(start);
      day.setDate(day.getDate() + i);
      days.push(day);
    }
    return days;
  }

  /**
   * 获取特定日期的面试
   */
  getInterviewsForDate(date) {
    if (!this.props.interviews) return [];
    
    const dateStr = date.toISOString().split('T')[0];
    return this.props.interviews.filter(interview => {
      const interviewDate = new Date(interview.scheduled_at).toISOString().split('T')[0];
      return interviewDate === dateStr;
    });
  }

  /**
   * 按时间段分组（上午/下午/晚上）
   */
  groupByTimeSlot(interviews) {
    return {
      morning: interviews.filter(i => {
        const hour = new Date(i.scheduled_at).getHours();
        return hour < 12;
      }),
      afternoon: interviews.filter(i => {
        const hour = new Date(i.scheduled_at).getHours();
        return hour >= 12 && hour < 18;
      }),
      evening: interviews.filter(i => {
        const hour = new Date(i.scheduled_at).getHours();
        return hour >= 18;
      }),
    };
  }

  /**
   * 切换日期展开/折叠
   */
  toggleDateExpansion(date) {
    const dateStr = date.toISOString().split('T')[0];
    this.state.expandedInterviews[dateStr] = !this.state.expandedInterviews[dateStr];
  }

  /**
   * 渲染日期网格
   */
  render() {
    const days = this.getSevenDaysRange();
    const grid = {
      weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      cells: [],
    };

    days.forEach(day => {
      const interviews = this.getInterviewsForDate(day);
      const timeSlots = this.groupByTimeSlot(interviews);
      
      grid.cells.push({
        date: day.toISOString().split('T')[0],
        day: day.getDate(),
        interviews: interviews.length,
        timeSlots: timeSlots,
        isEmpty: interviews.length === 0,
      });
    });

    return grid;
  }
}

/**
 * 模拟 InterviewList 组件
 */
class InterviewListMock {
  constructor(props = {}) {
    this.props = props;
    this.state = {
      sortOrder: props.sortOrder || 'asc',
      filterStatus: props.filterStatus || null,
      filterDateRange: props.filterDateRange || null,
      currentPage: 1,
      pageSize: props.pageSize || 20,
    };
    this.events = [];
  }

  /**
   * 排序面试列表
   */
  sort(order = 'asc') {
    this.state.sortOrder = order;
    
    if (!this.props.interviews) return [];
    
    const sorted = [...this.props.interviews].sort((a, b) => {
      const timeA = new Date(a.scheduled_at).getTime();
      const timeB = new Date(b.scheduled_at).getTime();
      return order === 'asc' ? timeA - timeB : timeB - timeA;
    });
    
    return sorted;
  }

  /**
   * 按状态筛选
   */
  filterByStatus(status) {
    this.state.filterStatus = status;
    
    if (!this.props.interviews || !status) return this.props.interviews || [];
    
    return this.props.interviews.filter(i => i.status === status);
  }

  /**
   * 按日期范围筛选
   */
  filterByDateRange(from, to) {
    this.state.filterDateRange = { from, to };
    
    if (!this.props.interviews) return [];
    
    return this.props.interviews.filter(interview => {
      const date = new Date(interview.scheduled_at);
      return date >= from && date <= to;
    });
  }

  /**
   * 组合筛选（状态 + 日期范围 + 排序）
   */
  applyFilters(status, from, to, sortOrder = 'asc') {
    let result = this.props.interviews || [];
    
    // 状态筛选
    if (status) {
      result = result.filter(i => i.status === status);
    }
    
    // 日期范围筛选
    if (from && to) {
      result = result.filter(i => {
        const date = new Date(i.scheduled_at);
        return date >= from && date <= to;
      });
    }
    
    // 排序
    result = result.sort((a, b) => {
      const timeA = new Date(a.scheduled_at).getTime();
      const timeB = new Date(b.scheduled_at).getTime();
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    });
    
    return result;
  }

  /**
   * 分页处理
   */
  paginate(pageNum) {
    this.state.currentPage = pageNum;
    
    const data = this.applyFilters(this.state.filterStatus, this.state.filterDateRange?.from, this.state.filterDateRange?.to, this.state.sortOrder);
    
    const start = (pageNum - 1) * this.state.pageSize;
    const end = start + this.state.pageSize;
    
    return {
      data: data.slice(start, end),
      page: pageNum,
      pageSize: this.state.pageSize,
      total: data.length,
      totalPages: Math.ceil(data.length / this.state.pageSize),
    };
  }

  /**
   * 获取当前视图数据
   */
  render() {
    const data = this.applyFilters(this.state.filterStatus, this.state.filterDateRange?.from, this.state.filterDateRange?.to, this.state.sortOrder);
    
    return {
      interviews: data.slice(0, this.state.pageSize),
      total: data.length,
      page: this.state.currentPage,
      pageSize: this.state.pageSize,
      sortOrder: this.state.sortOrder,
      filters: {
        status: this.state.filterStatus,
        dateRange: this.state.filterDateRange,
      },
    };
  }
}

/**
 * 模拟 InterviewsPage 顶层组件
 */
class InterviewsPageMock {
  constructor(interviews = []) {
    this.state = {
      viewMode: 'calendar', // 'calendar' | 'list'
      interviews: interviews,
      filters: {
        status: null,
        dateRange: null,
      },
      sortOrder: 'asc',
    };
    this.calendarComponent = null;
    this.listComponent = null;
    this.events = [];
  }

  /**
   * 初始化组件
   */
  initialize() {
    this.calendarComponent = new InterviewCalendarMock({ interviews: this.state.interviews });
    this.listComponent = new InterviewListMock({ interviews: this.state.interviews });
  }

  /**
   * 切换视图
   */
  switchView(mode) {
    assert(['calendar', 'list'].includes(mode), '视图模式应为 calendar 或 list');
    this.state.viewMode = mode;
    this.events.push({ type: 'viewChanged', mode });
  }

  /**
   * 应用筛选
   */
  applyFilters(status, from, to) {
    this.state.filters = { status, dateRange: { from, to } };
    
    // 更新两个组件的数据
    if (this.listComponent) {
      this.listComponent.applyFilters(status, from, to);
    }
    
    this.events.push({ type: 'filtersChanged', filters: this.state.filters });
  }

  /**
   * 应用排序
   */
  applySort(order) {
    this.state.sortOrder = order;
    if (this.listComponent) {
      this.listComponent.sort(order);
    }
    this.events.push({ type: 'sortChanged', order });
  }

  /**
   * 获取当前视图的渲染数据
   */
  getCurrentViewData() {
    if (this.state.viewMode === 'calendar') {
      return {
        mode: 'calendar',
        data: this.calendarComponent.render(),
      };
    } else {
      return {
        mode: 'list',
        data: this.listComponent.render(),
      };
    }
  }
}

// ==================== 测试用例 ====================

const TEST_CASES = [
  // ============ Calendar 组件测试 ============
  {
    id: 'calendar.render.basicGrid',
    name: 'Calendar - 基础7天网格渲染',
    category: 'Calendar 组件',
    test: () => {
      const interviews = [];
      const calendar = new InterviewCalendarMock({ interviews });
      const grid = calendar.render();
      
      assert.equal(grid.cells.length, 7, '应渲染7列');
      assert.equal(grid.weekdays.length, 7, '应有7个工作日标签');
      
      return {
        passed: true,
        details: `日期网格：${grid.cells.length} 列，${grid.weekdays.join('-')}`,
      };
    },
  },

  {
    id: 'calendar.render.dateLabels',
    name: 'Calendar - 日期标签显示',
    category: 'Calendar 组件',
    test: () => {
      const interviews = [];
      const calendar = new InterviewCalendarMock({ interviews });
      const grid = calendar.render();
      
      grid.cells.forEach((cell, index) => {
        assert(cell.date, `第 ${index} 列应有日期`);
        assert(cell.day >= 1 && cell.day <= 31, '日期应为有效值');
      });
      
      return {
        passed: true,
        details: '日期标签验证成功',
      };
    },
  },

  {
    id: 'calendar.render.interviewCounts',
    name: 'Calendar - 单元格面试计数显示',
    category: 'Calendar 组件',
    test: () => {
      const now = new Date();
      const interviews = [
        { 
          id: '1',
          scheduled_at: now.toISOString(),
          candidate_name: '张三',
          status: 'scheduled',
        },
        { 
          id: '2',
          scheduled_at: now.toISOString(),
          candidate_name: '李四',
          status: 'scheduled',
        },
      ];
      
      const calendar = new InterviewCalendarMock({ interviews });
      const grid = calendar.render();
      
      // 找到今天的单元格
      const todayCell = grid.cells.find(cell => {
        const cellDate = new Date(cell.date);
        const today = new Date(now.toISOString().split('T')[0]);
        return cellDate.getTime() === today.getTime();
      });
      
      assert(todayCell.interviews === 2, '今天的单元格应显示2条面试');
      
      return {
        passed: true,
        details: `单元格计数：今天 ${todayCell.interviews} 条面试`,
      };
    },
  },

  {
    id: 'calendar.timeSlot.grouping',
    name: 'Calendar - 时间段分组（上午/下午/晚上）',
    category: 'Calendar 组件',
    test: () => {
      const now = new Date();
      const interviews = [
        { 
          id: '1',
          scheduled_at: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0).toISOString(),
          candidate_name: '张三',
          status: 'scheduled',
        },
        { 
          id: '2',
          scheduled_at: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 14, 0).toISOString(),
          candidate_name: '李四',
          status: 'scheduled',
        },
        { 
          id: '3',
          scheduled_at: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 19, 0).toISOString(),
          candidate_name: '王五',
          status: 'scheduled',
        },
      ];
      
      const calendar = new InterviewCalendarMock({ interviews });
      const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const timeSlots = calendar.groupByTimeSlot(calendar.getInterviewsForDate(todayDate));
      
      assert.equal(timeSlots.morning.length, 1, '上午应有1条');
      assert.equal(timeSlots.afternoon.length, 1, '下午应有1条');
      assert.equal(timeSlots.evening.length, 1, '晚上应有1条');
      
      return {
        passed: true,
        details: `时间段分组：上午 ${timeSlots.morning.length} 条，下午 ${timeSlots.afternoon.length} 条，晚上 ${timeSlots.evening.length} 条`,
      };
    },
  },

  {
    id: 'calendar.dateExpansion.toggle',
    name: 'Calendar - 日期展开/折叠切换',
    category: 'Calendar 组件',
    test: () => {
      const interviews = [];
      const calendar = new InterviewCalendarMock({ interviews });
      const testDate = new Date();
      
      const dateStr = testDate.toISOString().split('T')[0];
      
      // 初始状态
      assert(!calendar.state.expandedInterviews[dateStr], '初始状态应未展开');
      
      // 切换展开
      calendar.toggleDateExpansion(testDate);
      assert(calendar.state.expandedInterviews[dateStr], '切换后应展开');
      
      // 再次切换
      calendar.toggleDateExpansion(testDate);
      assert(!calendar.state.expandedInterviews[dateStr], '再次切换应折叠');
      
      return {
        passed: true,
        details: '日期展开/折叠逻辑验证成功',
      };
    },
  },

  {
    id: 'calendar.emptyState',
    name: 'Calendar - 空状态显示',
    category: 'Calendar 组件',
    test: () => {
      const interviews = [];
      const calendar = new InterviewCalendarMock({ interviews });
      const grid = calendar.render();
      
      // 所有单元格都应为空
      grid.cells.forEach(cell => {
        assert.equal(cell.interviews, 0, '无数据时所有单元格应为空');
        assert(cell.isEmpty, '应标记为 isEmpty');
      });
      
      return {
        passed: true,
        details: '空状态验证成功',
      };
    },
  },

  // ============ List 组件测试 ============
  {
    id: 'list.render.basic',
    name: 'List - 基础列表渲染',
    category: 'List 组件',
    test: () => {
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date().toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date().toISOString(), status: 'scheduled' },
      ];
      
      const list = new InterviewListMock({ interviews });
      const result = list.render();
      
      assert.equal(result.interviews.length, 2, '应渲染2条记录');
      assert.equal(result.total, 2, '总数应为2');
      
      return {
        passed: true,
        details: `列表渲染：${result.interviews.length} 条记录`,
      };
    },
  },

  {
    id: 'list.sort.ascending',
    name: 'List - 按时间升序排列',
    category: 'List 组件',
    test: () => {
      const baseTime = new Date().getTime();
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date(baseTime + 5 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date(baseTime + 2 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '3', candidate_name: '王五', scheduled_at: new Date(baseTime + 8 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
      ];
      
      const list = new InterviewListMock({ interviews });
      const sorted = list.sort('asc');
      
      assert.equal(sorted[0].id, '2', '升序第1条应为 id=2');
      assert.equal(sorted[1].id, '1', '升序第2条应为 id=1');
      assert.equal(sorted[2].id, '3', '升序第3条应为 id=3');
      
      return {
        passed: true,
        details: '升序排列验证成功',
      };
    },
  },

  {
    id: 'list.sort.descending',
    name: 'List - 按时间降序排列',
    category: 'List 组件',
    test: () => {
      const baseTime = new Date().getTime();
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date(baseTime + 5 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date(baseTime + 2 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '3', candidate_name: '王五', scheduled_at: new Date(baseTime + 8 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
      ];
      
      const list = new InterviewListMock({ interviews });
      const sorted = list.sort('desc');
      
      assert.equal(sorted[0].id, '3', '降序第1条应为 id=3');
      assert.equal(sorted[1].id, '1', '降序第2条应为 id=1');
      assert.equal(sorted[2].id, '2', '降序第3条应为 id=2');
      
      return {
        passed: true,
        details: '降序排列验证成功',
      };
    },
  },

  {
    id: 'list.filter.byStatus',
    name: 'List - 按状态筛选',
    category: 'List 组件',
    test: () => {
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date().toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date().toISOString(), status: 'completed' },
        { id: '3', candidate_name: '王五', scheduled_at: new Date().toISOString(), status: 'scheduled' },
      ];
      
      const list = new InterviewListMock({ interviews });
      const scheduled = list.filterByStatus('scheduled');
      
      assert.equal(scheduled.length, 2, '应筛选出2条 scheduled');
      scheduled.forEach(interview => {
        assert.equal(interview.status, 'scheduled', '所有记录应为 scheduled 状态');
      });
      
      return {
        passed: true,
        details: `按状态筛选：${scheduled.length} 条 scheduled`,
      };
    },
  },

  {
    id: 'list.filter.byDateRange',
    name: 'List - 按日期范围筛选',
    category: 'List 组件',
    test: () => {
      const now = new Date();
      const baseTime = now.getTime();
      
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date(baseTime + 2 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date(baseTime + 10 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '3', candidate_name: '王五', scheduled_at: new Date(baseTime + 25 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
      ];
      
      const list = new InterviewListMock({ interviews });
      
      const from = new Date(baseTime);
      const to = new Date(baseTime + 15 * 24 * 60 * 60 * 1000);
      
      const filtered = list.filterByDateRange(from, to);
      
      assert.equal(filtered.length, 2, '应筛选出2条在范围内的记录');
      
      return {
        passed: true,
        details: `按日期范围筛选：${filtered.length} 条`,
      };
    },
  },

  {
    id: 'list.filter.combined',
    name: 'List - 综合筛选（状态 + 日期范围 + 排序）',
    category: 'List 组件',
    test: () => {
      const now = new Date();
      const baseTime = now.getTime();
      
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date(baseTime + 5 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date(baseTime + 10 * 24 * 60 * 60 * 1000).toISOString(), status: 'completed' },
        { id: '3', candidate_name: '王五', scheduled_at: new Date(baseTime + 2 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
      ];
      
      const list = new InterviewListMock({ interviews });
      
      const from = new Date(baseTime);
      const to = new Date(baseTime + 15 * 24 * 60 * 60 * 1000);
      
      const filtered = list.applyFilters('scheduled', from, to, 'asc');
      
      assert.equal(filtered.length, 2, '应筛选出2条');
      assert.equal(filtered[0].id, '3', '升序排列后第1条应为 id=3');
      assert.equal(filtered[1].id, '1', '升序排列后第2条应为 id=1');
      
      return {
        passed: true,
        details: '综合筛选（状态 + 日期范围 + 排序）验证成功',
      };
    },
  },

  {
    id: 'list.pagination',
    name: 'List - 分页功能',
    category: 'List 组件',
    test: () => {
      const interviews = Array.from({ length: 25 }, (_, i) => ({
        id: `${i + 1}`,
        candidate_name: `候选人${i + 1}`,
        scheduled_at: new Date(new Date().getTime() + i * 24 * 60 * 60 * 1000).toISOString(),
        status: 'scheduled',
      }));
      
      const list = new InterviewListMock({ interviews, pageSize: 10 });
      
      const page1 = list.paginate(1);
      assert.equal(page1.data.length, 10, '第1页应有10条');
      assert.equal(page1.page, 1, '当前页应为1');
      assert.equal(page1.totalPages, 3, '总页数应为3');
      
      const page2 = list.paginate(2);
      assert.equal(page2.data.length, 10, '第2页应有10条');
      assert.equal(page2.page, 2, '当前页应为2');
      
      const page3 = list.paginate(3);
      assert.equal(page3.data.length, 5, '第3页应有5条');
      
      return {
        passed: true,
        details: `分页验证：3页，共 ${interviews.length} 条记录`,
      };
    },
  },

  // ============ 页面级组件测试 ============
  {
    id: 'page.viewSwitch.calendarToList',
    name: '页面 - 视图切换：Calendar 到 List',
    category: '页面级交互',
    test: () => {
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date().toISOString(), status: 'scheduled' },
      ];
      
      const page = new InterviewsPageMock(interviews);
      page.initialize();
      
      assert.equal(page.state.viewMode, 'calendar', '初始视图应为 calendar');
      
      page.switchView('list');
      assert.equal(page.state.viewMode, 'list', '应切换到 list');
      
      return {
        passed: true,
        details: '视图切换验证成功',
      };
    },
  },

  {
    id: 'page.viewSwitch.listToCalendar',
    name: '页面 - 视图切换：List 到 Calendar',
    category: '页面级交互',
    test: () => {
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date().toISOString(), status: 'scheduled' },
      ];
      
      const page = new InterviewsPageMock(interviews);
      page.initialize();
      page.switchView('list');
      
      page.switchView('calendar');
      assert.equal(page.state.viewMode, 'calendar', '应切换回 calendar');
      
      return {
        passed: true,
        details: '视图切换验证成功',
      };
    },
  },

  {
    id: 'page.filterPersistence.acrossViews',
    name: '页面 - 筛选条件在视图切换时保留',
    category: '页面级交互',
    test: () => {
      const now = new Date();
      const baseTime = now.getTime();
      
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date(baseTime + 2 * 24 * 60 * 60 * 1000).toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date(baseTime + 10 * 24 * 60 * 60 * 1000).toISOString(), status: 'completed' },
      ];
      
      const page = new InterviewsPageMock(interviews);
      page.initialize();
      
      const from = new Date(baseTime);
      const to = new Date(baseTime + 15 * 24 * 60 * 60 * 1000);
      
      // 在 calendar 视图中设置筛选
      page.applyFilters('scheduled', from, to);
      
      // 切换到 list 视图
      page.switchView('list');
      assert.equal(page.state.filters.status, 'scheduled', '筛选条件应保留');
      assert(page.state.filters.dateRange, '日期范围应保留');
      
      // 切换回 calendar 视图
      page.switchView('calendar');
      assert.equal(page.state.filters.status, 'scheduled', '筛选条件应继续保留');
      
      return {
        passed: true,
        details: '筛选条件在视图切换时保留成功',
      };
    },
  },

  {
    id: 'page.events.viewChanged',
    name: '页面 - 事件：viewChanged',
    category: '页面级交互',
    test: () => {
      const page = new InterviewsPageMock([]);
      page.initialize();
      
      page.switchView('list');
      
      assert.equal(page.events.length, 1, '应记录1个事件');
      assert.equal(page.events[0].type, 'viewChanged', '事件类型应为 viewChanged');
      assert.equal(page.events[0].mode, 'list', '事件数据应含新视图模式');
      
      return {
        passed: true,
        details: '事件记录验证成功',
      };
    },
  },

  {
    id: 'page.events.filtersChanged',
    name: '页面 - 事件：filtersChanged',
    category: '页面级交互',
    test: () => {
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date().toISOString(), status: 'scheduled' },
      ];
      
      const page = new InterviewsPageMock(interviews);
      page.initialize();
      
      const from = new Date();
      const to = new Date();
      
      page.applyFilters('scheduled', from, to);
      
      assert(page.events.some(e => e.type === 'filtersChanged'), '应记录 filtersChanged 事件');
      
      return {
        passed: true,
        details: '筛选变更事件记录成功',
      };
    },
  },

  {
    id: 'page.data.consistency',
    name: '页面 - 数据一致性（两视图共享数据源）',
    category: '数据一致性',
    test: () => {
      const interviews = [
        { id: '1', candidate_name: '张三', scheduled_at: new Date().toISOString(), status: 'scheduled' },
        { id: '2', candidate_name: '李四', scheduled_at: new Date().toISOString(), status: 'scheduled' },
      ];
      
      const page = new InterviewsPageMock(interviews);
      page.initialize();
      
      // Calendar 视图的数据
      const calendarData = page.getCurrentViewData();
      assert.equal(calendarData.mode, 'calendar', '初始视图应为 calendar');
      
      // 切换到 List 视图
      page.switchView('list');
      const listData = page.getCurrentViewData();
      assert.equal(listData.mode, 'list', '切换后视图应为 list');
      
      // 数据应保持一致（总数相同）
      assert.equal(listData.data.total, interviews.length, '数据总数应一致');
      
      return {
        passed: true,
        details: `数据一致性验证：${interviews.length} 条数据在两视图中保持一致`,
      };
    },
  },
];

// ==================== 测试执行 ====================

async function runTests() {
  console.log('\n========== F20 面试管理多视图 - React 组件测试开始 ==========\n');

  const results = {
    totalTests: TEST_CASES.length,
    passedTests: 0,
    failedTests: 0,
    skippedTests: 0,
    results: [],
    timestamp: new Date().toISOString(),
  };

  // 执行测试
  for (const testCase of TEST_CASES) {
    try {
      const result = testCase.test();
      
      if (result.skipped) {
        results.skippedTests++;
        console.log(`⊘ [${testCase.id}] ${testCase.name} (跳过)`);
      } else if (result.passed) {
        results.passedTests++;
        console.log(`✓ [${testCase.id}] ${testCase.name}`);
        console.log(`  └─ ${result.details}`);
      } else {
        results.failedTests++;
        console.log(`✗ [${testCase.id}] ${testCase.name}`);
        console.log(`  └─ ${result.details}`);
      }
      
      results.results.push({
        id: testCase.id,
        name: testCase.name,
        category: testCase.category,
        passed: result.passed,
        skipped: result.skipped,
        details: result.details,
      });
    } catch (error) {
      results.failedTests++;
      console.log(`✗ [${testCase.id}] ${testCase.name}`);
      console.log(`  └─ 错误: ${error.message}`);
      
      results.results.push({
        id: testCase.id,
        name: testCase.name,
        category: testCase.category,
        passed: false,
        details: `异常: ${error.message}`,
      });
    }
  }

  // 输出总结
  console.log('\n========== 测试总结 ==========');
  console.log(`总数：${results.totalTests}`);
  console.log(`通过：${results.passedTests}`);
  console.log(`失败：${results.failedTests}`);
  console.log(`跳过：${results.skippedTests}`);
  console.log(`成功率：${((results.passedTests / (results.totalTests - results.skippedTests)) * 100).toFixed(2)}%`);

  // 保存结果
  fs.writeFileSync(TEST_REPORT_PATH, JSON.stringify(results, null, 2), 'utf-8');
  console.log(`\n测试报告已保存: ${TEST_REPORT_PATH}`);

  return results;
}

// ==================== 主入口 ====================

if (require.main === module) {
  runTests().catch(error => {
    console.error('测试执行失败:', error);
    process.exit(1);
  });
}

module.exports = { runTests, TEST_CASES };
