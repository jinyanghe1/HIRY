import {
    ClockCircleOutlined,
    FileTextOutlined,
    StarOutlined,
    VideoCameraOutlined
} from '@ant-design/icons'
import { Card, Col, Empty, Row, Statistic, Tag, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { dashboardApi } from '../api'

const { Title } = Typography

interface DashboardStats {
  resumes: {
    total: number
    new: number
    shortlisted: number
    interview: number
    rejected: number
  }
  interviews: {
    total: number
    scheduled: number
    completed: number
  }
  trend: { date: string; count: number }[]
  topSkills: { skill: string; count: number }[]
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadStats()
  }, [])

  const loadStats = async () => {
    try {
      const res: any = await dashboardApi.getStats()
      setStats(res.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  if (!stats) {
    return <Empty description="暂无数据" />
  }

  return (
    <div>
      <Title level={4} style={{ marginBottom: 24 }}>📊 工作台</Title>

      {/* 核心统计 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm">
            <Statistic
              title="简历总数"
              value={stats.resumes.total}
              prefix={<FileTextOutlined style={{ color: '#4F46E5' }} />}
              valueStyle={{ color: '#4F46E5', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm">
            <Statistic
              title="待筛选"
              value={stats.resumes.new}
              prefix={<ClockCircleOutlined style={{ color: '#F59E0B' }} />}
              valueStyle={{ color: '#F59E0B', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm">
            <Statistic
              title="入选候选人"
              value={stats.resumes.shortlisted}
              prefix={<StarOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ color: '#10B981', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm">
            <Statistic
              title="面试安排"
              value={stats.interviews.scheduled}
              prefix={<VideoCameraOutlined style={{ color: '#8B5CF6' }} />}
              valueStyle={{ color: '#8B5CF6', fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

      {/* 详细数据 */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="📈 近7天简历趋势" className="rounded-xl shadow-sm">
            {stats.trend.length > 0 ? (
              <div className="space-y-2">
                {stats.trend.map((item) => (
                  <div key={item.date} className="flex items-center justify-between py-1">
                    <span className="text-gray-600">{item.date}</span>
                    <div className="flex items-center">
                      <div
                        className="bg-indigo-500 rounded h-5 mr-2"
                        style={{ width: Math.max(20, item.count * 30) }}
                      />
                      <span className="font-semibold text-indigo-600">{item.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty description="暂无趋势数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="🏷️ 热门技能 TOP 10" className="rounded-xl shadow-sm">
            {stats.topSkills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {stats.topSkills.map((item, index) => (
                  <Tag
                    key={item.skill}
                    color={['blue', 'purple', 'cyan', 'green', 'orange', 'red', 'magenta', 'geekblue', 'gold', 'lime'][index]}
                    className="text-sm py-1 px-3"
                  >
                    {item.skill} ({item.count})
                  </Tag>
                ))}
              </div>
            ) : (
              <Empty description="暂无技能数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>
        </Col>
      </Row>

      {/* 简历状态分布 */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <Card title="📋 简历处理概览" className="rounded-xl shadow-sm">
            <Row gutter={16}>
              {[
                { label: '新简历', value: stats.resumes.new, color: '#3B82F6' },
                { label: '已入选', value: stats.resumes.shortlisted, color: '#10B981' },
                { label: '面试中', value: stats.resumes.interview, color: '#8B5CF6' },
                { label: '已拒绝', value: stats.resumes.rejected, color: '#EF4444' },
                { label: '已完成面试', value: stats.interviews.completed, color: '#F59E0B' },
              ].map((item) => (
                <Col key={item.label} xs={12} sm={8} md={4}>
                  <div className="text-center p-4">
                    <div
                      className="text-3xl font-bold mb-1"
                      style={{ color: item.color }}
                    >
                      {item.value}
                    </div>
                    <div className="text-gray-500 text-sm">{item.label}</div>
                  </div>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  )
}
