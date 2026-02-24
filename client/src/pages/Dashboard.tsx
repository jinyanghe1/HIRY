import {
    ArrowRightOutlined,
    ClockCircleOutlined,
    DeleteOutlined,
    DownloadOutlined,
    EditOutlined,
    FileTextOutlined,
    FunnelPlotOutlined,
    ImportOutlined,
    MailOutlined,
    PlusOutlined,
    ReloadOutlined,
    SearchOutlined,
    StarOutlined,
    UploadOutlined,
    VideoCameraOutlined
} from '@ant-design/icons'
import {
    Button,
    Card,
    Col,
    Divider,
    Empty,
    Input,
    List,
    message,
    Modal,
    Popconfirm,
    Progress,
    Row,
    Space,
    Statistic,
    Tabs,
    Tag,
    Timeline,
    Tooltip,
    Typography,
    Upload
} from 'antd'
import type { UploadFile } from 'antd/es/upload/interface'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { activityLogApi, dashboardApi, jobDescriptionApi } from '../api'
import EmailTemplateBuilder from '../components/EmailTemplateBuilder'
import { APP_ROUTES } from '../routes'

const { Title, Text } = Typography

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

interface JobDescription {
  id: string
  title: string
  description: string
  ai_description: string
  keywords: string[]
  source_file_name: string
  source_file_type: string
  updated_at: string
}

interface MatchedResume {
  id: string
  candidate_name: string
  position: string
  experience_years: number
  ai_score: number
  overall_score: number
  matching_details?: { fit_reason?: string }
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [activityLogs, setActivityLogs] = useState<any[]>([])

  // JD 上传
  const [jdTab, setJdTab] = useState<'text' | 'file'>('text')
  const [jdTitle, setJdTitle] = useState('')
  const [jdText, setJdText] = useState('')
  const [jdFiles, setJdFiles] = useState<UploadFile[]>([])
  const [jdSubmitting, setJdSubmitting] = useState(false)

  // JD 列表与匹配
  const [jdSearch, setJdSearch] = useState('')
  const [jdLoading, setJdLoading] = useState(false)
  const [jds, setJds] = useState<JobDescription[]>([])
  const [selectedJd, setSelectedJd] = useState<JobDescription | null>(null)
  const [matches, setMatches] = useState<MatchedResume[]>([])
  const [matchesLoading, setMatchesLoading] = useState(false)

  // JD 编辑
  const [editOpen, setEditOpen] = useState(false)
  const [editingJd, setEditingJd] = useState<JobDescription | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editText, setEditText] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  
  const [emailModalOpen, setEmailModalOpen] = useState(false)

  const jdMatchCacheRef = useRef<Map<string, { updatedAt: string; data: MatchedResume[] }>>(new Map())

  useEffect(() => {
    loadStats()
    loadActivityLogs()
    loadJds()
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      loadJds()
    }, 250)
    return () => clearTimeout(t)
  }, [jdSearch])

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

  const loadJds = async () => {
    setJdLoading(true)
    try {
      const res: any = await jobDescriptionApi.getList({
        page: 1,
        pageSize: 50,
        search: jdSearch || undefined,
      })
      setJds(res.data || [])
    } catch (err: any) {
      message.error(err.message || '加载JD失败')
    } finally {
      setJdLoading(false)
    }
  }

  const loadMatchesForJd = async (jd: JobDescription) => {
    setSelectedJd(jd)
    const cached = jdMatchCacheRef.current.get(jd.id)
    if (cached && cached.updatedAt === jd.updated_at) {
      setMatches(cached.data)
      return
    }

    setMatchesLoading(true)
    try {
      const res: any = await jobDescriptionApi.getMatches(jd.id, { limit: 20 })
      const list = (res.data || []) as MatchedResume[]
      setMatches(list)
      jdMatchCacheRef.current.set(jd.id, { updatedAt: jd.updated_at, data: list })
    } catch (err: any) {
      message.error(err.message || '加载匹配候选人失败')
      setMatches([])
    } finally {
      setMatchesLoading(false)
    }
  }

  const handleCreateJdByText = async () => {
    if (!jdText.trim()) {
      message.warning('请输入JD文本')
      return
    }
    setJdSubmitting(true)
    try {
      const payload = {
        title: jdTitle.trim() || `JD_${new Date().toISOString().slice(0, 10)}`,
        content: jdText.trim(),
      }
      const res: any = await jobDescriptionApi.createByText(payload)
      message.success(res.message || 'JD创建成功')
      setJdTitle('')
      setJdText('')
      jdMatchCacheRef.current.clear()
      await loadJds()
    } catch (err: any) {
      message.error(err.message || '创建JD失败')
    } finally {
      setJdSubmitting(false)
    }
  }

  const handleImportJdFiles = async () => {
    const files = jdFiles.map((f) => f.originFileObj).filter(Boolean) as File[]
    if (files.length === 0) {
      message.warning('请先选择文件')
      return
    }
    setJdSubmitting(true)
    try {
      const res: any = await jobDescriptionApi.importFiles(files)
      message.success(res.message || 'JD导入成功')
      setJdFiles([])
      jdMatchCacheRef.current.clear()
      await loadJds()
    } catch (err: any) {
      message.error(err.message || 'JD导入失败')
    } finally {
      setJdSubmitting(false)
    }
  }

  const handleDeleteJd = async (id: string) => {
    try {
      await jobDescriptionApi.delete(id)
      message.success('JD已删除')
      jdMatchCacheRef.current.delete(id)
      if (selectedJd?.id === id) {
        setSelectedJd(null)
        setMatches([])
      }
      await loadJds()
    } catch (err: any) {
      message.error(err.message || '删除JD失败')
    }
  }

  const openEditJd = (jd: JobDescription) => {
    setEditingJd(jd)
    setEditTitle(jd.title || '')
    setEditText(jd.description || '')
    setEditOpen(true)
  }

  const handleSaveJd = async () => {
    if (!editingJd) return
    if (!editText.trim()) {
      message.warning('JD内容不能为空')
      return
    }
    setEditSaving(true)
    try {
      await jobDescriptionApi.update(editingJd.id, {
        title: editTitle.trim() || editingJd.title,
        content: editText.trim(),
      })
      message.success('JD已更新')
      jdMatchCacheRef.current.delete(editingJd.id)
      setEditOpen(false)
      setEditingJd(null)
      await loadJds()
      if (selectedJd?.id === editingJd.id) {
        const refreshed = (await jobDescriptionApi.getDetail(editingJd.id) as any).data as JobDescription
        await loadMatchesForJd(refreshed)
      }
    } catch (err: any) {
      message.error(err.message || '更新JD失败')
    } finally {
      setEditSaving(false)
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
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate(APP_ROUTES.RESUMES)}>
            <Statistic
              title="简历总数"
              value={stats.resumes.total}
              prefix={<FileTextOutlined style={{ color: '#4F46E5' }} />}
              valueStyle={{ color: '#4F46E5', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate(`${APP_ROUTES.RESUMES}?status=new`)}>
            <Statistic
              title="待筛选"
              value={stats.resumes.new}
              prefix={<ClockCircleOutlined style={{ color: '#F59E0B' }} />}
              valueStyle={{ color: '#F59E0B', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate(`${APP_ROUTES.RESUMES}?status=shortlisted`)}>
            <Statistic
              title="入选候选人"
              value={stats.resumes.shortlisted}
              prefix={<StarOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ color: '#10B981', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable className="rounded-xl shadow-sm" onClick={() => navigate(APP_ROUTES.INTERVIEWS)}>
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
                    <div className="text-3xl font-bold mb-1" style={{ color: item.color }}>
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

      {/* JD 上传 + 查看 */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card
            title="🧾 JD上传"
            className="rounded-xl shadow-sm"
            extra={<Text type="secondary">支持文本粘贴与批量文件导入</Text>}
          >
            <Tabs
              activeKey={jdTab}
              onChange={(key) => setJdTab(key as 'text' | 'file')}
              items={[
                {
                  key: 'text',
                  label: '文本粘贴',
                  children: (
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <Input
                        placeholder="JD标题（可选）"
                        value={jdTitle}
                        onChange={(e) => setJdTitle(e.target.value)}
                      />
                      <Input.TextArea
                        rows={8}
                        placeholder="请粘贴职位描述文本..."
                        value={jdText}
                        onChange={(e) => setJdText(e.target.value)}
                      />
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        loading={jdSubmitting}
                        onClick={handleCreateJdByText}
                      >
                        生成并保存JD
                      </Button>
                    </Space>
                  ),
                },
                {
                  key: 'file',
                  label: '文件导入（批量）',
                  children: (
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <Upload.Dragger
                        accept=".txt,.md,.doc,.docx,.pdf"
                        multiple
                        beforeUpload={() => false}
                        fileList={jdFiles}
                        onChange={({ fileList }) => setJdFiles(fileList)}
                      >
                        <p className="ant-upload-drag-icon"><UploadOutlined /></p>
                        <p className="ant-upload-text">点击或拖拽文件到此区域</p>
                        <p className="ant-upload-hint">支持 txt / md / doc / docx / pdf，支持批量上传</p>
                      </Upload.Dragger>
                      <Button
                        type="primary"
                        icon={<ImportOutlined />}
                        loading={jdSubmitting}
                        onClick={handleImportJdFiles}
                      >
                        批量导入并生成JD
                      </Button>
                    </Space>
                  ),
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title="📚 查看JD"
            className="rounded-xl shadow-sm"
            extra={
              <Space>
                <Button icon={<MailOutlined />} onClick={() => setEmailModalOpen(true)}>
                  发送邮件
                </Button>
                <Button icon={<ReloadOutlined />} onClick={loadJds} loading={jdLoading}>
                  刷新
                </Button>
              </Space>
            }
          >
            <Input
              placeholder="搜索 JD 标题/内容"
              prefix={<SearchOutlined />}
              value={jdSearch}
              onChange={(e) => setJdSearch(e.target.value)}
              allowClear
              style={{ marginBottom: 12 }}
            />
            <List
              loading={jdLoading}
              dataSource={jds}
              locale={{ emptyText: '暂无JD记录' }}
              style={{ maxHeight: 280, overflow: 'auto' }}
              renderItem={(item) => (
                <List.Item
                  actions={[
                    <Button key="edit" type="link" size="small" icon={<EditOutlined />} onClick={() => openEditJd(item)}>编辑</Button>,
                    <Popconfirm key="delete" title="确认删除该JD？" onConfirm={() => handleDeleteJd(item.id)}>
                      <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
                    </Popconfirm>,
                  ]}
                  className={selectedJd?.id === item.id ? 'bg-indigo-50 rounded' : ''}
                  onClick={() => loadMatchesForJd(item)}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>{item.title || '未命名JD'}</Text>
                        {item.source_file_name ? (
                          <Tag color="blue">{item.source_file_type || 'file'}</Tag>
                        ) : (
                          <Tag color="purple">text</Tag>
                        )}
                      </Space>
                    }
                    description={
                      <div>
                        <div className="text-xs text-gray-500">
                          更新时间：{new Date(item.updated_at).toLocaleString('zh-CN')}
                        </div>
                        <div className="text-xs text-gray-500">
                          源文件：{item.source_file_name || '手动粘贴'}
                        </div>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />

            <Divider style={{ margin: '12px 0' }} />
            <div className="mb-2">
              <Text strong>🎯 匹配候选人</Text>
              {selectedJd && <Text type="secondary" className="ml-2">当前JD: {selectedJd.title}</Text>}
            </div>
            {selectedJd ? (
              <List
                loading={matchesLoading}
                dataSource={matches}
                locale={{ emptyText: '暂无匹配候选人' }}
                style={{ maxHeight: 260, overflow: 'auto' }}
                renderItem={(item) => (
                  <List.Item>
                    <div className="w-full">
                      <div className="flex items-center justify-between">
                        <Space direction="vertical" size={0}>
                          <Text strong>{item.candidate_name || '未知候选人'}</Text>
                          <Text type="secondary" className="text-xs">{item.position || '-'}</Text>
                        </Space>
                        <Tag color={item.overall_score >= 70 ? 'green' : item.overall_score >= 40 ? 'orange' : 'red'}>
                          匹配度 {Math.round(item.overall_score || 0)}
                        </Tag>
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        AI评分 {item.ai_score || 0} / 经验 {item.experience_years || 0} 年
                      </div>
                      {item.matching_details?.fit_reason && (
                        <div className="text-xs text-gray-500 mt-1">{item.matching_details.fit_reason}</div>
                      )}
                    </div>
                  </List.Item>
                )}
              />
            ) : (
              <Empty description="点击一个JD查看匹配候选人" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>
        </Col>
      </Row>

      <Modal
        title="编辑JD"
        open={editOpen}
        onCancel={() => {
          setEditOpen(false)
          setEditingJd(null)
        }}
        onOk={handleSaveJd}
        okText="保存"
        confirmLoading={editSaving}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder="JD标题" />
          <Input.TextArea
            rows={10}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            placeholder="JD内容"
          />
        </Space>
      </Modal>

      {/* 邮件发送弹窗 */}
      <Modal
        title="发送邮件"
        open={emailModalOpen}
        onCancel={() => setEmailModalOpen(false)}
        width={1400}
        footer={null}
        bodyStyle={{ padding: 0, height: '70vh', overflow: 'auto' }}
      >
        <div style={{ padding: '24px' }}>
          <EmailTemplateBuilder 
            onSuccess={() => {
              setEmailModalOpen(false);
              message.success('邮件发送成功');
            }}
          />
        </div>
      </Modal>
    </div>
  )
}

