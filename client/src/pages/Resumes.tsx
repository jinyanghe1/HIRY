import {
    DeleteOutlined, DownloadOutlined, EditOutlined, EyeOutlined,
    FilterOutlined,
    InboxOutlined,
    RobotOutlined,
    SearchOutlined, SendOutlined, SwapOutlined, SyncOutlined, UploadOutlined
} from '@ant-design/icons'
import {
    Button,
    Card,
    Col,
    Drawer,
    Form,
    Input,
    InputNumber,
    message,
    Modal,
    Popconfirm,
    Progress,
    Row,
    Select,
    Slider,
    Space,
    Statistic,
    Table,
    Tabs,
    Tag,
    Tooltip,
    Typography,
    Upload
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import type { UploadFile } from 'antd/es/upload/interface'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { resumeApi, jobDescriptionApi } from '../api'
import { APP_ROUTES } from '../routes'

const { Option } = Select
const { Text, Title } = Typography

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
  match_score?: number
  status: string
  department: string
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
  const location = useLocation()
  const [resumes, setResumes] = useState<Resume[]>([])
  const [jds, setJds] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [fetchLoading, setFetchLoading] = useState(false)
  const [summarizeLoading, setSummarizeLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState(false)
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([])
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 })
  
  // 筛选状态
  const [filters, setFilters] = useState<any>(() => {
    const params = new URLSearchParams(location.search)
    return {
      search: params.get('search') || '',
      jdId: params.get('jdId') || undefined,
      status: params.get('status') || undefined,
      minExp: params.get('minExp') ? parseInt(params.get('minExp')!) : undefined,
      maxExp: params.get('maxExp') ? parseInt(params.get('maxExp')!) : undefined,
      minSalary: params.get('minSalary') ? parseInt(params.get('minSalary')!) : undefined,
      maxSalary: params.get('maxSalary') ? parseInt(params.get('maxSalary')!) : undefined,
    }
  })
  const [searchInput, setSearchInput] = useState(filters.search)
  const [sorter, setSorter] = useState<any>({})
  const debounceRef = useRef<ReturnType<typeof setTimeout>>()

  // 加载 JDs
  useEffect(() => {
    jobDescriptionApi.getList({ pageSize: 100 }).then((res: any) => {
      setJds(res.data || [])
    }).catch(console.error)
  }, [])

  // 高级筛选抽屉
  const [advancedFilterOpen, setAdvancedFilterOpen] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<any>({
    minExp: filters.minExp,
    maxExp: filters.maxExp,
    minSalary: filters.minSalary,
    maxSalary: filters.maxSalary,
  })

  // 候选人对比
  const [compareModalOpen, setCompareModalOpen] = useState(false)
  const [compareData, setCompareData] = useState<any>(null)
  const [compareLoading, setCompareLoading] = useState(false)
  
  // 批量分析结果
  const [batchModalOpen, setBatchModalOpen] = useState(false)
  const [batchResults, setBatchResults] = useState<any>(null)

  // 导入
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [importLoading, setImportLoading] = useState(false)
  const [importFormat, setImportFormat] = useState<'structured' | 'pdf'>('structured')
  const [importFileList, setImportFileList] = useState<UploadFile[]>([])
  const [pdfDepartment, setPdfDepartment] = useState('')

  // F23: 编辑基本信息
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editLoading, setEditLoading] = useState(false)
  const [editingResume, setEditingResume] = useState<Resume | null>(null)
  const [editForm] = Form.useForm()

  const handleEditOpen = (record: Resume) => {
    setEditingResume(record)
    editForm.setFieldsValue({
      candidate_name: record.candidate_name,
      email: record.email,
      phone: record.phone,
      position: record.position,
      department: record.department,
      education: record.education,
      experience_years: record.experience_years,
      salary_min: record.salary_min,
      salary_max: record.salary_max,
    })
    setEditModalOpen(true)
  }

  const handleEditSave = async () => {
    try {
      const values = await editForm.validateFields()
      setEditLoading(true)
      const res: any = await resumeApi.updateBasicInfo(editingResume!.id, values)
      const synced = res?.data?.syncedInterviews || 0
      message.success(
        synced > 0
          ? `基本信息已更新，已同步 ${synced} 条面试记录`
          : '基本信息已更新'
      )
      setEditModalOpen(false)
      setEditingResume(null)
      // 局部更新 state，避免丢失分页/筛选
      setResumes(prev =>
        prev.map(r => r.id === editingResume!.id ? { ...r, ...values } : r)
      )
    } catch (err: any) {
      if (err?.errorFields) return // 表单校验失败，antd 已提示
      message.error(err.message || '更新失败')
    } finally {
      setEditLoading(false)
    }
  }

  // 监听 URL 变化同步 filters
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const newFilters = {
      search: params.get('search') || '',
      jdId: params.get('jdId') || undefined,
      status: params.get('status') || undefined,
      minExp: params.get('minExp') ? parseInt(params.get('minExp')!) : undefined,
      maxExp: params.get('maxExp') ? parseInt(params.get('maxExp')!) : undefined,
      minSalary: params.get('minSalary') ? parseInt(params.get('minSalary')!) : undefined,
      maxSalary: params.get('maxSalary') ? parseInt(params.get('maxSalary')!) : undefined,
    }
    
    setFilters((prev: any) => {
      if (JSON.stringify(prev) !== JSON.stringify(newFilters)) {
        setSearchInput(newFilters.search)
        setAdvancedFilters({
          minExp: newFilters.minExp,
          maxExp: newFilters.maxExp,
          minSalary: newFilters.minSalary,
          maxSalary: newFilters.maxSalary,
        })
        return newFilters
      }
      return prev
    })
  }, [location.search])

  const updateFiltersAndUrl = (newFilters: any) => {
    const params = new URLSearchParams()
    Object.entries(newFilters).forEach(([key, val]) => {
      if (val !== undefined && val !== '') params.set(key, String(val))
    })
    
    const newSearch = params.toString()
    if (location.search !== `?${newSearch}`) {
      navigate({ search: newSearch }, { replace: true })
    }
    setFilters(newFilters)
  }

  // debounced search
  const debouncedSearch = useCallback((value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      updateFiltersAndUrl({ ...filters, search: value })
      setPagination(prev => ({ ...prev, current: 1 }))
    }, 300)
  }, [filters, location.search])

  useEffect(() => {
    loadResumes()
  }, [pagination.current, pagination.pageSize, filters, sorter])

  const loadResumes = async () => {
    setLoading(true)
    try {
      const params: any = {
        page: pagination.current,
        pageSize: pagination.pageSize,
        ...filters,
      }
      if (sorter.field) {
        params.sortBy = sorter.field
        params.sortOrder = sorter.order === 'ascend' ? 'asc' : 'desc'
      }
      const res: any = await resumeApi.getList(params)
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
      setBatchResults(res.data)
      setBatchModalOpen(true)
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

  const handleBatchDelete = () => {
    if (selectedRowKeys.length === 0) return

    Modal.confirm({
      title: '确认批量删除？',
      content: `此操作将永久删除选中的 ${selectedRowKeys.length} 份简历，无法恢复。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await resumeApi.batchDelete(selectedRowKeys)
          message.success('批量删除成功')
          setSelectedRowKeys([])
          loadResumes()
        } catch (err: any) {
          message.error(err.message)
        }
      },
    })
  }

  const handleExportExcel = async () => {
    setExportLoading(true)
    try {
      const params: any = { ...filters }
      if (selectedRowKeys.length > 0) params.ids = selectedRowKeys.join(',')
      const res: any = await resumeApi.exportExcel(params)
      const blob = new Blob([res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `HIRY_Resumes_${new Date().toISOString().slice(0, 10)}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
      message.success(`已导出 ${selectedRowKeys.length > 0 ? selectedRowKeys.length : pagination.total} 份简历`)
    } catch (err: any) {
      message.error('导出失败: ' + err.message)
    } finally {
      setExportLoading(false)
    }
  }

  const handleSendEmail = () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要发送邮件的候选人')
      return
    }
    
    // 获取选中的候选人信息
    const selectedResumes = resumes.filter(r => selectedRowKeys.includes(r.id!))
    const recipients = selectedResumes.map(r => ({
      name: r.candidate_name,
      email: r.email,
      context: {
        ...r
      },
    }))
    
    navigate(APP_ROUTES.EMAIL_SEND, { state: { recipients } })
  }

  const handleCompare = async () => {
    if (selectedRowKeys.length < 2) {
      message.warning('请至少选择 2 位候选人进行对比')
      return
    }
    if (selectedRowKeys.length > 5) {
      message.warning('最多选择 5 位候选人进行对比')
      return
    }
    setCompareLoading(true)
    try {
      const res: any = await resumeApi.compare(selectedRowKeys)
      setCompareData(res.data)
      setCompareModalOpen(true)
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setCompareLoading(false)
    }
  }

  const handleImportSubmit = async () => {
    const files = importFileList
      .map((f) => f.originFileObj)
      .filter(Boolean) as File[]

    if (files.length === 0) {
      message.warning('请先选择文件')
      return
    }

    const hide = message.loading(importFormat === 'pdf' ? '正在上传 PDF...' : '正在导入...', 0)
    setImportLoading(true)
    try {
      if (importFormat === 'pdf') {
        if (import.meta.env.DEV) {
          console.log('[Batch PDF Debug] Uploading files:', {
            count: files.length,
            names: files.map(f => f.name),
            department: pdfDepartment,
          })
        }
        const res: any = await resumeApi.batchUploadPdf(files, pdfDepartment)
        const jobId = res?.data?.jobId ? `，任务ID: ${res.data.jobId}` : ''
        message.success(`${res.message || 'PDF 批处理任务已创建'}${jobId}`)
      } else {
        let successCount = 0
        let failedCount = 0

        for (const file of files) {
          try {
            await resumeApi.import(file)
            successCount++
          } catch {
            failedCount++
          }
        }

        if (failedCount === 0) {
          message.success(`导入完成：${successCount} 个文件成功`)
        } else {
          message.warning(`导入完成：${successCount} 成功，${failedCount} 失败`)
        }
      }

      hide()
      setImportModalOpen(false)
      setImportFileList([])
      setImportFormat('structured')
      setPdfDepartment('')
      loadResumes()
    } catch (err: any) {
      hide()
      message.error('导入失败: ' + err.message)
    } finally {
      setImportLoading(false)
    }
  }

  const applyAdvancedFilters = () => {
    updateFiltersAndUrl({ ...filters, ...advancedFilters })
    setPagination(p => ({ ...p, current: 1 }))
    setAdvancedFilterOpen(false)
  }

  const resetAdvancedFilters = () => {
    const empty = { minExp: undefined, maxExp: undefined, minSalary: undefined, maxSalary: undefined }
    setAdvancedFilters(empty)
    updateFiltersAndUrl({ ...filters, ...empty })
    setPagination(p => ({ ...p, current: 1 }))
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
      title: '地区',
      dataIndex: 'department',
      width: 100,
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
    ...(filters.jdId ? [{
      title: 'JD 匹配度',
      dataIndex: 'match_score',
      width: 110,
      sorter: true,
      render: (score: number) => {
        if (score === undefined || score === null) return '-'
        const color = score >= 70 ? '#10B981' : score >= 40 ? '#F59E0B' : '#EF4444'
        return (
          <Tooltip title={`JD 匹配分数: ${Number(score).toFixed(1)}`}>
            <Progress
              percent={Math.round(score)}
              size="small"
              strokeColor={color}
              format={(p) => `${p}`}
            />
          </Tooltip>
        )
      },
    }] : []),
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
              onClick={() => navigate(APP_ROUTES.RESUME_DETAIL(record.id))}
            />
          </Tooltip>
          <Tooltip title="编辑信息">
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEditOpen(record)}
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
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value)
                debouncedSearch(e.target.value)
              }}
              style={{ width: 250 }}
              allowClear
              onClear={() => {
                setSearchInput('')
                updateFiltersAndUrl({ ...filters, search: '' })
              }}
            />
            <Select
              placeholder="按 JD 筛选匹配"
              value={filters.jdId}
              onChange={(v) => {
                updateFiltersAndUrl({ ...filters, jdId: v })
                setPagination(p => ({ ...p, current: 1 }))
              }}
              style={{ width: 200 }}
              allowClear
              optionFilterProp="children"
              showSearch
              filterOption={(input, option) =>
                (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
              }
            >
              {jds.map((jd: any) => (
                <Option key={jd.id} value={jd.id}>{jd.title}</Option>
              ))}
            </Select>
            <Select
              placeholder="状态筛选"
              value={filters.status}
              onChange={(v) => {
                updateFiltersAndUrl({ ...filters, status: v })
                setPagination(p => ({ ...p, current: 1 }))
              }}
              style={{ width: 120 }}
              allowClear
            >
              {Object.entries(statusMap).map(([key, val]) => (
                <Option key={key} value={key}>{val.text}</Option>
              ))}
            </Select>
            <Tooltip title="高级筛选">
              <Button
                icon={<FilterOutlined />}
                onClick={() => setAdvancedFilterOpen(true)}
              >
                筛选
              </Button>
            </Tooltip>
          </div>
          <div className="flex items-center gap-2">
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={handleBatchDelete}
              disabled={selectedRowKeys.length === 0}
            >
              删除 {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ''}
            </Button>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExportExcel}
              loading={exportLoading}
            >
              导出
            </Button>
            <Button
              icon={<UploadOutlined />}
              onClick={() => setImportModalOpen(true)}
            >
              导入
            </Button>
            <Button
              icon={<SendOutlined />}
              onClick={handleSendEmail}
              disabled={selectedRowKeys.length === 0}
            >
              发送邮件 {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ''}
            </Button>
            <Tooltip title={selectedRowKeys.length < 2 ? '请选择 2-5 位候选人进行对比' : '对比选中候选人'}>
              <Button
                icon={<SwapOutlined />}
                onClick={handleCompare}
                loading={compareLoading}
                disabled={selectedRowKeys.length < 2}
              >
                对比 {selectedRowKeys.length >= 2 ? `(${selectedRowKeys.length})` : ''}
              </Button>
            </Tooltip>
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
          onChange={(pagination, filters, sorter: any) => {
            setSorter(sorter)
          }}
        />
      </Card>

      {/* 高级筛选抽屉 */}
      <Drawer
        title="高级筛选"
        width={360}
        onClose={() => setAdvancedFilterOpen(false)}
        open={advancedFilterOpen}
        extra={
          <Space>
            <Button onClick={resetAdvancedFilters}>重置</Button>
            <Button type="primary" onClick={applyAdvancedFilters}>确定</Button>
          </Space>
        }
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <div>
            <Text strong>工作经验 (年)</Text>
            <Slider
              range
              min={0}
              max={20}
              value={[advancedFilters.minExp || 0, advancedFilters.maxExp || 20]}
              onChange={([min, max]) => setAdvancedFilters({ ...advancedFilters, minExp: min, maxExp: max })}
              marks={{ 0: '0', 5: '5', 10: '10', 20: '20+' }}
            />
          </div>
          <div>
            <Text strong>薪资范围 (元/月)</Text>
            <Row gutter={8} align="middle" style={{ marginTop: 8 }}>
              <Col span={10}>
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="最低"
                  value={advancedFilters.minSalary}
                  onChange={(v) => setAdvancedFilters({ ...advancedFilters, minSalary: v })}
                />
              </Col>
              <Col span={4} style={{ textAlign: 'center' }}>至</Col>
              <Col span={10}>
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="最高"
                  value={advancedFilters.maxSalary}
                  onChange={(v) => setAdvancedFilters({ ...advancedFilters, maxSalary: v })}
                />
              </Col>
            </Row>
          </div>
        </Space>
      </Drawer>

      {/* 导入弹窗 */}
      <Modal
        title="导入候选人"
        open={importModalOpen}
        onCancel={() => {
          setImportModalOpen(false)
          setImportFileList([])
          setImportFormat('structured')
          setPdfDepartment('')
        }}
        onOk={handleImportSubmit}
        okText="开始导入"
        confirmLoading={importLoading}
      >
        <Tabs
          activeKey={importFormat}
          onChange={(key) => {
            setImportFormat(key as 'structured' | 'pdf')
            setImportFileList([])
          }}
          items={[
            {
              key: 'structured',
              label: 'CSV / Excel / JSON',
              children: (
                <>
                  <div className="text-gray-500 text-sm mb-3">
                    支持 `.csv`、`.xlsx`、`.xls`、`.json`。可选择单个文件导入。
                  </div>
                  <Upload.Dragger
                    accept=".csv,.xlsx,.xls,.json"
                    multiple={false}
                    fileList={importFileList}
                    beforeUpload={() => false}
                    onChange={({ fileList }) => setImportFileList(fileList)}
                  >
                    <p className="ant-upload-drag-icon">
                      <InboxOutlined />
                    </p>
                    <p className="ant-upload-text">点击或拖拽文件到此区域</p>
                  </Upload.Dragger>
                </>
              ),
            },
            {
              key: 'pdf',
              label: 'PDF（多选）',
              children: (
                <>
                  <div className="text-gray-500 text-sm mb-3">
                    支持 `.pdf`，可多选批量上传，提交后调用 `/api/resumes/batch-upload-pdf`。
                  </div>
                  <div className="mb-3">
                    <Text strong>部门（可选）</Text>
                    <Select
                      value={pdfDepartment}
                      onChange={setPdfDepartment}
                      style={{ width: '100%', marginTop: 8 }}
                      showSearch
                      placeholder="选择或搜索地区"
                      optionFilterProp="children"
                      filterOption={(input, option) =>
                        (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
                      }
                    >
                      <Option value="">未指定</Option>
                      <Option value="中国大陆">中国大陆</Option>
                      <Option value="香港">香港</Option>
                      <Option value="台湾">台湾</Option>
                      <Option value="新加坡">新加坡</Option>
                      <Option value="越南">越南</Option>
                      <Option value="马来西亚">马来西亚</Option>
                      <Option value="泰国">泰国</Option>
                      <Option value="印度尼西亚">印度尼西亚</Option>
                      <Option value="菲律宾">菲律宾</Option>
                      <Option value="日本">日本</Option>
                      <Option value="韩国">韩国</Option>
                    </Select>
                  </div>
                  <Upload.Dragger
                    accept=".pdf"
                    multiple
                    fileList={importFileList}
                    beforeUpload={() => false}
                    onChange={({ fileList }) => setImportFileList(fileList)}
                  >
                    <p className="ant-upload-drag-icon">
                      <InboxOutlined />
                    </p>
                    <p className="ant-upload-text">点击或拖拽 PDF 文件到此区域</p>
                  </Upload.Dragger>
                </>
              ),
            },
          ]}
        />
      </Modal>

      {/* 候选人对比弹窗 */}
      <Modal
        title="候选人对比"
        open={compareModalOpen}
        onCancel={() => { setCompareModalOpen(false); setCompareData(null) }}
        width={1000}
        footer={null}
      >
        {compareData && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50">
                  <th className="border p-2 text-left">维度</th>
                  {compareData.candidates.map((c: any) => (
                    <th key={c.id} className="border p-2 text-center">
                      {c.candidate_name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border p-2 font-medium">评分</td>
                  {compareData.candidates.map((c: any) => (
                    <td key={c.id} className="border p-2 text-center">
                      <Progress percent={c.ai_score} size="small" strokeColor={c.ai_score >= 70 ? '#10B981' : '#F59E0B'} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="border p-2 font-medium">工作年限</td>
                  {compareData.candidates.map((c: any) => (
                    <td key={c.id} className="border p-2 text-center">{c.experience_years} 年</td>
                  ))}
                </tr>
                <tr>
                  <td className="border p-2 font-medium">技能矩阵</td>
                  {compareData.candidates.map((c: any) => (
                    <td key={c.id} className="border p-2">
                      <div className="flex flex-wrap gap-1">
                        {c.skills.map((s: string) => (
                          <Tag key={s} color="blue" className="text-xs">{s}</Tag>
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* AI 批量分析结果弹窗 */}
      <Modal
        title={<><RobotOutlined className="mr-2" />AI 批量分析结果</>}
        open={batchModalOpen}
        onCancel={() => { setBatchModalOpen(false); setBatchResults(null) }}
        width={800}
        footer={null}
      >
        {batchResults && (
          <div className="space-y-4">
            <div className="flex gap-4">
              <Card size="small" className="flex-1 bg-green-50">
                <Statistic title="分析成功" value={batchResults.succeeded.length} valueStyle={{ color: '#10B981' }} />
              </Card>
              <Card size="small" className="flex-1 bg-red-50">
                <Statistic title="分析失败" value={batchResults.failed.length} valueStyle={{ color: '#EF4444' }} />
              </Card>
            </div>

            {batchResults.succeeded.length > 0 && (
              <div className="space-y-2">
                <Title level={5}>成功列表</Title>
                {batchResults.succeeded.map((item: any) => {
                  const candidate = resumes.find(r => r.id === item.id)
                  return (
                    <Card key={item.id} size="small">
                      <div className="flex justify-between items-center">
                        <Space direction="vertical" size={0}>
                          <Text strong>{candidate?.candidate_name || '未知候选人'}</Text>
                          <Text type="secondary" className="text-xs">{item.ai_summary?.summary || '无摘要'}</Text>
                        </Space>
                        <Tag color={item.ai_score >= 70 ? 'green' : 'orange'}>{item.ai_score} 分</Tag>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}

            {batchResults.failed.length > 0 && (
              <div className="space-y-2">
                <Title level={5} type="danger">失败列表</Title>
                {batchResults.failed.map((item: any) => (
                  <Card key={item.id} size="small" className="border-red-100">
                    <Text strong>{resumes.find(r => r.id === item.id)?.candidate_name || item.id}</Text>
                    <div className="text-xs text-red-500">{item.error}</div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* F23: 编辑基本信息弹窗 */}
      <Modal
        title={<><EditOutlined className="mr-2" />编辑基本信息</>}
        open={editModalOpen}
        onCancel={() => { setEditModalOpen(false); setEditingResume(null) }}
        onOk={handleEditSave}
        okText="保存"
        confirmLoading={editLoading}
        width={640}
        destroyOnClose
      >
        <Form form={editForm} layout="vertical" className="mt-4">
          <Title level={5} style={{ marginBottom: 16 }}>基础信息</Title>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="candidate_name"
                label="姓名"
                rules={[
                  { required: true, message: '请输入姓名' },
                  { whitespace: true, message: '姓名不能为纯空格' },
                ]}
              >
                <Input placeholder="候选人姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱"
                rules={[
                  { type: 'email', message: '请输入合法的邮箱地址' },
                ]}
              >
                <Input placeholder="邮箱地址" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="phone" label="电话">
                <Input placeholder="联系电话" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="education" label="学历">
                <Input placeholder="最高学历" />
              </Form.Item>
            </Col>
          </Row>

          <Title level={5} style={{ marginBottom: 16 }}>岗位与薪资</Title>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="position" label="应聘职位">
                <Input placeholder="应聘职位" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="department" label="地区/部门">
                <Input placeholder="地区或部门" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="experience_years"
                label="工作年限"
                rules={[{ type: 'number', min: 0, message: '不能为负数' }]}
              >
                <InputNumber style={{ width: '100%' }} min={0} step={0.5} placeholder="年" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="salary_min"
                label="最低薪资"
                rules={[{ type: 'number', min: 0, message: '不能为负数' }]}
              >
                <InputNumber style={{ width: '100%' }} min={0} step={1000} placeholder="元/月" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="salary_max"
                label="最高薪资"
                dependencies={['salary_min']}
                rules={[
                  { type: 'number', min: 0, message: '不能为负数' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const min = getFieldValue('salary_min')
                      if (value != null && min != null && value < min) {
                        return Promise.reject(new Error('不能小于最低薪资'))
                      }
                      return Promise.resolve()
                    },
                  }),
                ]}
              >
                <InputNumber style={{ width: '100%' }} min={0} step={1000} placeholder="元/月" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  )
}
