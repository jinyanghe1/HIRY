import {
    ArrowRightOutlined,
    ClockCircleOutlined,
    DeleteOutlined,
    DownloadOutlined,
    EditOutlined,
    FileTextOutlined,
    FunnelPlotOutlined,
    ImportOutlined,
    StarOutlined,
    VideoCameraOutlined
} from '@ant-design/icons'
import { Card, Col, Empty, Progress, Row, Statistic, Tag, Timeline, Tooltip, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { activityLogApi, dashboardApi } from '../api'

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
  funnel: { stage: string; count: number; color: string }[]
  conversionRates: {
    screenToShortlist: number
    shortlistToInterview: number
    interviewToComplete: number
    overall: number
  }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [activityLogs, setActivityLogs] = useState<any[]>([])

  useEffect(() => {
    loadStats()
    loadActivityLogs()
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

  const loadActivityLogs = async () => {
    try {
      const res: any = await activityLogApi.getList({ pageSize: 15 })
      setActivityLogs(res.data || [])
    } catch (err) {
      console.error(err)
    }
  }

  const getActionIcon = (action: string) => {
    const map: Record<string, any> = {
      status_change: <EditOutlined style={{ color: '#4F46E5' }} />,
      delete: <DeleteOutlined style={{ color: '#EF4444' }} />,
      export: <DownloadOutlined style={{ color: '#10B981' }} />,
      import: <ImportOutlined style={{ color: '#3B82F6' }} />,
    }
    return map[action] || <ClockCircleOutlined style={{ color: '#6B7280' }} />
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
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate('/resumes')}>
            <Statistic
              title="简历总数"
              value={stats.resumes.total}
              prefix={<FileTextOutlined style={{ color: '#4F46E5' }} />}
              valueStyle={{ color: '#4F46E5', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate('/resumes?status=new')}>
            <Statistic
              title="待筛选"
              value={stats.resumes.new}
              prefix={<ClockCircleOutlined style={{ color: '#F59E0B' }} />}
              valueStyle={{ color: '#F59E0B', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate('/resumes?status=shortlisted')}>
            <Statistic
              title="入选候选人"
              value={stats.resumes.shortlisted}
              prefix={<StarOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ color: '#10B981', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate('/interviews')}>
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
      </Row>

      {/* 招聘漏斗 & 简历状态分布 */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title={<><FunnelPlotOutlined className="mr-2" />招聘漏斗</>} className="rounded-xl shadow-sm">
            {stats.funnel && stats.funnel.length > 0 ? (
              <div>
                {stats.funnel.map((stage, i) => {
                  const maxCount = Math.max(...stats.funnel.map(s => s.count), 1)
                  const pct = (stage.count / maxCount) * 100
                  return (
                    <div key={stage.stage} className="mb-3">
                      <div className="flex justify-between mb-1">
                        <span className="text-sm font-medium">{stage.stage}</span>
                        <span className="font-bold" style={{ color: stage.color }}>{stage.count}</span>
                      </div>
                      <div className="relative">
                        <div
                          className="h-8 rounded-lg flex items-center justify-end pr-2 transition-all"
                          style={{
                            width: `${Math.max(pct, 10)}%`,
                            backgroundColor: stage.color + '25',
                            borderLeft: `4px solid ${stage.color}`,
                          }}
                        >
                          <span className="text-xs text-gray-500">{pct.toFixed(0)}%</span>
                        </div>
                      </div>
                      {i < stats.funnel.length - 1 && (
                        <div className="text-center my-1">
                          <ArrowRightOutlined className="text-gray-300 rotate-90" />
                        </div>
                      )}
                    </div>
                  )
                })}
                {/* 转化率 */}
                {stats.conversionRates && (
                  <div className="mt-4 pt-3 border-t">
                    <div className="text-sm text-gray-500 mb-2">转化率</div>
                    <Row gutter={[8, 8]}>
                      <Col span={12}>
                        <Tooltip title="筛选 → 入选">
                          <div className="text-center bg-blue-50 rounded-lg p-2">
                            <div className="text-xs text-gray-500">筛选通过率</div>
                            <Progress type="circle" size={50} percent={stats.conversionRates.screenToShortlist} strokeColor="#3B82F6" />
                          </div>
                        </Tooltip>
                      </Col>
                      <Col span={12}>
                        <Tooltip title="入选 → 面试">
                          <div className="text-center bg-green-50 rounded-lg p-2">
                            <div className="text-xs text-gray-500">面试邀约率</div>
                            <Progress type="circle" size={50} percent={stats.conversionRates.shortlistToInterview} strokeColor="#10B981" />
                          </div>
                        </Tooltip>
                      </Col>
                      <Col span={12}>
                        <Tooltip title="面试 → 完成">
                          <div className="text-center bg-purple-50 rounded-lg p-2">
                            <div className="text-xs text-gray-500">面试完成率</div>
                            <Progress type="circle" size={50} percent={stats.conversionRates.interviewToComplete} strokeColor="#8B5CF6" />
                          </div>
                        </Tooltip>
                      </Col>
                      <Col span={12}>
                        <Tooltip title="整体转化率">
                          <div className="text-center bg-amber-50 rounded-lg p-2">
                            <div className="text-xs text-gray-500">整体转化率</div>
                            <Progress type="circle" size={50} percent={stats.conversionRates.overall} strokeColor="#F59E0B" />
                          </div>
                        </Tooltip>
                      </Col>
                    </Row>
                  </div>
                )}
              </div>
            ) : (
              <Empty description="暂无漏斗数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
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
        <Col xs={24} lg={16}>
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
        <Col xs={24} lg={8}>
          <Card title="🕐 最近活动" className="rounded-xl shadow-sm" style={{ maxHeight: 350, overflow: 'auto' }}>
            {activityLogs.length > 0 ? (
              <Timeline
                items={activityLogs.map((log) => ({
                  dot: getActionIcon(log.action),
                  children: (
                    <div>
                      <div className="text-sm">
                        <span className="font-medium">{log.entity_name || log.entity_type}</span>
                        {' - '}
                        <span className="text-gray-600">{log.details}</span>
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">
                        {new Date(log.created_at).toLocaleString('zh-CN')}
                      </div>
                    </div>
                  ),
                }))}
              />
            ) : (
              <Empty description="暂无活动记录" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
