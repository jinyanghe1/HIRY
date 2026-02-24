import { useEffect, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import api from '../api';
import { API_ROUTES } from '../api-routes';
import './MatchingAggregation.css';

interface AggregationData {
  group_type: string;
  group_value: string;
  resume_count: number;
  avg_score: number;
  avg_experience: number;
  avg_salary: number;
  top_skills: string[];
}

const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff7c7c', '#8dd1e1', '#d084d0'];

export default function MatchingAggregation() {
  const [groupType, setGroupType] = useState<'by-position' | 'by-location' | 'by-attributes'>('by-position');
  const [data, setData] = useState<AggregationData[]>([]);
  const [loading, setLoading] = useState(false);
  const [cached, setCached] = useState(false);
  const [cachedAt, setCachedAt] = useState<string>('');

  useEffect(() => {
    fetchData();
  }, [groupType]);

  const fetchData = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const endpoint = `${API_ROUTES.AGGREGATE}/${groupType}${forceRefresh ? '?refresh=1' : ''}`;
      const response = await api.get(endpoint);
      
      if (response.data.data) {
        setData(response.data.data);
        setCached(response.data.cached || false);
        setCachedAt(response.data.cachedAt || '');
      }
    } catch (error) {
      console.error('Error fetching aggregation data:', error);
    } finally {
      setLoading(false);
    }
  };

  const totalResumes = data.reduce((sum, d) => sum + d.resume_count, 0);
  const avgScore = totalResumes > 0
    ? (data.reduce((sum, d) => sum + d.avg_score * d.resume_count, 0) / totalResumes).toFixed(1)
    : '0';
  const avgExperience = totalResumes > 0
    ? (data.reduce((sum, d) => sum + d.avg_experience * d.resume_count, 0) / totalResumes).toFixed(1)
    : '0';
  const avgSalary = totalResumes > 0
    ? (data.reduce((sum, d) => sum + d.avg_salary * d.resume_count, 0) / totalResumes).toFixed(0)
    : '0';

  return (
    <div className="aggregation-container">
      {/* 头部控制 */}
      <div className="aggregation-header">
        <div className="controls">
          <label htmlFor="groupType">分组方式：</label>
          <select
            id="groupType"
            value={groupType}
            onChange={(e) => setGroupType(e.target.value as any)}
            disabled={loading}
          >
            <option value="by-position">按职位分组</option>
            <option value="by-location">按地区分组</option>
            <option value="by-attributes">按经验等级分组</option>
          </select>

          <button
            onClick={() => fetchData(true)}
            disabled={loading}
            className="refresh-btn"
            title="点击清空缓存并重新计算"
          >
            {loading ? '加载中...' : '🔄 刷新数据'}
          </button>
        </div>

        {cached && cachedAt && (
          <div className="cache-info">
            ✓ 使用缓存数据（{new Date(cachedAt).toLocaleString()}）
          </div>
        )}

        {loading && (
          <div className="loading-indicator">数据加载中...</div>
        )}
      </div>

      {/* 统计卡片 */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{totalResumes}</div>
          <div className="stat-label">总简历数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{avgScore}</div>
          <div className="stat-label">平均AI评分</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{avgExperience}年</div>
          <div className="stat-label">平均工作经验</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">¥{parseInt(avgSalary).toLocaleString()}</div>
          <div className="stat-label">平均期望薪资</div>
        </div>
      </div>

      {/* 图表区域 */}
      {data.length > 0 ? (
        <div className="charts-grid">
          {/* 柱状图：简历数分布 */}
          <div className="chart-container">
            <h3>📊 简历数分布</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="group_value"
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis />
                <Tooltip />
                <Bar dataKey="resume_count" fill="#8884d8" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 饼图：百分比分布 */}
          <div className="chart-container">
            <h3>📈 比例分布</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="resume_count"
                  nameKey="group_value"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={({ name, value, percent }: any) =>
                    `${name}: ${value} (${((percent as number) * 100).toFixed(1)}%)`
                  }
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* 折线图：AI评分 vs 工作经验 */}
          <div className="chart-container">
            <h3>📉 AI评分vs工作经验</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="group_value"
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="avg_score"
                  stroke="#82ca9d"
                  name="平均评分"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="avg_experience"
                  stroke="#ffc658"
                  name="平均工作年数"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* 薪资分布 */}
          <div className="chart-container">
            <h3>💰 平均期望薪资</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="group_value"
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis />
                <Tooltip formatter={(value: any) => `¥${value}`} />
                <Bar dataKey="avg_salary" fill="#ff7c7c" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : null}

      {/* 数据表格 */}
      {data.length > 0 && (
        <div className="table-container">
          <h3>📋 详细数据</h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>分组</th>
                <th>简历数</th>
                <th>平均评分</th>
                <th>平均工作年数</th>
                <th>平均期望薪资</th>
                <th>热门技能</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, index) => (
                <tr key={index}>
                  <td className="group-value">{row.group_value}</td>
                  <td className="center">{row.resume_count}</td>
                  <td className="center">
                    <span className="score-badge">{row.avg_score.toFixed(1)}</span>
                  </td>
                  <td className="center">{row.avg_experience.toFixed(1)}年</td>
                  <td className="center">¥{row.avg_salary.toLocaleString()}</td>
                  <td className="skills">
                    {row.top_skills.length > 0 ? (
                      <div className="skills-list">
                        {row.top_skills.map((skill, i) => (
                          <span key={i} className="skill-tag">
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted">无</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.length === 0 && !loading && (
        <div className="empty-state">
          <p>暂无数据。请先导入内容或检查网络连接。</p>
        </div>
      )}
    </div>
  );
}
