import {
  DashboardOutlined,
  FileTextOutlined,
  FormOutlined,
  MailOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
  TagsOutlined,
  ThunderboltOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons'
import { Layout as AntLayout, Badge, Button, Menu, Tooltip, Typography } from 'antd'
import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { configApi } from '../api'
import { APP_ROUTES } from '../routes'
import { useAppStore } from '../store'

const { Sider, Content, Header } = AntLayout
const { Title } = Typography

export default function Layout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { collapsed, toggleCollapsed, setConfigStatus, hasEmailConfig, hasDeepSeekConfig } = useAppStore()

  useEffect(() => {
    // 加载配置状态
    configApi.getAll().then((res: any) => {
      const data = res.data || {}
      setConfigStatus(!!data.email, !!data.zoom, !!data.deepseek, !!data.whisper, !!data.anythingllm)
    }).catch(() => {})
  }, [])

  const needsSetup = !hasEmailConfig || !hasDeepSeekConfig

  const menuItems = [
    {
      key: APP_ROUTES.DASHBOARD,
      icon: <DashboardOutlined />,
      label: '仪表盘',
    },
    {
      key: APP_ROUTES.RESUMES,
      icon: <FileTextOutlined />,
      label: '简历管理',
    },
    {
      key: APP_ROUTES.INTERVIEWS,
      icon: <VideoCameraOutlined />,
      label: '面试管理',
    },
    {
      key: APP_ROUTES.MEETING_NOTES,
      icon: <FormOutlined />,
      label: '会议纪要',
    },
    {
      key: APP_ROUTES.SKILL_TAGS,
      icon: <TagsOutlined />,
      label: '技能标签',
    },
    {
      key: APP_ROUTES.EMAIL_SEND,
      icon: <MailOutlined />,
      label: '邮件中心',
    },
    {
      key: APP_ROUTES.SETTINGS,
      icon: needsSetup ? <Badge dot><SettingOutlined /></Badge> : <SettingOutlined />,
      label: '系统设置',
    },
  ]

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={240}
        style={{
          background: 'linear-gradient(180deg, #1e1b4b 0%, #312e81 100%)',
          boxShadow: '2px 0 8px rgba(0,0,0,0.15)',
        }}
      >
        <div
          className="flex items-center justify-center py-5 cursor-pointer"
          onClick={() => navigate(APP_ROUTES.DASHBOARD)}
        >
          <ThunderboltOutlined style={{ fontSize: 28, color: '#a5b4fc' }} />
          {!collapsed && (
            <Title level={3} style={{ color: '#e0e7ff', margin: '0 0 0 10px', fontWeight: 700 }}>
              HIRY
            </Title>
          )}
        </div>

        <Menu
          mode="inline"
          selectedKeys={[
            location.pathname.startsWith('/resumes') ? APP_ROUTES.RESUMES
            : location.pathname.startsWith('/email') ? APP_ROUTES.EMAIL_SEND
            : location.pathname
          ]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#c7d2fe',
          }}
          theme="dark"
        />
      </Sider>

      <AntLayout>
        <Header
          style={{
            background: '#fff',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            zIndex: 10,
          }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={toggleCollapsed}
            style={{ fontSize: 16 }}
          />

          {needsSetup && (
            <Tooltip title="请先完成邮箱和API配置">
              <Button
                type="primary"
                icon={<SettingOutlined />}
                onClick={() => navigate(APP_ROUTES.SETTINGS)}
                danger
              >
                完成初始设置
              </Button>
            </Tooltip>
          )}
        </Header>

        <Content style={{ margin: 24, minHeight: 280 }}>
          <div className="fade-in">
            <Outlet />
          </div>
        </Content>
      </AntLayout>
    </AntLayout>
  )
}
