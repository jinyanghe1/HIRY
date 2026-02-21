import {
    DeleteOutlined, EyeOutlined,
    RobotOutlined,
    SearchOutlined, SyncOutlined
} from '@ant-design/icons'
import {
    Button,
    Card,
    Input,
    message,
    Popconfirm,
    Progress,
    Select,
    Space,
    Table, Tag,
    Tooltip
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { resumeApi } from '../api'

const { Option } = Select

interface Resume {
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
  ai_summary: any
  ai_score: number
  status: string
  attachment_filename: string
  created_at: string
}

const statusMap: Record<string, { color: string; text: string }> = {
  new: { color: 'blue', text: '新简历' },
  reviewed: { color: 'cyan', text: '已查看' },
  shortlisted: { color: 'green', text: '入选' },
  rejected: { color: 'red', text: '已拒绝' },
  interview: { color: 'purple', text: '面试中' },
}

export default function Resumes() {
  const navigate = useNavigate()
  const [resumes, setResumes] = useState<Resume[]>([])
  const [loading, setLoading] = useState(false)
  const [fetchLoading, setFetchLoading] = useState(false)
  const [summarizeLoading, setSummarizeLoading] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([])
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 })
  const [filters, setFilters] = useState<any>({ search: '', status: undefined })

  useEffect(() => {
    loadResumes()
  }, [pagination.current, pagination.pageSize, filters])

  const loadResumes = async () => {
    setLoading(true)
    try {
      const res: any = await resumeApi.getList({
        page: pagination.current,
        pageSize: pagination.pageSize,
        ...filters,
      })
      setResumes(res.data)
      setPagination(prev => ({ ...prev, total: res.pagination.total }))
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleFetch = async () => {
    setFetchLoading(true)
    try {
      const res: any = await resumeApi.fetch()
      message.success(res.message)
      loadResumes()
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setFetchLoading(false)
    }
  }

  const handleBatchSummarize = async () => {
    const ids = selectedRowKeys.length > 0 
      ? selectedRowKeys 
      : resumes.filter(r => !r.ai_summary).map(r => r.id)
    
    if (ids.length === 0) {
      message.info('没有需要生成摘要的简历')
      return
    }

    setSummarizeLoading(true)
    try {
      const res: any = await resumeApi.batchSummarize(ids)
      message.success(`完成：${res.data.succeeded.length} 成功，${res.data.failed.length} 失败`)
      loadResumes()
      setSelectedRowKeys([])
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setSummarizeLoading(false)
    }
  }

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await resumeApi.updateStatus(id, status)
      message.success('状态已更新')
      loadResumes()
    } catch (err: any) {
      message.error(err.message)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await resumeApi.delete(id)
      message.success('已删除')
      loadResumes()
    } catch (err: any) {
      message.error(err.message)
    }
  }

  const columns: ColumnsType<Resume> = [
    {
      title: '候选人',
      dataIndex: 'candidate_name',
      width: 140,
      render: (name: string, record) => (
        <div>
          <div className="font-semibold text-gray-800">{name || '未知'}</div>
          <div className="text-xs text-gray-400">{record.email}</div>
        </div>
      ),
    },
    {
      title: '应聘职位',
      dataIndex: 'position',
      width: 160,
      ellipsis: true,
      render: (text) => text || '-',
    },
    {
      title: '工作经验',
      dataIndex: 'experience_years',
      width: 100,
      sorter: true,
      render: (years: number) => years > 0 ? `${years} 年` : '-',
    },
    {
      title: '期望薪资',
      width: 140,
      render: (_, record) => {
        if (record.salary_min || record.salary_max) {
          const min = record.salary_min ? `${(record.salary_min / 1000).toFixed(0)}K` : ''
          const max = record.salary_max ? `${(record.salary_max / 1000).toFixed(0)}K` : ''
          return min && max ? `${min} - ${max}` : min || max
        }
        return '-'
      },
    },
    {
      title: '技能',
      dataIndex: 'skills',
      width: 200,
      render: (skills: string[]) => (
        <div className="flex flex-wrap gap-1">
          {skills.slice(0, 3).map(skill => (
            <Tag key={skill} color="blue" className="text-xs">{skill}</Tag>
          ))}
          {skills.length > 3 && <Tag className="text-xs">+{skills.length - 3}</Tag>}
        </div>
      ),
    },
    {
      title: 'AI 评分',
      dataIndex: 'ai_score',
      width: 110,
      sorter: true,
      render: (score: number) => {
        if (!score) return <span className="text-gray-400">未评估</span>
        const color = score >= 70 ? '#10B981' : score >= 40 ? '#F59E0B' : '#EF4444'
        return (
          <Tooltip title={`AI 综合评分: ${score}/100`}>
            <Progress
              percent={score}
              size="small"
              strokeColor={color}
              format={(p) => `${p}`}
            />
          </Tooltip>
        )
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (status: string) => {
        const s = statusMap[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      },
    },
    {
      title: '操作',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="查看详情">
            <Button
              type="link"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => navigate(`/resumes/${record.id}`)}
            />
          </Tooltip>
          <Select
            size="small"
            value={record.status}
            onChange={(v) => handleStatusChange(record.id, v)}
            style={{ width: 80 }}
            popupMatchSelectWidth={false}
          >
            {Object.entries(statusMap).map(([key, val]) => (
              <Option key={key} value={key}>{val.text}</Option>
            ))}
          </Select>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Card className="rounded-xl shadow-sm mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Input
              placeholder="搜索候选人、职位..."
              prefix={<SearchOutlined />}
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              onPressEnter={() => setPagination(p => ({ ...p, current: 1 }))}
              style={{ width: 250 }}
              allowClear
            />
            <Select
              placeholder="状态筛选"
              value={filters.status}
              onChange={(v) => {
                setFilters({ ...filters, status: v })
                setPagination(p => ({ ...p, current: 1 }))
              }}
              style={{ width: 120 }}
              allowClear
            >
              {Object.entries(statusMap).map(([key, val]) => (
                <Option key={key} value={key}>{val.text}</Option>
              ))}
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button
              icon={<SyncOutlined />}
              onClick={handleFetch}
              loading={fetchLoading}
            >
              抓取邮件
            </Button>
            <Button
              type="primary"
              icon={<RobotOutlined />}
              onClick={handleBatchSummarize}
              loading={summarizeLoading}
            >
              {selectedRowKeys.length > 0 
                ? `AI 分析 (${selectedRowKeys.length})` 
                : 'AI 批量分析'}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="rounded-xl shadow-sm">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={resumes}
          loading={loading}
          scroll={{ x: 1200 }}
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys as string[]),
          }}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 份简历`,
            onChange: (page, pageSize) => setPagination({ current: page, pageSize, total: pagination.total }),
          }}
        />
      </Card>
    </div>
  )
}
