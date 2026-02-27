import {
  AudioOutlined,
  CheckCircleOutlined, CloseCircleOutlined,
  DisconnectOutlined,
  EditOutlined,
  LinkOutlined,
  MailOutlined,
  RobotOutlined,
  ThunderboltOutlined,
  UploadOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons'
import {
  Alert,
  Button,
  Card,
  Col,
  Form, Input, InputNumber,
  Modal,
  Radio,
  Row,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  message
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useEffect, useState } from 'react'
import { configApi, emailTemplateApi } from '../api'
import { APP_ROUTES } from '../routes'
import { useAppStore } from '../store'

const { Title, Text, Paragraph } = Typography

interface EmailTemplateItem {
  id: number
  template_type: 'interview_invite' | 'rejection' | 'offer'
  name: string
  subject: string
  html_content: string
  variables: string[]
  is_active: boolean
  source: 'custom' | 'mock' | 'imported'
  updated_at: string
}

export default function Settings() {
  const [emailForm] = Form.useForm()
  const [zoomForm] = Form.useForm()
  const [deepseekForm] = Form.useForm()
  const [whisperForm] = Form.useForm()
  const [anythingllmForm] = Form.useForm()
  const [templateForm] = Form.useForm()
  const [loading, setLoading] = useState(true)
  const [emailTesting, setEmailTesting] = useState(false)
  const [zoomTesting, setZoomTesting] = useState(false)
  const [anythingllmTesting, setAnythingLLMTesting] = useState(false)
  const [emailStatus, setEmailStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [zoomStatus, setZoomStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [zoomMode, setZoomMode] = useState<'s2s' | 'oauth'>('s2s')
  const [zoomOAuthStatus, setZoomOAuthStatus] = useState<{
    mode: 's2s' | 'oauth' | null
    connected: boolean
    email?: string
    expiresAt?: number
  }>({ mode: null, connected: false })
  const [zoomDisconnecting, setZoomDisconnecting] = useState(false)
  const [templates, setTemplates] = useState<EmailTemplateItem[]>([])
  const [templateLoading, setTemplateLoading] = useState(false)
  const [templateModalOpen, setTemplateModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplateItem | null>(null)
  const { setConfigStatus } = useAppStore()

  const templateTypeLabel: Record<EmailTemplateItem['template_type'], string> = {
    interview_invite: '面试邀请',
    rejection: '拒绝通知',
    offer: 'Offer 通知',
  }

  useEffect(() => {
    loadConfig()
    loadTemplates()
  }, [])

  const loadConfig = async () => {
    try {
      const res: any = await configApi.getAll()
      const data = res.data || {}

      if (data.email) emailForm.setFieldsValue(data.email)
      if (data.zoom) zoomForm.setFieldsValue(data.zoom)
      if (data.zoom_oauth_status) {
        setZoomOAuthStatus(data.zoom_oauth_status)
        if (data.zoom_oauth_status.mode) {
          setZoomMode(data.zoom_oauth_status.mode)
        }
      }
      if (data.zoom_oauth) {
        // OAuth 模式下填充表单
        zoomForm.setFieldsValue({
          clientId: data.zoom_oauth.clientId,
          clientSecret: data.zoom_oauth.clientSecret,
          redirectUri: data.zoom_oauth.redirectUri,
        })
      }
      if (data.deepseek) deepseekForm.setFieldsValue(data.deepseek)
      if (data.whisper) whisperForm.setFieldsValue(data.whisper)
      if (data.anythingllm) anythingllmForm.setFieldsValue(data.anythingllm)

      setConfigStatus(!!data.email, !!data.zoom, !!data.deepseek, !!data.whisper, !!data.anythingllm)
    } catch (err: any) {
      message.error('加载配置失败: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const loadTemplates = async () => {
    setTemplateLoading(true)
    try {
      const res: any = await emailTemplateApi.getList()
      setTemplates(Array.isArray(res.data) ? res.data : [])
    } catch (err: any) {
      message.error('加载邮件模板失败: ' + err.message)
    } finally {
      setTemplateLoading(false)
    }
  }

  const importMockTemplates = async () => {
    try {
      const res: any = await emailTemplateApi.importMock()
      message.success(res.message || '内置模板导入成功')
      loadTemplates()
    } catch (err: any) {
      message.error(err.message || '导入失败')
    }
  }

  const importTemplateJson = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const templates = Array.isArray(parsed) ? parsed : parsed.templates
      if (!Array.isArray(templates) || templates.length === 0) {
        message.error('JSON 文件需为模板数组或包含 templates 字段')
        return false
      }
      const res: any = await emailTemplateApi.import(templates)
      message.success(res.message || '导入成功')
      loadTemplates()
    } catch (err: any) {
      message.error('模板导入失败: ' + (err.message || '文件格式错误'))
    }
    return false
  }

  const openTemplateEditor = (item: EmailTemplateItem) => {
    setEditingTemplate(item)
    templateForm.setFieldsValue({
      name: item.name,
      subject: item.subject,
      htmlContent: item.html_content,
      isActive: item.is_active,
    })
    setTemplateModalOpen(true)
  }

  const saveTemplate = async () => {
    if (!editingTemplate) return
    try {
      const values = await templateForm.validateFields()
      await emailTemplateApi.update(editingTemplate.id, values)
      message.success('模板已保存')
      setTemplateModalOpen(false)
      setEditingTemplate(null)
      templateForm.resetFields()
      loadTemplates()
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const saveEmail = async () => {
    try {
      const values = await emailForm.validateFields()
      await configApi.updateEmail(values)
      message.success('邮箱配置已保存')
      const s = useAppStore.getState()
      setConfigStatus(true, s.hasZoomConfig, s.hasDeepSeekConfig, s.hasWhisperConfig, s.hasAnythingLLMConfig)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const testEmail = async () => {
    setEmailTesting(true)
    try {
      const res: any = await configApi.testEmail()
      if (res.success) { setEmailStatus('success'); message.success(res.message) }
      else { setEmailStatus('error'); message.error(res.message) }
    } catch (err: any) { setEmailStatus('error'); message.error(err.message) }
    finally { setEmailTesting(false) }
  }

  const saveZoom = async () => {
    try {
      const values = await zoomForm.validateFields()
      await configApi.updateZoom({ ...values, mode: zoomMode })
      message.success('Zoom 配置已保存')
      const s = useAppStore.getState()
      setConfigStatus(s.hasEmailConfig, true, s.hasDeepSeekConfig, s.hasWhisperConfig, s.hasAnythingLLMConfig)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const testZoom = async () => {
    setZoomTesting(true)
    try {
      const res: any = await configApi.testZoom()
      if (res.success) { setZoomStatus('success'); message.success(res.message) }
      else { setZoomStatus('error'); message.error(res.message) }
    } catch (err: any) { setZoomStatus('error'); message.error(err.message) }
    finally { setZoomTesting(false) }
  }

  const connectZoomOAuth = async () => {
    try {
      const values = await zoomForm.validateFields(['clientId', 'clientSecret'])

      // ✅ 动态构建 redirectUri（不硬编码）
      const protocol = window.location.protocol; // 'https:' or 'http:'
      const host = window.location.host; // 'localhost:5173' or 'example.com:port'
      const redirectUri = `${protocol}//${host}/settings/zoom/callback`;

      console.log('🔑 Zoom OAuth 配置:', {
        clientId: values.clientId.substring(0, 5) + '***',
        redirectUri,
      });

      // 💾 先保存配置到后端（含 clientId/clientSecret/redirectUri）
      // 回调时服务端直接从 DB 读取，不经过前端传递
      await configApi.updateZoom({
        mode: 'oauth',
        clientId: values.clientId,
        clientSecret: values.clientSecret,
        redirectUri,
      });
      
      message.info('正在重定向到 Zoom 授权页面...');

      // 获取授权 URL（由服务端生成）
      const authUrlRes: any = await configApi.getZoomOAuthUrl({
        clientId: values.clientId,
        redirectUri,
      });

      console.log('✅ 从服务端获取授权 URL:', authUrlRes.data.url);
      
      // 跳转到 Zoom 授权页
      if (authUrlRes.data?.url) {
        window.location.href = authUrlRes.data.url;
      } else {
        message.error('无法获取授权 URL');
      }
    } catch (err: any) {
      console.error('❌ Zoom OAuth 连接失败:', err);
      if (err.message) message.error(err.message);
    }
  }

  const disconnectZoom = async () => {
    setZoomDisconnecting(true)
    try {
      await configApi.disconnectZoom()
      message.success('Zoom 连接已断开')
      setZoomOAuthStatus({ mode: null, connected: false })
      setZoomStatus('idle')
    } catch (err: any) {
      message.error(err.message || '断开失败')
    } finally {
      setZoomDisconnecting(false)
    }
  }

  const saveDeepSeek = async () => {
    try {
      const values = await deepseekForm.validateFields()
      await configApi.updateDeepSeek(values)
      message.success('DeepSeek 配置已保存')
      const s = useAppStore.getState()
      setConfigStatus(s.hasEmailConfig, s.hasZoomConfig, true, s.hasWhisperConfig, s.hasAnythingLLMConfig)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const saveWhisper = async () => {
    try {
      const values = await whisperForm.validateFields()
      await configApi.updateWhisper(values)
      message.success('Whisper 配置已保存')
      const s = useAppStore.getState()
      setConfigStatus(s.hasEmailConfig, s.hasZoomConfig, s.hasDeepSeekConfig, true, s.hasAnythingLLMConfig)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const saveAnythingLLM = async () => {
    try {
      const values = await anythingllmForm.validateFields()
      await configApi.updateAnythingLLM(values)
      message.success('AnythingLLM 配置已保存')
      const s = useAppStore.getState()
      setConfigStatus(s.hasEmailConfig, s.hasZoomConfig, s.hasDeepSeekConfig, s.hasWhisperConfig, true)
    } catch (err: any) {
      if (err.message) message.error(err.message)
    }
  }

  const testAnythingLLM = async () => {
    setAnythingLLMTesting(true)
    try {
      const res: any = await configApi.testAnythingLLM()
      if (res.success) { message.success(res.message) }
      else { message.error(res.message) }
    } catch (err: any) {
      message.error(err.message)
    } finally {
      setAnythingLLMTesting(false)
    }
  }

  const templateColumns: ColumnsType<EmailTemplateItem> = [
    {
      title: '模板类型',
      dataIndex: 'template_type',
      width: 120,
      render: (type: EmailTemplateItem['template_type']) => <Tag>{templateTypeLabel[type]}</Tag>,
    },
    {
      title: '模板名称',
      dataIndex: 'name',
      width: 170,
    },
    {
      title: '主题',
      dataIndex: 'subject',
      ellipsis: true,
      render: (subject: string) => <Text>{subject}</Text>,
    },
    {
      title: '来源',
      dataIndex: 'source',
      width: 90,
      render: (source: EmailTemplateItem['source']) => {
        const map: Record<EmailTemplateItem['source'], { color: string; text: string }> = {
          custom: { color: 'blue', text: '自定义' },
          mock: { color: 'purple', text: 'Mock' },
          imported: { color: 'cyan', text: '导入' },
        }
        const item = map[source] || { color: 'default', text: source }
        return <Tag color={item.color}>{item.text}</Tag>
      },
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      width: 90,
      render: (active: boolean) => active ? <Tag color="green">激活</Tag> : <Tag>未激活</Tag>,
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      width: 180,
      render: (time: string) => new Date(time).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      width: 90,
      render: (_, record) => (
        <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openTemplateEditor(record)}>
          编辑
        </Button>
      ),
    },
  ]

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
        description="配置以下服务后，HIRY 即可自动工作：抓取邮件 → DeepSeek 分析简历 → Zoom 安排面试 → Whisper 语音转写 → DeepSeek 纪要生成。"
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
            <span>邮箱配置 (收发邮件)</span>
            {emailStatus === 'success' && <Tag color="success" icon={<CheckCircleOutlined />}>已连接</Tag>}
            {emailStatus === 'error' && <Tag color="error" icon={<CloseCircleOutlined />}>连接失败</Tag>}
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          配置您的工作邮箱，HIRY 将自动抓取求职邮件并解析简历附件，同时通过 SMTP 发送面试邀请。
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
              <Form.Item name="smtpPort" label="端口（常见 587/465）" initialValue={587}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="smtpUser" label="用户名/邮箱">
                <Input placeholder="留空则同 IMAP" />
              </Form.Item>
              <Form.Item name="smtpPassword" label="密码">
                <Input.Password placeholder="留空则同 IMAP" />
              </Form.Item>
              <Form.Item name="smtpTls" label="启用 TLS（587=STARTTLS，465=SSL/TLS）" valuePropName="checked" initialValue={true}>
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <div className="flex justify-end gap-2 mt-2">
            <Button onClick={testEmail} loading={emailTesting}>测试连接</Button>
            <Button type="primary" onClick={saveEmail}>保存配置</Button>
          </div>
        </Form>
      </Card>

      {/* Zoom 配置 */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title={
          <Space>
            <VideoCameraOutlined style={{ color: '#2D8CFF' }} />
            <span>Zoom 配置 (面试会议)</span>
            {zoomOAuthStatus.connected && <Tag color="success" icon={<CheckCircleOutlined />}>已连接</Tag>}
            {zoomStatus === 'success' && !zoomOAuthStatus.connected && <Tag color="success" icon={<CheckCircleOutlined />}>已连接</Tag>}
            {zoomStatus === 'error' && <Tag color="error" icon={<CloseCircleOutlined />}>连接失败</Tag>}
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          配置 Zoom 应用以自动创建面试会议。支持两种模式：
          <strong>OAuth 授权</strong>（推荐，一键授权）或 <strong>Server-to-Server</strong>（手动填写凭据）。
          <a href="https://marketplace.zoom.us/" target="_blank" rel="noopener noreferrer" className="ml-1">
            前往 Zoom Marketplace →
          </a>
        </Paragraph>

        <div className="mb-4">
          <Text strong className="mr-3">连接模式：</Text>
          <Radio.Group value={zoomMode} onChange={(e) => setZoomMode(e.target.value)}>
            <Radio.Button value="oauth">OAuth 授权（推荐）</Radio.Button>
            <Radio.Button value="s2s">Server-to-Server</Radio.Button>
          </Radio.Group>
        </div>

        {zoomMode === 'oauth' ? (
          <>
            {/* OAuth 模式 */}
            {zoomOAuthStatus.mode === 'oauth' && zoomOAuthStatus.connected ? (
              <div className="p-4 bg-green-50 rounded-lg mb-4">
                <Space direction="vertical">
                  <Space>
                    <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 18 }} />
                    <Text strong>Zoom 已连接</Text>
                  </Space>
                  {zoomOAuthStatus.email && <Text>账号: {zoomOAuthStatus.email}</Text>}
                  {zoomOAuthStatus.expiresAt && (
                    <Text type="secondary">
                      Token 过期时间: {new Date(zoomOAuthStatus.expiresAt).toLocaleString('zh-CN')}
                      （系统将自动刷新）
                    </Text>
                  )}
                  <Space className="mt-2">
                    <Button onClick={testZoom} loading={zoomTesting}>测试连接</Button>
                    <Button danger icon={<DisconnectOutlined />} onClick={disconnectZoom} loading={zoomDisconnecting}>
                      断开连接
                    </Button>
                  </Space>
                </Space>
              </div>
            ) : (
              <Form form={zoomForm} layout="vertical">
                <Row gutter={16}>
                  <Col span={12}>
                    <Form.Item name="clientId" label="Client ID" rules={[{ required: true, message: '请输入 Client ID' }]}>
                      <Input placeholder="Zoom OAuth App Client ID" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="clientSecret" label="Client Secret" rules={[{ required: true, message: '请输入 Client Secret' }]}>
                      <Input.Password placeholder="Zoom OAuth App Client Secret" />
                    </Form.Item>
                  </Col>
                </Row>
                <Alert
                  type="info"
                  showIcon
                  className="mb-4"
                  message="OAuth 重定向 URI"
                  description={
                    <Text copyable>{`${window.location.origin}${APP_ROUTES.ZOOM_CALLBACK}`}</Text>
                  }
                />
                <div className="flex justify-end">
                  <Button type="primary" icon={<LinkOutlined />} onClick={connectZoomOAuth}>
                    Connect Zoom
                  </Button>
                </div>
              </Form>
            )}
          </>
        ) : (
          <>
            {/* S2S 模式 */}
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
                  <Form.Item name="userId" label="Host Email (User ID)" initialValue="me">
                    <Input placeholder="建议填写主持人邮箱 (如 hr@company.com)" />
                  </Form.Item>
                </Col>
              </Row>
              <div className="flex justify-end gap-2 mt-2">
                <Button onClick={testZoom} loading={zoomTesting}>测试连接</Button>
                <Button type="primary" onClick={saveZoom}>保存配置</Button>
              </div>
            </Form>
          </>
        )}
      </Card>

      {/* DeepSeek 配置 */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title={
          <Space>
            <RobotOutlined style={{ color: '#10B981' }} />
            <span>DeepSeek 配置 (AI 分析 + 纪要生成)</span>
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          配置 DeepSeek API 以启用 AI 简历分析评分和面试纪要文本生成。
          <a href="https://platform.deepseek.com/" target="_blank" rel="noopener noreferrer" className="ml-1">
            获取 API Key →
          </a>
        </Paragraph>
        <Form form={deepseekForm} layout="vertical">
          <Form.Item name="apiKey" label="API Key" rules={[{ required: true }]}>
            <Input.Password placeholder="sk-..." />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="model" label="模型" initialValue="deepseek-chat">
                <Input placeholder="deepseek-chat / deepseek-reasoner" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="baseUrl" label="API 端点" initialValue="https://api.deepseek.com">
                <Input placeholder="https://api.deepseek.com" />
              </Form.Item>
            </Col>
          </Row>
          <div className="flex justify-end">
            <Button type="primary" onClick={saveDeepSeek}>保存配置</Button>
          </div>
        </Form>
      </Card>

      {/* Whisper 配置 */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title={
          <Space>
            <AudioOutlined style={{ color: '#F59E0B' }} />
            <span>Whisper 配置 (语音转写)</span>
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          配置 OpenAI Whisper API 以启用面试录音 → 文字转写。转写完成后由 DeepSeek 自动生成结构化纪要。
        </Paragraph>
        <Form form={whisperForm} layout="vertical">
          <Form.Item name="apiKey" label="API Key" rules={[{ required: true }]}>
            <Input.Password placeholder="sk-... (OpenAI API Key)" />
          </Form.Item>
          <Form.Item name="baseUrl" label="API 端点（可选）" initialValue="https://api.openai.com/v1">
            <Input placeholder="默认 OpenAI，可改为兼容端点" />
          </Form.Item>
          <div className="flex justify-end">
            <Button type="primary" onClick={saveWhisper}>保存配置</Button>
          </div>
        </Form>
      </Card>

      {/* AnythingLLM 配置 */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title={
          <Space>
            <RobotOutlined style={{ color: '#6366F1' }} />
            <span>AnythingLLM 配置 (本地摘要)</span>
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          （可选）配置您本地部署的 AnythingLLM 服务，用于替代 DeepSeek 进行面试纪要生成。
          <a href="https://useanything.com/" target="_blank" rel="noopener noreferrer" className="ml-1">
            了解详情 →
          </a>
        </Paragraph>
        <Form form={anythingllmForm} layout="vertical">
          <Form.Item name="baseUrl" label="API 端点" rules={[{ required: true }]}>
            <Input placeholder="http://localhost:3001" />
          </Form.Item>
          <Form.Item name="apiKey" label="API Key (可选)">
            <Input.Password placeholder="AnythingLLM Bearer Token" />
          </Form.Item>
          <div className="flex justify-end gap-2 mt-2">
            <Button onClick={testAnythingLLM} loading={anythingllmTesting}>测试连接</Button>
            <Button type="primary" onClick={saveAnythingLLM}>保存配置</Button>
          </div>
        </Form>
      </Card>

      {/* 邮件模板管理（F8） */}
      <Card
        className="rounded-xl shadow-sm mb-6"
        title="✉️ 邮件模板管理（邀请/拒绝/Offer）"
        extra={
          <Space>
            <Upload
              accept=".json"
              showUploadList={false}
              beforeUpload={importTemplateJson}
            >
              <Button icon={<UploadOutlined />}>导入 JSON</Button>
            </Upload>
            <Button type="primary" onClick={importMockTemplates}>
              导入内置 Mock 模板
            </Button>
          </Space>
        }
      >
        <Paragraph type="secondary" className="mb-4">
          模板变量使用 <Text code>{'{{variableName}}'}</Text> 语法，例如
          <Text code>{'{{candidateName}}'}</Text>、<Text code>{'{{position}}'}</Text>、
          <Text code>{'{{interviewTime}}'}</Text>。面试邀请邮件会自动使用“激活”模板。
        </Paragraph>

        <Table
          rowKey="id"
          columns={templateColumns}
          dataSource={templates}
          loading={templateLoading}
          pagination={{ pageSize: 6, showTotal: (total) => `共 ${total} 个模板` }}
          scroll={{ x: 900 }}
        />
      </Card>

      {/* 功能架构说明 */}
      <Card className="rounded-xl shadow-sm" title="📌 技术架构 · 纪要生成流程">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-blue-50 rounded-lg">
            <div className="font-semibold mb-1">📧 邮件聚合 + 简历解析</div>
            <Text type="secondary">IMAP 自动抓取 → PDF/DOCX 解析 → DeepSeek 分析评分</Text>
          </div>
          <div className="p-4 bg-green-50 rounded-lg">
            <div className="font-semibold mb-1">🤖 DeepSeek AI 分析</div>
            <Text type="secondary">简历摘要、评分、技能提取，批量并发(3份/批)，指数退避重试</Text>
          </div>
          <div className="p-4 bg-purple-50 rounded-lg">
            <div className="font-semibold mb-1">🎥 Zoom 面试预约</div>
            <Text type="secondary">S2S OAuth → 自动创建带时间戳会议 → SMTP 邮件发送邀请</Text>
          </div>
          <div className="p-4 bg-orange-50 rounded-lg">
            <div className="font-semibold mb-1">🎙️ 纪要生成 (Whisper + DeepSeek)</div>
            <Text type="secondary">① Whisper 语音→文字 ② DeepSeek 文字→结构化纪要(摘要/亮点/建议)</Text>
          </div>
        </div>
      </Card>

      <Modal
        title={editingTemplate ? `编辑模板：${editingTemplate.name}` : '编辑模板'}
        open={templateModalOpen}
        onCancel={() => {
          setTemplateModalOpen(false)
          setEditingTemplate(null)
          templateForm.resetFields()
        }}
        onOk={saveTemplate}
        okText="保存"
      >
        <Form form={templateForm} layout="vertical">
          <Form.Item label="模板类型">
            <Input value={editingTemplate ? templateTypeLabel[editingTemplate.template_type] : ''} disabled />
          </Form.Item>
          <Form.Item name="name" label="模板名称" rules={[{ required: true, message: '请输入模板名称' }]}>
            <Input placeholder="例如：默认面试邀请模板" />
          </Form.Item>
          <Form.Item name="subject" label="邮件主题" rules={[{ required: true, message: '请输入邮件主题' }]}>
            <Input placeholder="面试邀请 - {{position}}" />
          </Form.Item>
          <Form.Item name="htmlContent" label="HTML 正文" rules={[{ required: true, message: '请输入模板正文' }]}>
            <Input.TextArea rows={10} placeholder="<div>...</div>" />
          </Form.Item>
          <Form.Item name="isActive" label="设为激活模板" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
