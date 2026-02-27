import {
  CalendarOutlined,
  MailOutlined,
  PlusOutlined, UnorderedListOutlined
} from '@ant-design/icons'
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Segmented,
  Select,
  Space,
  Upload
} from 'antd'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { interviewApi, resumeApi, transcriptionApi } from '../api'
import EvaluationForm from '../components/interviews/EvaluationForm'
import InterviewCalendar from '../components/interviews/InterviewCalendar'
import InterviewCCEmail from '../components/interviews/InterviewCCEmail'
import InterviewList from '../components/interviews/InterviewList'
import { APP_ROUTES } from '../routes'

const { TextArea } = Input

interface Interview {
  id: string
  resume_id: string
  candidate_name: string
  candidate_email: string
  scheduled_at: string
  duration_minutes: number
  zoom_meeting_id: string
  zoom_join_url: string
  zoom_start_url: string
  zoom_passcode: string
  status: string
  email_sent: number
  notes: string
  position: string
  ai_score: number
  created_at: string
  entered_second_round?: number | boolean
}

export default function Interviews() {
  const navigate = useNavigate()
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [uploadModalVisible, setUploadModalVisible] = useState(false)
  const [selectedInterview, setSelectedInterview] = useState<string>('')
  const [creating, setCreating] = useState(false)
  const [resumes, setResumes] = useState<any[]>([])
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([])
  const [form] = Form.useForm()
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 })
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar')
  const [showEvaluationForm, setShowEvaluationForm] = useState(false)
  const [evaluationInterviewId, setEvaluationInterviewId] = useState<string>('')
  const [showCCEmailModal, setShowCCEmailModal] = useState(false)
  const [batchEnterSecondRoundLoading, setBatchEnterSecondRoundLoading] = useState(false)
  const [batchDeleteNonSecondRoundLoading, setBatchDeleteNonSecondRoundLoading] = useState(false)

  useEffect(() => {
    loadInterviews()
  }, [pagination.current, pagination.pageSize])

  const loadInterviews = async () => {
    setLoading(true)
    try {
      const res: any = await interviewApi.getList({
        page: pagination.current,
        pageSize: pagination.pageSize,
      })
      setInterviews(res.data)
      setPagination(prev => ({ ...prev, total: res.pagination.total }))
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const loadResumes = async () => {
    try {
      const [shortlisted, newOnes]: any[] = await Promise.all([
        resumeApi.getList({ pageSize: 100, status: 'shortlisted' }),
        resumeApi.getList({ pageSize: 100, status: 'new' }),
      ])
      setResumes([...shortlisted.data, ...newOnes.data])
    } catch (err: any) {
      message.error('加载候选人列表失败')
    }
  }

  const handleCreate = async () => {
    try {
      const values = await form.validateFields()
      setCreating(true)
      
      const data = {
        resumeId: values.resumeId,
        scheduledAt: values.scheduledAt.toISOString(),
        durationMinutes: values.durationMinutes || 60,
        notes: values.notes || '',
      }

      const res: any = await interviewApi.create(data)
      message.success(res.message)
      if (res.data?.zoomError) {
        message.error(`Zoom 创建失败: ${res.data.zoomError}`)
      }
      setModalVisible(false)
      form.resetFields()
      loadInterviews()
    } catch (err: any) {
      if (err.message) message.error(err.message)
    } finally {
      setCreating(false)
    }
  }

  const handleSendInvite = async (id: string) => {
    try {
      const res: any = await interviewApi.sendInvite(id)
      message.success(res.message)
      loadInterviews()
    } catch (err: any) {
      message.error(err.message)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await interviewApi.delete(id)
      message.success('已取消')
      loadInterviews()
    } catch (err: any) {
      message.error(err.message)
    }
  }

  const handleComplete = async (id: string) => {
    try {
      await interviewApi.update(id, { status: 'completed' })
      message.success('已标记完成')
      loadInterviews()
    } catch (err: any) {
      message.error(err.message)
    }
  }

  const handleUploadAudio = async (file: File) => {
    if (!selectedInterview) return
    try {
      await transcriptionApi.upload(selectedInterview, file)
      message.success('录音已上传，转写任务已启动')
      setUploadModalVisible(false)
    } catch (err: any) {
      message.error(err.message)
    }
  }

  const handleBatchEmail = () => {
    const selected = interviews.filter(i => selectedRowKeys.includes(i.id))
    if (selected.length === 0) {
      message.warning('请先勾选要发送邮件的候选人')
      return
    }

    const recipients = selected.map(i => ({
      email: i.candidate_email,
      name: i.candidate_name,
      resume_id: i.resume_id,
    }))

    navigate(APP_ROUTES.EMAIL_SEND, {
      state: { recipients },
    })
  }

  const handleSendEmail = (record: Interview) => {
    navigate(APP_ROUTES.EMAIL_SEND, {
      state: {
        prefilledData: {
          recipient_name: record.candidate_name,
          recipient_email: record.candidate_email,
          candidate_position: record.position,
          interview_date: dayjs(record.scheduled_at).format('YYYY-MM-DD HH:mm'),
          interview_duration: record.duration_minutes,
          zoom_join_url: record.zoom_join_url,
          resume_id: record.resume_id,
          interview_id: record.id,
        },
      },
    })
  }

  const handleOpenEvaluation = (id: string) => {
    setEvaluationInterviewId(id)
    setShowEvaluationForm(true)
  }

  const handleBatchEnterSecondRound = async () => {
    const completedInterviews = interviews.filter(i => selectedRowKeys.includes(i.id) && i.status === 'completed')
    if (completedInterviews.length === 0) {
      message.warning('请先勾选状态为"已完成"的面试')
      return
    }

    Modal.confirm({
      title: '确认进入二轮',
      content: `确定要将选中的 ${completedInterviews.length} 个面试候选人标记为二轮入选吗？`,
      okText: '确定',
      cancelText: '取消',
      onOk: async () => {
        try {
          setBatchEnterSecondRoundLoading(true)
          const res: any = await interviewApi.batchEnterSecondRound(
            completedInterviews.map(i => i.id)
          )
          message.success(res.message)
          setSelectedRowKeys([])
          loadInterviews()
        } catch (err: any) {
          message.error(err.message)
        } finally {
          setBatchEnterSecondRoundLoading(false)
        }
      },
    })
  }

  const handleBatchDeleteNonSecondRound = async () => {
    Modal.confirm({
      title: '删除未进入二轮的候选人',
      content: '此操作将删除所有状态为"已完成"且未进入二轮的面试记录，关联的简历状态将变更为"已拒绝"。此操作不可撤销，确定继续吗？',
      okText: '确定删除',
      cancelText: '取消',
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          setBatchDeleteNonSecondRoundLoading(true)
          const res: any = await interviewApi.batchDeleteNonSecondRound()
          message.success(`已删除 ${res.deleted_count} 条记录，${res.affected_resumes} 份简历已标记为"已拒绝"`)
          setSelectedRowKeys([])
          loadInterviews()
        } catch (err: any) {
          message.error(err.message)
        } finally {
          setBatchDeleteNonSecondRoundLoading(false)
        }
      },
    })
  }

  const handleOpenCCEmailModal = async () => {
    const selectedInterviews = interviews.filter(i => selectedRowKeys.includes(i.id));
    const secondRoundInterviews = selectedInterviews.filter(i => i.entered_second_round === 1 || i.entered_second_round === true);
    
    if (selectedInterviews.length === 0) {
      message.warning('请先勾选候选人');
      return;
    }

    if (secondRoundInterviews.length === 0) {
      message.warning('所选候选人中没有已进入二轮面试的记录，请先点击"进入二轮"标记');
      return;
    }

    if (secondRoundInterviews.length < selectedInterviews.length) {
      message.info(`已自动过滤 ${selectedInterviews.length - secondRoundInterviews.length} 条未进入二轮的记录`);
    }

    try {
      // 获取候选人详细信息（包含评价）
      const res: any = await interviewApi.getBatchCCInfo(secondRoundInterviews.map(i => i.id))
      const ccInfoList = res.data || []

      // 生成邮件内容
      const candidatesList = ccInfoList.map((c: any) => `
- 姓名：${c.candidate_name}
  邮箱：${c.candidate_email}
  岗位：${c.position}
  部门：${c.department}
  面试时间：${dayjs(c.scheduled_at).format('YYYY-MM-DD HH:mm')}
  评价意见：${c.evaluation_comment || '（暂无评价）'}
  评分：${c.rating > 0 ? c.rating + ' / 5' : '（暂无评分）'}
`).join('\n')

      const emailContent = `以下求职者已进入二轮面试：

${candidatesList}

---
此邮件由HIRY系统自动生成。`

      const recipients = ccInfoList
        .filter((info: any) => info.candidate_email)
        .map((info: any) => ({
          email: info.candidate_email,
          name: info.candidate_name,
        }))

      // 跳转到邮件中心，预填邮件内容
      navigate(APP_ROUTES.EMAIL_SEND, {
        state: {
          initialTemplate: {
            subject: '以下求职者已进入二轮面试',
            html_content: emailContent,
            template_type: 'general',
            name: 'CC邮件草稿',
          },
          recipients,
        },
      })
    } catch (err: any) {
      message.error(err.message || '获取候选人信息失败')
    }
  };

  return (
    <div>
      <Card className="rounded-xl shadow-sm mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-lg font-semibold">面试管理</div>
            <Segmented
              value={viewMode}
              onChange={(val) => setViewMode(val as 'calendar' | 'list')}
              options={[
                { label: 'Calendar', value: 'calendar', icon: <CalendarOutlined /> },
                { label: 'List', value: 'list', icon: <UnorderedListOutlined /> },
              ]}
            />
            {selectedRowKeys.length > 0 && (
              <span className="text-sm text-gray-400">
                已选 {selectedRowKeys.length} 人
              </span>
            )}
          </div>
          <Space>
            {viewMode === 'list' && selectedRowKeys.length > 0 && (
              <>
                <Button
                  onClick={handleBatchEnterSecondRound}
                  loading={batchEnterSecondRoundLoading}
                >
                  进入二轮
                </Button>
                <Button
                  onClick={handleOpenCCEmailModal}
                >
                  CC邮件
                </Button>
              </>
            )}
            {viewMode === 'list' && (
              <Button
                danger
                onClick={handleBatchDeleteNonSecondRound}
                loading={batchDeleteNonSecondRoundLoading}
              >
                删除未进入二轮
              </Button>
            )}
            {selectedRowKeys.length > 0 && (
              <Button
                icon={<MailOutlined />}
                onClick={handleBatchEmail}
              >
                群发邮件 ({selectedRowKeys.length})
              </Button>
            )}
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                loadResumes()
                setModalVisible(true)
              }}
            >
              安排面试
            </Button>
          </Space>
        </div>
      </Card>

      {viewMode === 'calendar' ? (
        <Card className="rounded-xl shadow-sm">
          <InterviewCalendar
            interviews={interviews}
            loading={loading}
            onSendInvite={handleSendInvite}
            onComplete={handleComplete}
            onDelete={handleDelete}
          />
        </Card>
      ) : (
        <Card className="rounded-xl shadow-sm">
          <InterviewList
            interviews={interviews}
            loading={loading}
            selectedRowKeys={selectedRowKeys}
            onSelectedRowKeysChange={setSelectedRowKeys}
            pagination={pagination}
            onPaginationChange={(page) => setPagination(p => ({ ...p, current: page }))}
            onSendInvite={handleSendInvite}
            onComplete={handleComplete}
            onDelete={handleDelete}
            onUploadAudio={(id) => { setSelectedInterview(id); setUploadModalVisible(true) }}
            onSendEmail={handleSendEmail}
            onOpenEvaluation={handleOpenEvaluation}
          />
        </Card>
      )}

      {/* 创建面试弹窗 */}
      <Modal
        title="安排面试"
        open={modalVisible}
        onOk={handleCreate}
        onCancel={() => setModalVisible(false)}
        confirmLoading={creating}
        okText="创建"
        width={520}
      >
        <Form form={form} layout="vertical" className="mt-4">
          <Form.Item
            name="resumeId"
            label="选择候选人"
            rules={[{ required: true, message: '请选择候选人' }]}
          >
            <Select
              showSearch
              placeholder="搜索候选人..."
              filterOption={(input, option) =>
                (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
              }
              options={resumes.map(r => ({
                value: r.id,
                label: `${r.candidate_name} - ${r.email} ${r.position ? `(${r.position})` : ''}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="scheduledAt"
            label="面试时间"
            rules={[{ required: true, message: '请选择面试时间' }]}
          >
            <DatePicker
              showTime={{ format: 'HH:mm' }}
              format="YYYY-MM-DD HH:mm"
              style={{ width: '100%' }}
              disabledDate={(current) => current && current < dayjs().startOf('day')}
            />
          </Form.Item>
          <Form.Item name="durationMinutes" label="面试时长（分钟）" initialValue={60}>
            <InputNumber min={15} max={240} step={15} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="notes" label="备注">
            <TextArea rows={3} placeholder="面试注意事项..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* 上传录音弹窗 */}
      <Modal
        title="上传面试录音"
        open={uploadModalVisible}
        onCancel={() => setUploadModalVisible(false)}
        footer={null}
      >
        <div className="py-4">
          <Upload.Dragger
            accept=".mp3,.mp4,.wav,.m4a,.webm,.ogg,.flac"
            maxCount={1}
            beforeUpload={(file) => {
              handleUploadAudio(file)
              return false
            }}
          >
            <p className="text-4xl text-gray-300 mb-3">🎙️</p>
            <p className="text-gray-600">点击或拖拽音频文件到此处</p>
            <p className="text-gray-400 text-sm">支持 MP3、WAV、M4A、WebM 等格式，最大 100MB</p>
          </Upload.Dragger>
        </div>
      </Modal>

      {/* 评价表单 */}
      {showEvaluationForm && evaluationInterviewId && (() => {
        const interview = interviews.find(i => i.id === evaluationInterviewId)
        return interview ? (
          <EvaluationForm
            interview_id={interview.id}
            candidate_name={interview.candidate_name}
            candidate_email={interview.candidate_email}
            position={interview.position}
            onClose={() => {
              setShowEvaluationForm(false)
              setEvaluationInterviewId('')
            }}
            onSaveSuccess={() => {
              setShowEvaluationForm(false)
              setEvaluationInterviewId('')
              loadInterviews()
            }}
          />
        ) : null
      })()}

      {/* CC邮件弹窗 */}
      {showCCEmailModal && (
        <InterviewCCEmail
          interview_ids={interviews
            .filter(i => selectedRowKeys.includes(i.id) && (i.entered_second_round === 1 || i.entered_second_round === true))
            .map(i => i.id)}
          onClose={() => setShowCCEmailModal(false)}
          onSendSuccess={() => {
            setShowCCEmailModal(false)
            setSelectedRowKeys([])
            loadInterviews()
          }}
        />
      )}

    </div>
  )
}
