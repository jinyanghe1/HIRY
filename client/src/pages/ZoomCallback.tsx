import { CheckCircleOutlined, CloseCircleOutlined, LoadingOutlined } from '@ant-design/icons'
import { Button, Result, Spin, Typography } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { configApi } from '../api'
import { APP_ROUTES } from '../routes'

const { Text } = Typography

export default function ZoomCallback() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const exchanged = useRef(false)

  useEffect(() => {
    if (exchanged.current) return
    exchanged.current = true

    // 处理 Zoom 返回的错误（用户拒绝授权等）
    const error = searchParams.get('error')
    if (error) {
      const errorDesc = searchParams.get('error_description') || error
      setStatus('error')
      setMessage(`Zoom 授权被拒绝: ${errorDesc}`)
      return
    }

    const code = searchParams.get('code')
    if (!code) {
      setStatus('error')
      setMessage('未收到授权码，请返回设置页重新操作')
      return
    }

    exchangeToken(code)
  }, [])

  const exchangeToken = async (code: string) => {
    try {
      // 只发送 code，服务端从 DB 读取已保存的 clientId/clientSecret/redirectUri
      const res: any = await configApi.exchangeZoomToken({ code })
      setStatus('success')
      setEmail(res.data?.email || '')
      setMessage('Zoom 授权成功')

      // 3 秒后跳转回设置页
      setTimeout(() => navigate(APP_ROUTES.SETTINGS), 3000)
    } catch (err: any) {
      setStatus('error')
      setMessage(err.message || '授权失败')
    }
  }

  if (status === 'loading') {
    return (
      <div className="flex justify-center items-center h-64">
        <Spin indicator={<LoadingOutlined style={{ fontSize: 32 }} spin />} tip="正在完成 Zoom 授权..." />
      </div>
    )
  }

  if (status === 'success') {
    return (
      <Result
        icon={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
        title="Zoom 授权成功"
        subTitle={
          <>
            {email && <Text>已连接账号: {email}</Text>}
            <br />
            <Text type="secondary">3 秒后自动返回设置页...</Text>
          </>
        }
      />
    )
  }

  return (
    <Result
      icon={<CloseCircleOutlined style={{ color: '#ff4d4f' }} />}
      status="error"
      title="Zoom 授权失败"
      subTitle={message}
      extra={
        <Button type="primary" onClick={() => navigate(APP_ROUTES.SETTINGS)}>
          返回设置页
        </Button>
      }
    />
  )
}
