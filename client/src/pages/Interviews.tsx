import {
    AudioOutlined, CheckCircleOutlined,
    DeleteOutlined,
    PlusOutlined, SendOutlined, VideoCameraOutlined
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
    Popconfirm,
    Select,
    Space,
    Table, Tag,
    Tooltip,
    Upload
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { interviewApi, resumeApi, transcriptionApi } from '../api'
import { APP_ROUTES } from '../routes'

const { TextArea } = Input
const { Option } = Select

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
  notes: string
  position: string
  ai_score: number
  created_at: string
}

const statusMap: Record<string, { color: string; text: string }> = {
  scheduled: { color: 'blue', text: '已安排' },
  invite_sent: { color: 'cyan', text: '已发邀请' },
  confirmed: { color: 'green', text: '已确认' },
  completed: { color: 'purple', text: '已完成' },
  cancelled: { color: 'red', text: '已取消' },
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
  const [form] = Form.useForm()
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 })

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

  const columns: ColumnsType<Interview> = [
    {
      title: '候选人',
      dataIndex: 'candidate_name',
      width: 130,
      render: (name, record) => (
        <div>
          <div className="font-semibold">{name}</div>
          <div className="text-xs text-gray-400">{record.candidate_email}</div>
        </div>
      ),
    },
    {
      title: '职位',
      dataIndex: 'position',
      width: 140,
      ellipsis: true,
      render: (text) => text || '-',
    },
    {
      title: '面试时间',
      dataIndex: 'scheduled_at',
      width: 170,
      render: (time) => dayjs(time).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '时长',
      dataIndex: 'duration_minutes',
      width: 80,
      render: (min) => `${min} 分钟`,
    },
    {
      title: 'Zoom',
      width: 100,
      render: (_, record) => record.zoom_join_url ? (
        <Tooltip title="点击打开 Zoom">
          <Button
            type="link"
            size="small"
            icon={<VideoCameraOutlined />}
            href={record.zoom_start_url || record.zoom_join_url}
            target="_blank"
          >
            进入
          </Button>
        </Tooltip>
      ) : (
        <span className="text-gray-400">未创建</span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status) => {
        const s = statusMap[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      },
    },
    {
      title: '操作',
      width: 220,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small" wrap>
          {record.status === 'scheduled' && (
            <Button
              type="primary"
              size="small"
              icon={<SendOutlined />}
              onClick={() => handleSendInvite(record.id)}
            >
              发送邀请
            </Button>
          )}
          {['scheduled', 'invite_sent', 'confirmed'].includes(record.status) && (
            <Button
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleComplete(record.id)}
            >
              完成
            </Button>
          )}
          {record.status !== 'invite_sent' && (
            <Button
              size="small"
              icon={<SendOutlined />}
              onClick={() => {
                navigate(APP_ROUTES.EMAIL_SEND, {
                  state: {
                    prefilledData: {
                      recipient_name: record.candidate_name,
                      recipient_email: record.candidate_email,
                      candidate_position: record.position,
                      interview_date: dayjs(record.scheduled_at).format('YYYY-MM-DD HH:mm'),
                      interview_duration: record.duration_minutes,
                      zoom_join_url: record.zoom_join_url,
                    },
                  },
                });
              }}
            >
              发送邮件
            </Button>
          )}
          {record.status === 'completed' && (
            <Button
              size="small"
              icon={<AudioOutlined />}
              onClick={() => {
                setSelectedInterview(record.id)
                setUploadModalVisible(true)
              }}
            >
              上传录音
            </Button>
          )}
          <Popconfirm title="确定取消此面试？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Card className="rounded-xl shadow-sm mb-4">
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold">🎥 面试管理</div>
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
        </div>
      </Card>

      <Card className="rounded-xl shadow-sm">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={interviews}
          loading={loading}
          scroll={{ x: 1100 }}
          pagination={{
            ...pagination,
            showTotal: (total) => `共 ${total} 场面试`,
            onChange: (page) => setPagination(p => ({ ...p, current: page })),
          }}
        />
      </Card>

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

    </div>
  )
}
