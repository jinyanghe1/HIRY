import {
    AudioOutlined,
    ClockCircleOutlined,
    FileTextOutlined,
    ReloadOutlined,
    RobotOutlined,
    SearchOutlined,
    VideoCameraOutlined,
} from '@ant-design/icons'
import {
    Button,
    Card,
    Col,
    Descriptions,
    Divider,
    Empty,
    Input,
    message,
    Modal,
    Row,
    Space,
    Spin,
    Tag,
    Typography
} from 'antd'
import { useEffect, useState } from 'react'
import { interviewApi, transcriptionApi } from '../api'

const { Title, Text, Paragraph } = Typography

interface TranscriptionItem {
  id: string
  interview_id: string
  candidate_name?: string
  position?: string
  text: string
  summary: string | null
  status: string
  duration_seconds: number | null
  created_at: string
}

interface InterviewItem {
  id: string
  candidate_name: string
  candidate_email: string
  position: string
  scheduled_at: string
  status: string
}

const statusMap: Record<string, { color: string; text: string }> = {
  pending: { color: 'orange', text: '处理中' },
  completed: { color: 'green', text: '已完成' },
  failed: { color: 'red', text: '失败' },
}

export default function MeetingNotes() {
  const [interviews, setInterviews] = useState<InterviewItem[]>([])
  const [loading, setLoading] = useState(false)
  const [transcriptions, setTranscriptions] = useState<TranscriptionItem[]>([])
  const [selectedInterview, setSelectedInterview] = useState<string | null>(null)
  const [selectedTranscription, setSelectedTranscription] = useState<TranscriptionItem | null>(null)
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [summarizing, setSummarizing] = useState(false)
  const [search, setSearch] = useState('')

  useEffect(() => {
    loadInterviews()
  }, [])

  const loadInterviews = async () => {
    setLoading(true)
    try {
      const res: any = await interviewApi.getList({ pageSize: 100 })
      // 只显示已完成的面试
      const completed = (res.data || []).filter(
        (i: InterviewItem) => i.status === 'completed'
      )
      setInterviews(completed)
    } catch (err: any) {
      message.error('加载面试列表失败')
    } finally {
      setLoading(false)
    }
  }

  const loadTranscriptions = async (interviewId: string) => {
    setSelectedInterview(interviewId)
    setLoading(true)
    try {
      const res: any = await transcriptionApi.getByInterview(interviewId)
      setTranscriptions(Array.isArray(res.data) ? res.data : res.data ? [res.data] : [])
    } catch (err: any) {
      // 可能没有转写记录
      setTranscriptions([])
    } finally {
      setLoading(false)
    }
  }

  const handleViewDetail = (item: TranscriptionItem) => {
    setSelectedTranscription(item)
    setDetailModalOpen(true)
  }

  const handleGenerateSummary = async (id: string) => {
    setSummarizing(true)
    try {
      const res: any = await transcriptionApi.generateSummary(id)
      message.success(res.message || 'AI 摘要生成成功')
      // 刷新当前面试的转写
      if (selectedInterview) {
        await loadTranscriptions(selectedInterview)
      }
      // 更新 modal 中的数据
      if (selectedTranscription?.id === id) {
        setSelectedTranscription(prev => prev ? { ...prev, summary: res.data?.summary || res.summary } : null)
      }
    } catch (err: any) {
      message.error(err.message || 'AI 摘要生成失败')
    } finally {
      setSummarizing(false)
    }
  }

  const filteredInterviews = interviews.filter(
    (i) =>
      !search ||
      i.candidate_name?.toLowerCase().includes(search.toLowerCase()) ||
      i.position?.toLowerCase().includes(search.toLowerCase())
  )

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '-'
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <Title level={4} style={{ margin: 0 }}>📝 面试记录 & 会议纪要</Title>
        <Button icon={<ReloadOutlined />} onClick={loadInterviews}>
          刷新
        </Button>
      </div>

      <Row gutter={16}>
        {/* 左侧：已完成面试列表 */}
        <Col xs={24} lg={8}>
          <Card
            title={
              <Space>
                <VideoCameraOutlined />
                <span>已完成面试 ({filteredInterviews.length})</span>
              </Space>
            }
            className="rounded-xl shadow-sm"
            style={{ maxHeight: 'calc(100vh - 200px)', overflow: 'auto' }}
          >
            <Input
              placeholder="搜索候选人/职位..."
              prefix={<SearchOutlined />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              allowClear
              className="mb-4"
            />

            {loading && !selectedInterview ? (
              <div className="flex justify-center py-8">
                <Spin />
              </div>
            ) : filteredInterviews.length > 0 ? (
              <div className="space-y-3">
                {filteredInterviews.map((interview) => (
                  <Card
                    key={interview.id}
                    size="small"
                    hoverable
                    className={`rounded-lg cursor-pointer transition-all ${
                      selectedInterview === interview.id
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-gray-200'
                    }`}
                    onClick={() => loadTranscriptions(interview.id)}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-semibold text-base">{interview.candidate_name}</div>
                        <div className="text-xs text-gray-500 mt-1">{interview.position || '未指定职位'}</div>
                        <div className="text-xs text-gray-400 mt-1">
                          <ClockCircleOutlined className="mr-1" />
                          {new Date(interview.scheduled_at).toLocaleString('zh-CN')}
                        </div>
                      </div>
                      <Tag color="purple">已完成</Tag>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Empty description="暂无已完成的面试" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>
        </Col>

        {/* 右侧：转写记录 & 会议纪要 */}
        <Col xs={24} lg={16}>
          {selectedInterview ? (
            <Card
              title={
                <Space>
                  <FileTextOutlined />
                  <span>转写记录 & 会议纪要</span>
                </Space>
              }
              className="rounded-xl shadow-sm"
            >
              {loading ? (
                <div className="flex justify-center py-8">
                  <Spin tip="加载中..." />
                </div>
              ) : transcriptions.length > 0 ? (
                <div className="space-y-4">
                  {transcriptions.map((t) => (
                    <Card
                      key={t.id}
                      size="small"
                      className="rounded-lg"
                      actions={[
                        <Button
                          type="link"
                          icon={<FileTextOutlined />}
                          onClick={() => handleViewDetail(t)}
                        >
                          查看详情
                        </Button>,
                        <Button
                          type="link"
                          icon={<RobotOutlined />}
                          loading={summarizing}
                          onClick={() => handleGenerateSummary(t.id)}
                          disabled={!!t.summary}
                        >
                          {t.summary ? '已生成摘要' : 'AI 生成摘要'}
                        </Button>,
                      ]}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <Space className="mb-2">
                            <AudioOutlined style={{ color: '#4F46E5' }} />
                            <Text strong>录音转写</Text>
                            <Tag color={statusMap[t.status]?.color || 'default'}>
                              {statusMap[t.status]?.text || t.status}
                            </Tag>
                          </Space>
                          <div className="text-xs text-gray-500">
                            时长: {formatDuration(t.duration_seconds)} | 创建于: {new Date(t.created_at).toLocaleString('zh-CN')}
                          </div>
                        </div>
                      </div>

                      {t.summary && (
                        <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                          <Text type="secondary" className="text-xs block mb-1">
                            <RobotOutlined className="mr-1" />AI 摘要
                          </Text>
                          <Paragraph
                            ellipsis={{ rows: 3, expandable: true, symbol: '展开' }}
                            className="mb-0 text-sm"
                          >
                            {t.summary}
                          </Paragraph>
                        </div>
                      )}

                      {t.text && !t.summary && (
                        <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                          <Text type="secondary" className="text-xs block mb-1">转写文本预览</Text>
                          <Paragraph
                            ellipsis={{ rows: 2, expandable: true, symbol: '展开' }}
                            className="mb-0 text-sm text-gray-600"
                          >
                            {t.text}
                          </Paragraph>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              ) : (
                <Empty description="该面试暂无转写记录">
                  <Text type="secondary">
                    请在「面试管理」页面上传录音文件以生成转写记录
                  </Text>
                </Empty>
              )}
            </Card>
          ) : (
            <Card className="rounded-xl shadow-sm">
              <Empty description="请从左侧选择一场已完成的面试">
                <Text type="secondary">选择面试后可查看录音转写和 AI 生成的会议纪要</Text>
              </Empty>
            </Card>
          )}
        </Col>
      </Row>

      {/* 转写详情弹窗 */}
      <Modal
        title="转写详情"
        open={detailModalOpen}
        onCancel={() => { setDetailModalOpen(false); setSelectedTranscription(null) }}
        width={800}
        footer={
          selectedTranscription && !selectedTranscription.summary ? (
            <Button
              type="primary"
              icon={<RobotOutlined />}
              loading={summarizing}
              onClick={() => handleGenerateSummary(selectedTranscription.id)}
            >
              AI 生成摘要
            </Button>
          ) : null
        }
      >
        {selectedTranscription && (
          <div>
            <Descriptions column={2} size="small" bordered className="mb-4">
              <Descriptions.Item label="状态">
                <Tag color={statusMap[selectedTranscription.status]?.color || 'default'}>
                  {statusMap[selectedTranscription.status]?.text || selectedTranscription.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="时长">
                {formatDuration(selectedTranscription.duration_seconds)}
              </Descriptions.Item>
              <Descriptions.Item label="创建时间" span={2}>
                {new Date(selectedTranscription.created_at).toLocaleString('zh-CN')}
              </Descriptions.Item>
            </Descriptions>

            {selectedTranscription.summary && (
              <>
                <Divider orientation="left">
                  <Space><RobotOutlined /> AI 摘要</Space>
                </Divider>
                <div className="p-4 bg-blue-50 rounded-lg mb-4">
                  <Paragraph className="mb-0 whitespace-pre-wrap">
                    {selectedTranscription.summary}
                  </Paragraph>
                </div>
              </>
            )}

            <Divider orientation="left">
              <Space><AudioOutlined /> 完整转写文本</Space>
            </Divider>
            <div className="p-4 bg-gray-50 rounded-lg max-h-96 overflow-auto">
              <Paragraph className="mb-0 whitespace-pre-wrap text-sm" copyable>
                {selectedTranscription.text || '暂无转写文本'}
              </Paragraph>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
