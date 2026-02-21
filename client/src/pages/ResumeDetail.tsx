import {
    ArrowLeftOutlined,
    CalendarOutlined,
    MailOutlined, PhoneOutlined,
    RobotOutlined,
    TrophyOutlined
} from '@ant-design/icons'
import {
    Button,
    Card,
    Col,
    Descriptions,
    Divider,
    Empty,
    Progress,
    Row,
    Space,
    Spin,
    Tag,
    Typography,
    message
} from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { resumeApi } from '../api'

const { Title, Text, Paragraph } = Typography

interface ResumeDetail {
  id: string
  candidate_name: string
  email: string
  phone: string
  position: string
  salary_min: number
  salary_max: number
  experience_years: number
  skills: string[]
  education: string
  raw_content: string
  ai_summary: any
  ai_score: number
  status: string
  attachment_filename: string
  source_email_subject: string
  created_at: string
}

const statusMap: Record<string, { color: string; text: string }> = {
  new: { color: 'blue', text: '新简历' },
  reviewed: { color: 'cyan', text: '已查看' },
  shortlisted: { color: 'green', text: '入选' },
  rejected: { color: 'red', text: '已拒绝' },
  interview: { color: 'purple', text: '面试中' },
}

export default function ResumeDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [resume, setResume] = useState<ResumeDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [summarizing, setSummarizing] = useState(false)

  useEffect(() => {
    if (id) loadResume()
  }, [id])

  const loadResume = async () => {
    try {
      const res: any = await resumeApi.getDetail(id!)
      setResume(res.data)
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSummarize = async () => {
    setSummarizing(true)
    try {
      await resumeApi.summarize(id!)
      message.success('AI 分析完成')
      loadResume()
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setSummarizing(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spin size="large" tip="加载中..." />
      </div>
    )
  }

  if (!resume) {
    return <Empty description="简历不存在" />
  }

  const aiData = typeof resume.ai_summary === 'object' ? resume.ai_summary : null

  return (
    <div>
      <Button
        icon={<ArrowLeftOutlined />}
        onClick={() => navigate('/resumes')}
        style={{ marginBottom: 16 }}
      >
        返回列表
      </Button>

      <Row gutter={[16, 16]}>
        {/* 左侧：基本信息 */}
        <Col xs={24} lg={8}>
          <Card className="rounded-xl shadow-sm">
            <div className="text-center mb-6">
              <div className="w-20 h-20 rounded-full bg-indigo-100 flex items-center justify-center mx-auto mb-3">
                <span className="text-3xl font-bold text-indigo-600">
                  {(resume.candidate_name || '?')[0]}
                </span>
              </div>
              <Title level={4} style={{ marginBottom: 4 }}>{resume.candidate_name || '未知'}</Title>
              <Tag color={statusMap[resume.status]?.color}>
                {statusMap[resume.status]?.text}
              </Tag>
            </div>

            <Divider />

            <div className="space-y-3">
              {resume.email && (
                <div className="flex items-center text-gray-600">
                  <MailOutlined className="mr-2" />
                  <Text copyable>{resume.email}</Text>
                </div>
              )}
              {resume.phone && (
                <div className="flex items-center text-gray-600">
                  <PhoneOutlined className="mr-2" />
                  <Text copyable>{resume.phone}</Text>
                </div>
              )}
              {resume.position && (
                <div className="flex items-center text-gray-600">
                  <TrophyOutlined className="mr-2" />
                  <Text>{resume.position}</Text>
                </div>
              )}
              {resume.created_at && (
                <div className="flex items-center text-gray-600">
                  <CalendarOutlined className="mr-2" />
                  <Text>{new Date(resume.created_at).toLocaleString('zh-CN')}</Text>
                </div>
              )}
            </div>

            <Divider />

            <Descriptions column={1} size="small">
              <Descriptions.Item label="工作经验">
                {resume.experience_years > 0 ? `${resume.experience_years} 年` : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="期望薪资">
                {resume.salary_min || resume.salary_max
                  ? `${resume.salary_min / 1000}K - ${resume.salary_max / 1000}K`
                  : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="学历">{resume.education || '-'}</Descriptions.Item>
              <Descriptions.Item label="附件">{resume.attachment_filename || '-'}</Descriptions.Item>
            </Descriptions>

            {resume.skills.length > 0 && (
              <>
                <Divider />
                <div>
                  <Text type="secondary" className="mb-2 block">技能标签</Text>
                  <div className="flex flex-wrap gap-1">
                    {resume.skills.map(skill => (
                      <Tag key={skill} color="blue">{skill}</Tag>
                    ))}
                  </div>
                </div>
              </>
            )}
          </Card>
        </Col>

        {/* 右侧：AI 分析 & 简历原文 */}
        <Col xs={24} lg={16}>
          {/* AI 分析 */}
          <Card
            className="rounded-xl shadow-sm mb-4"
            title={
              <Space>
                <RobotOutlined style={{ color: '#4F46E5' }} />
                <span>AI 智能分析</span>
              </Space>
            }
            extra={
              <Button
                type="primary"
                icon={<RobotOutlined />}
                loading={summarizing}
                onClick={handleSummarize}
              >
                {aiData ? '重新分析' : '开始分析'}
              </Button>
            }
          >
            {aiData ? (
              <div>
                {/* 评分 */}
                <div className="flex items-center mb-4">
                  <span className="mr-3 text-gray-600">综合评分：</span>
                  <Progress
                    percent={aiData.score || resume.ai_score}
                    strokeColor={
                      (aiData.score || resume.ai_score) >= 70 ? '#10B981'
                        : (aiData.score || resume.ai_score) >= 40 ? '#F59E0B' : '#EF4444'
                    }
                    style={{ width: 200 }}
                  />
                </div>

                {/* 简要评价 */}
                {aiData.summary && (
                  <div className="bg-gray-50 rounded-lg p-4 mb-4">
                    <Text type="secondary" className="block mb-1">简要评价</Text>
                    <Text>{aiData.summary}</Text>
                  </div>
                )}

                {/* 详细评价 */}
                {aiData.detailed_summary && (
                  <div className="bg-indigo-50 rounded-lg p-4 mb-4">
                    <Text type="secondary" className="block mb-1">详细分析</Text>
                    <Paragraph>{aiData.detailed_summary}</Paragraph>
                  </div>
                )}

                {/* 亮点 */}
                {aiData.highlights && aiData.highlights.length > 0 && (
                  <div className="mb-4">
                    <Text type="secondary" className="block mb-2">亮点</Text>
                    <ul className="list-none space-y-1">
                      {aiData.highlights.map((h: string, i: number) => (
                        <li key={i} className="flex items-start">
                          <span className="text-green-500 mr-2">✓</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <Empty description="点击右上角按钮开始 AI 分析" />
            )}
          </Card>

          {/* 简历原文 */}
          <Card className="rounded-xl shadow-sm" title="📄 简历原文">
            {resume.raw_content ? (
              <pre className="whitespace-pre-wrap text-gray-700 text-sm leading-relaxed bg-gray-50 p-4 rounded-lg max-h-96 overflow-y-auto">
                {resume.raw_content}
              </pre>
            ) : (
              <Empty description="无简历内容" />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  )
}
