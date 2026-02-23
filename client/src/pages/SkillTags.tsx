import {
    DeleteOutlined,
    EditOutlined,
    PlusOutlined,
    SyncOutlined
} from '@ant-design/icons'
import {
    Badge,
    Button,
    Card,
    Col,
    Form,
    Input,
    InputNumber,
    message,
    Modal,
    Popconfirm,
    Row,
    Select,
    Space,
    Table,
    Tag,
    Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { skillTagApi } from '../api'

const { Title, Text } = Typography
const { Option } = Select

interface SkillTag {
  id: number
  name: string
  category: string
  weight: number
  color: string
  resumeCount: number
  created_at: string
}

const colorOptions = [
  { value: 'blue', label: '蓝色' },
  { value: 'green', label: '绿色' },
  { value: 'red', label: '红色' },
  { value: 'orange', label: '橙色' },
  { value: 'purple', label: '紫色' },
  { value: 'cyan', label: '青色' },
  { value: 'magenta', label: '品红' },
  { value: 'gold', label: '金色' },
  { value: 'geekblue', label: '极客蓝' },
  { value: 'volcano', label: '火山色' },
]

export default function SkillTags() {
  const [tags, setTags] = useState<SkillTag[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingTag, setEditingTag] = useState<SkillTag | null>(null)
  const [filterCategory, setFilterCategory] = useState<string | undefined>(undefined)
  const [form] = Form.useForm()

  useEffect(() => {
    loadTags()
  }, [filterCategory])

  const loadTags = async () => {
    setLoading(true)
    try {
      const res: any = await skillTagApi.getAll(filterCategory ? { category: filterCategory } : {})
      setTags(res.data?.tags || [])
      setCategories(res.data?.categories || [])
    } catch (err: any) {
      message.error('加载失败')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async () => {
    try {
      const values = await form.validateFields()
      if (editingTag) {
        await skillTagApi.update(editingTag.id, values)
        message.success('标签更新成功')
      } else {
        await skillTagApi.create(values)
        message.success('标签创建成功')
      }
      setModalOpen(false)
      form.resetFields()
      setEditingTag(null)
      loadTags()
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const handleEdit = (tag: SkillTag) => {
    setEditingTag(tag)
    form.setFieldsValue({
      name: tag.name,
      category: tag.category,
      weight: tag.weight,
      color: tag.color,
    })
    setModalOpen(true)
  }

  const handleDelete = async (id: number) => {
    try {
      await skillTagApi.delete(id)
      message.success('已删除')
      loadTags()
    } catch (err: any) {
      message.error(err.message)
    }
  }

  const handleExtract = async () => {
    try {
      const res: any = await skillTagApi.extract()
      message.success(res.message || '提取完成')
      loadTags()
    } catch (err: any) {
      message.error(err.message)
    }
  }

  // 按分类分组统计
  const categoryStats = tags.reduce<Record<string, number>>((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + 1
    return acc
  }, {})

  const columns: ColumnsType<SkillTag> = [
    {
      title: '技能名称',
      dataIndex: 'name',
      render: (name, record) => (
        <Tag color={record.color} className="text-sm">
          {name}
        </Tag>
      ),
    },
    {
      title: '分类',
      dataIndex: 'category',
      filters: categories.map(c => ({ text: c, value: c })),
      onFilter: (value, record) => record.category === value,
      render: (cat) => <Text type="secondary">{cat}</Text>,
    },
    {
      title: '权重',
      dataIndex: 'weight',
      sorter: (a, b) => a.weight - b.weight,
      render: (w) => (
        <Space>
          {Array.from({ length: w }, (_, i) => (
            <span key={i} className="text-yellow-500">★</span>
          ))}
          {Array.from({ length: 5 - w }, (_, i) => (
            <span key={i} className="text-gray-300">☆</span>
          ))}
        </Space>
      ),
    },
    {
      title: '关联简历数',
      dataIndex: 'resumeCount',
      sorter: (a, b) => a.resumeCount - b.resumeCount,
      render: (count) => (
        <Badge count={count} showZero overflowCount={999} style={{ backgroundColor: count > 0 ? '#4F46E5' : '#d9d9d9' }} />
      ),
    },
    {
      title: '操作',
      width: 120,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)} />
          <Popconfirm title="确认删除?" onConfirm={() => handleDelete(record.id)} okText="删除" cancelText="取消">
            <Button type="link" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <Title level={4} style={{ margin: 0 }}>🏷️ 技能标签管理</Title>
        <Space>
          <Button icon={<SyncOutlined />} onClick={handleExtract}>
            从简历提取
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditingTag(null); form.resetFields(); setModalOpen(true) }}>
            新建标签
          </Button>
        </Space>
      </div>

      {/* 分类统计卡片 */}
      <Row gutter={[12, 12]} className="mb-4">
        <Col>
          <Card
            size="small"
            hoverable
            className={`rounded-lg cursor-pointer ${!filterCategory ? 'border-indigo-500 bg-indigo-50' : ''}`}
            onClick={() => setFilterCategory(undefined)}
          >
            <div className="text-center px-2">
              <div className="font-bold text-lg text-indigo-600">{tags.length}</div>
              <div className="text-xs text-gray-500">全部</div>
            </div>
          </Card>
        </Col>
        {Object.entries(categoryStats).map(([cat, count]) => (
          <Col key={cat}>
            <Card
              size="small"
              hoverable
              className={`rounded-lg cursor-pointer ${filterCategory === cat ? 'border-indigo-500 bg-indigo-50' : ''}`}
              onClick={() => setFilterCategory(filterCategory === cat ? undefined : cat)}
            >
              <div className="text-center px-2">
                <div className="font-bold text-lg">{count}</div>
                <div className="text-xs text-gray-500">{cat}</div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card className="rounded-xl shadow-sm">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={tags}
          loading={loading}
          pagination={{ pageSize: 20, showTotal: (t) => `共 ${t} 个标签` }}
          size="middle"
        />
      </Card>

      <Modal
        title={editingTag ? '编辑标签' : '新建标签'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditingTag(null); form.resetFields() }}
        onOk={handleCreate}
        okText={editingTag ? '更新' : '创建'}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="标签名称" rules={[{ required: true, message: '请输入标签名称' }]}>
            <Input placeholder="例如: React, Python, 项目管理" />
          </Form.Item>
          <Form.Item name="category" label="分类" initialValue="通用">
            <Select>
              <Option value="通用">通用</Option>
              <Option value="前端">前端</Option>
              <Option value="后端">后端</Option>
              <Option value="数据库">数据库</Option>
              <Option value="DevOps">DevOps</Option>
              <Option value="AI/ML">AI/ML</Option>
              <Option value="设计">设计</Option>
              <Option value="管理">管理</Option>
              <Option value="语言">语言</Option>
            </Select>
          </Form.Item>
          <Form.Item name="weight" label="权重 (1-5)" initialValue={1}>
            <InputNumber min={1} max={5} className="w-full" />
          </Form.Item>
          <Form.Item name="color" label="标签颜色" initialValue="blue">
            <Select>
              {colorOptions.map(opt => (
                <Option key={opt.value} value={opt.value}>
                  <Tag color={opt.value}>{opt.label}</Tag>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
