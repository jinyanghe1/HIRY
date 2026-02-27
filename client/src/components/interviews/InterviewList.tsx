import {
    AudioOutlined,
    CheckCircleOutlined,
    DeleteOutlined,
    SendOutlined,
    SortAscendingOutlined,
    SortDescendingOutlined,
    VideoCameraOutlined,
} from '@ant-design/icons'
import {
    Button,
    DatePicker,
    Popconfirm,
    Select,
    Space,
    Table,
    Tag,
    Tooltip,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'

const { RangePicker } = DatePicker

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

const statusMap: Record<string, { color: string; text: string }> = {
  scheduled: { color: 'blue', text: '已安排' },
  invite_sent: { color: 'cyan', text: '已发邀请' },
  confirmed: { color: 'green', text: '已确认' },
  completed: { color: 'purple', text: '已完成' },
  cancelled: { color: 'red', text: '已取消' },
}

type DatePreset = '7days' | 'month' | 'custom'
type SortOrder = 'asc' | 'desc'

interface Props {
  interviews: Interview[]
  loading?: boolean
  selectedRowKeys: string[]
  onSelectedRowKeysChange: (keys: string[]) => void
  pagination: { current: number; pageSize: number; total: number }
  onPaginationChange: (page: number) => void
  onSendInvite: (id: string) => void
  onComplete: (id: string) => void
  onDelete: (id: string) => void
  onUploadAudio: (id: string) => void
  onSendEmail: (record: Interview) => void
  onOpenEvaluation?: (id: string) => void
}

export default function InterviewList({
  interviews,
  loading,
  selectedRowKeys,
  onSelectedRowKeysChange,
  pagination,
  onPaginationChange,
  onSendInvite,
  onComplete,
  onDelete,
  onUploadAudio,
  onSendEmail,
    onOpenEvaluation,
}: Props) {
  const [datePreset, setDatePreset] = useState<DatePreset | null>(null)
  const [customRange, setCustomRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null)
  const [statusFilter, setStatusFilter] = useState<string | null>(null)
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')

  // 前端本地过滤 + 排序
  const filteredInterviews = useMemo(() => {
    let result = [...interviews]

    // 时间范围过滤
    if (datePreset === '7days') {
      const from = dayjs()
      const to = dayjs().add(7, 'day')
      result = result.filter(iv => {
        const d = dayjs(iv.scheduled_at)
        return d.isAfter(from) && d.isBefore(to)
      })
    } else if (datePreset === 'month') {
      const from = dayjs().startOf('month')
      const to = dayjs().endOf('month')
      result = result.filter(iv => {
        const d = dayjs(iv.scheduled_at)
        return d.isAfter(from.subtract(1, 'second')) && d.isBefore(to.add(1, 'second'))
      })
    } else if (datePreset === 'custom' && customRange) {
      const [from, to] = customRange
      result = result.filter(iv => {
        const d = dayjs(iv.scheduled_at)
        return d.isAfter(from.startOf('day').subtract(1, 'second')) && d.isBefore(to.endOf('day').add(1, 'second'))
      })
    }

    // 状态过滤
    if (statusFilter) {
      result = result.filter(iv => iv.status === statusFilter)
    }

    // 排序
    result.sort((a, b) => {
      const diff = dayjs(a.scheduled_at).valueOf() - dayjs(b.scheduled_at).valueOf()
      return sortOrder === 'asc' ? diff : -diff
    })

    return result
  }, [interviews, datePreset, customRange, statusFilter, sortOrder])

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
      render: (_, record) =>
        record.zoom_join_url ? (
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
      width: 140,
      render: (status, record) => {
        const s = statusMap[status] || { color: 'default', text: status }
        return (
          <Space size={4} wrap>
            <Tag color={s.color}>{s.text}</Tag>
            {status !== 'completed' && (
              <Tag color={record.email_sent ? 'green' : 'default'}>
                {record.email_sent ? '已发邮件' : '未发邮件'}
              </Tag>
            )}
          </Space>
        )
      },
    },
    {
      title: '评价',
      width: 120,
      render: (_, record) =>
        record.status === 'completed' && onOpenEvaluation ? (
          <Button
            type="primary"
            size="small"
            ghost
            onClick={() => onOpenEvaluation(record.id)}
          >
            填写评价
          </Button>
        ) : (
          <span className="text-gray-400">-</span>
        ),
    },
    {
      title: '二轮入选',
      width: 100,
      render: (_, record) => (
        <Tag color={record.entered_second_round ? 'green' : 'default'}>
          {record.entered_second_round ? '是' : '否'}
        </Tag>
      ),
    },
    {
      title: '操作',
      width: 220,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small" wrap>
          {record.status === 'scheduled' && (
            <Button type="primary" size="small" icon={<SendOutlined />} onClick={() => onSendInvite(record.id)}>
              发送邀请
            </Button>
          )}
          {['scheduled', 'invite_sent', 'confirmed'].includes(record.status) && (
            <Button size="small" icon={<CheckCircleOutlined />} onClick={() => onComplete(record.id)}>
              完成
            </Button>
          )}
          {record.status !== 'invite_sent' && (
            <Button size="small" icon={<SendOutlined />} onClick={() => onSendEmail(record)}>
              发送邮件
            </Button>
          )}
          {record.status === 'completed' && (
            <Button size="small" icon={<AudioOutlined />} onClick={() => onUploadAudio(record.id)}>
              上传录音
            </Button>
          )}
          <Popconfirm title="确定取消此面试？" onConfirm={() => onDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      {/* 筛选栏 */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Select
          placeholder="时间范围"
          allowClear
          style={{ width: 130 }}
          value={datePreset}
          onChange={(val) => {
            setDatePreset(val)
            if (val !== 'custom') setCustomRange(null)
          }}
          options={[
            { label: '近 7 天', value: '7days' },
            { label: '本月', value: 'month' },
            { label: '自定义', value: 'custom' },
          ]}
        />
        {datePreset === 'custom' && (
          <RangePicker
            value={customRange}
            onChange={(dates) => setCustomRange(dates as [dayjs.Dayjs, dayjs.Dayjs] | null)}
          />
        )}
        <Select
          placeholder="状态"
          allowClear
          style={{ width: 120 }}
          value={statusFilter}
          onChange={setStatusFilter}
          options={Object.entries(statusMap).map(([value, { text }]) => ({ label: text, value }))}
        />
        <Button
          size="small"
          icon={sortOrder === 'asc' ? <SortAscendingOutlined /> : <SortDescendingOutlined />}
          onClick={() => setSortOrder(o => (o === 'asc' ? 'desc' : 'asc'))}
        >
          {sortOrder === 'asc' ? '时间升序' : '时间降序'}
        </Button>
        {(datePreset || statusFilter) && (
          <span className="text-xs text-gray-400">
            筛选结果：{filteredInterviews.length} 条
          </span>
        )}
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={filteredInterviews}
        loading={loading}
        scroll={{ x: 1100 }}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => onSelectedRowKeysChange(keys as string[]),
        }}
        pagination={{
          ...pagination,
          total: datePreset || statusFilter ? filteredInterviews.length : pagination.total,
          showTotal: (total) => `共 ${total} 场面试`,
          onChange: onPaginationChange,
        }}
      />
    </div>
  )
}
