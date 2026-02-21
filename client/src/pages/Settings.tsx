import {
    CheckCircleOutlined, CloseCircleOutlined,
    MailOutlined,
    RobotOutlined,
    ThunderboltOutlined,
    VideoCameraOutlined
} from '@ant-design/icons'
import {
    Alert,
    Button,
    Card,
    Col,
    Form, Input, InputNumber,
    message,
    Row,
    Space,
    Switch,
    Tag,
    Typography
} from 'antd'
import { useEffect, useState } from 'react'
import { configApi } from '../api'
import { useAppStore } from '../store'

const { Title, Text, Paragraph } = Typography

export default function Settings() {
  const [emailForm] = Form.useForm()
  const [zoomForm] = Form.useForm()
  const [openaiForm] = Form.useForm()
  const [loading, setLoading] = useState(true)
  const [emailTesting, setEmailTesting] = useState(false)
  const [zoomTesting, setZoomTesting] = useState(false)
  const [emailStatus, setEmailStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [zoomStatus, setZoomStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const { setConfigStatus } = useAppStore()

  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
    try {
      const res: any = await configApi.getAll()
      const data = res.data || {}

      if (data.email) {
        emailForm.setFieldsValue(data.email)
      }
      if (data.zoom) {
        zoomForm.setFieldsValue(data.zoom)
      }
      if (data.openai) {
        openaiForm.setFieldsValue(data.openai)
      }

      setConfigStatus(!!data.email, !!data.zoom, !!data.openai)
    } catch (err: any) {
      message.error('加载配置失败: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const saveEmail = async () => {
    try {
      const values = await emailForm.validateFields()
      await configApi.updateEmail(values)
      message.success('邮箱配置已保存')
      setConfigStatus(true, useAppStore.getState().hasZoomConfig, useAppStore.getState().hasOpenAIConfig)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const testEmail = async () => {
    setEmailTesting(true)
    try {
      const res: any = await configApi.testEmail()
      if (res.success) {
        setEmailStatus('success')
        message.success(res.message)
      } else {
        setEmailStatus('error')
        message.error(res.message)
      }
    } catch (err: any) {
      setEmailStatus('error')
      message.error(err.message)
    } finally {
      setEmailTesting(false)
    }
  }

  const saveZoom = async () => {
    try {
      const values = await zoomForm.validateFields()
      await configApi.updateZoom(values)
      message.success('Zoom 配置已保存')
      setConfigStatus(useAppStore.getState().hasEmailConfig, true, useAppStore.getState().hasOpenAIConfig)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const testZoom = async () => {
    setZoomTesting(true)
    try {
      const res: any = await configApi.testZoom()
      if (res.success) {
        setZoomStatus('success')
        message.success(res.message)
      } else {
        setZoomStatus('error')
        message.error(res.message)
      }
    } catch (err: any) {
      setZoomStatus('error')
      message.error(err.message)
    } finally {
      setZoomTesting(false)
    }
  }

  const saveOpenAI = async () => {
    try {
      const values = await openaiForm.validateFields()
      await configApi.updateOpenAI(values)
      message.success('OpenAI 配置已保存')
      setConfigStatus(useAppStore.getState().hasEmailConfig, useAppStore.getState().hasZoomConfig, true)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <Title level={4} style={{ marginBottom: 24 }}>⚙️ 系统设置</Title>

      <Alert
        message="开箱即用"
        description="只需配置以下三项，HIRY 即可自动开始工作：抓取邮件 → AI分析简历 → 安排面试 → 语音转写。"
        type="info"
        showIcon
        icon={<ThunderboltOutlined />}
        className="mb-6 rounded-lg"
      />

      {/* 邮箱配置 */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title={
          <Space>
            <MailOutlined style={{ color: '#4F46E5' }} />
            <span>邮箱配置</span>
            {emailStatus === 'success' && <Tag color="success" icon={<CheckCircleOutlined />}>已连接</Tag>}
            {emailStatus === 'error' && <Tag color="error" icon={<CloseCircleOutlined />}>连接失败</Tag>}
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          配置您的工作邮箱，HIRY 将自动抓取求职邮件并解析简历附件。
        </Paragraph>
        <Form form={emailForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Title level={5}>收件服务器 (IMAP)</Title>
              <Form.Item name="imapHost" label="IMAP 服务器" rules={[{ required: true }]}>
                <Input placeholder="如 imap.gmail.com" />
              </Form.Item>
              <Form.Item name="imapPort" label="端口" initialValue={993}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="imapUser" label="用户名/邮箱" rules={[{ required: true }]}>
                <Input placeholder="your@email.com" />
              </Form.Item>
              <Form.Item name="imapPassword" label="密码/应用密码" rules={[{ required: true }]}>
                <Input.Password placeholder="IMAP 密码" />
              </Form.Item>
              <Form.Item name="imapTls" label="启用 TLS" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Title level={5}>发件服务器 (SMTP)</Title>
              <Form.Item name="smtpHost" label="SMTP 服务器">
                <Input placeholder="如 smtp.gmail.com（留空则同 IMAP）" />
              </Form.Item>
              <Form.Item name="smtpPort" label="端口" initialValue={587}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="smtpUser" label="用户名/邮箱">
                <Input placeholder="留空则同 IMAP" />
              </Form.Item>
              <Form.Item name="smtpPassword" label="密码">
                <Input.Password placeholder="留空则同 IMAP" />
              </Form.Item>
              <Form.Item name="smtpTls" label="启用 TLS" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <div className="flex justify-end gap-2 mt-2">
            <Button onClick={testEmail} loading={emailTesting}>
              测试连接
            </Button>
            <Button type="primary" onClick={saveEmail}>
              保存配置
            </Button>
          </div>
        </Form>
      </Card>

      {/* Zoom 配置 */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title={
          <Space>
            <VideoCameraOutlined style={{ color: '#2D8CFF' }} />
            <span>Zoom 配置</span>
            {zoomStatus === 'success' && <Tag color="success" icon={<CheckCircleOutlined />}>已连接</Tag>}
            {zoomStatus === 'error' && <Tag color="error" icon={<CloseCircleOutlined />}>连接失败</Tag>}
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          配置 Zoom Server-to-Server OAuth 应用，HIRY 将自动为每场面试创建 Zoom 会议。
          <a href="https://marketplace.zoom.us/" target="_blank" rel="noreferrer" className="ml-1">
            前往 Zoom Marketplace →
          </a>
        </Paragraph>
        <Form form={zoomForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="accountId" label="Account ID" rules={[{ required: true }]}>
                <Input placeholder="Zoom Account ID" />
              </Form.Item>
              <Form.Item name="clientId" label="Client ID" rules={[{ required: true }]}>
                <Input placeholder="OAuth Client ID" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="clientSecret" label="Client Secret" rules={[{ required: true }]}>
                <Input.Password placeholder="OAuth Client Secret" />
              </Form.Item>
              <Form.Item name="userId" label="User ID" initialValue="me">
                <Input placeholder="邮箱或 'me'" />
              </Form.Item>
            </Col>
          </Row>
          <div className="flex justify-end gap-2 mt-2">
            <Button onClick={testZoom} loading={zoomTesting}>
              测试连接
            </Button>
            <Button type="primary" onClick={saveZoom}>
              保存配置
            </Button>
          </div>
        </Form>
      </Card>

      {/* OpenAI 配置 */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title={
          <Space>
            <RobotOutlined style={{ color: '#10B981' }} />
            <span>OpenAI 配置</span>
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          配置 OpenAI API Key 以启用 AI 简历分析、面试语音转写和纪要生成功能。
        </Paragraph>
        <Form form={openaiForm} layout="vertical">
          <Form.Item name="apiKey" label="API Key" rules={[{ required: true }]}>
            <Input.Password placeholder="sk-..." />
          </Form.Item>
          <Form.Item name="model" label="模型" initialValue="gpt-4o">
            <Input placeholder="gpt-4o" />
          </Form.Item>
          <div className="flex justify-end">
            <Button type="primary" onClick={saveOpenAI}>
              保存配置
            </Button>
          </div>
        </Form>
      </Card>

      {/* 功能说明 */}
      <Card className="rounded-xl shadow-sm" title="📌 功能说明">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-blue-50 rounded-lg">
            <div className="font-semibold mb-1">📧 邮件自动抓取</div>
            <Text type="secondary">每天早上8点自动抓取，也可手动触发</Text>
          </div>
          <div className="p-4 bg-green-50 rounded-lg">
            <div className="font-semibold mb-1">🤖 AI 简历分析</div>
            <Text type="secondary">支持批量并发分析，3份/批，指数退避重试</Text>
          </div>
          <div className="p-4 bg-purple-50 rounded-lg">
            <div className="font-semibold mb-1">🎥 Zoom 自动创建</div>
            <Text type="secondary">创建面试自动生成会议链接，失败不影响面试创建</Text>
          </div>
          <div className="p-4 bg-orange-50 rounded-lg">
            <div className="font-semibold mb-1">🎙️ 语音转写</div>
            <Text type="secondary">Whisper 驱动，上传录音自动转写+生成纪要</Text>
          </div>
        </div>
      </Card>
    </div>
  )
}
