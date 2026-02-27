import { LeftOutlined, RightOutlined, VideoCameraOutlined } from '@ant-design/icons'
import { Button, Drawer, Descriptions, Space, Tag, Tooltip } from 'antd'
import dayjs from 'dayjs'
import isoWeek from 'dayjs/plugin/isoWeek'
import { useMemo, useState } from 'react'

dayjs.extend(isoWeek)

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
}

const statusMap: Record<string, { color: string; text: string }> = {
  scheduled: { color: 'blue', text: '已安排' },
  invite_sent: { color: 'cyan', text: '已发邀请' },
  confirmed: { color: 'green', text: '已确认' },
  completed: { color: 'purple', text: '已完成' },
  cancelled: { color: 'red', text: '已取消' },
}

const DEFAULT_START_HOUR = 9
const DEFAULT_END_HOUR = 18

interface Props {
  interviews: Interview[]
  loading?: boolean
  onSendInvite?: (id: string) => void
  onComplete?: (id: string) => void
  onDelete?: (id: string) => void
}

export default function InterviewCalendar({ interviews, loading, onSendInvite, onComplete, onDelete }: Props) {
  const [weekOffset, setWeekOffset] = useState(0)
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [selectedInterview, setSelectedInterview] = useState<Interview | null>(null)

  // 计算当前展示周的 7 天
  const weekDays = useMemo(() => {
    const startOfWeek = dayjs().add(weekOffset, 'week').startOf('isoWeek') // 周一
    return Array.from({ length: 7 }, (_, i) => startOfWeek.add(i, 'day'))
  }, [weekOffset])

  // 将面试按 "YYYY-MM-DD-HH" 分桶
  const interviewMap = useMemo(() => {
    const map: Record<string, Interview[]> = {}
    for (const iv of interviews) {
      const d = dayjs(iv.scheduled_at)
      const key = d.format('YYYY-MM-DD-HH')
      if (!map[key]) map[key] = []
      map[key].push(iv)
    }
    return map
  }, [interviews])

  // 默认显示 09:00~18:00；如果当前周面试落在凌晨/夜间，自动扩展到可见范围
  const visibleHours = useMemo(() => {
    if (weekDays.length === 0) {
      return Array.from({ length: DEFAULT_END_HOUR - DEFAULT_START_HOUR + 1 }, (_, i) => DEFAULT_START_HOUR + i)
    }

    const weekStart = weekDays[0].startOf('day')
    const weekEnd = weekDays[weekDays.length - 1].endOf('day')

    const weekHours = interviews
      .map((iv) => dayjs(iv.scheduled_at))
      .filter((d) => d.isValid() && !d.isBefore(weekStart) && !d.isAfter(weekEnd))
      .map((d) => d.hour())

    const minHour = weekHours.length > 0 ? Math.min(...weekHours) : DEFAULT_START_HOUR
    const maxHour = weekHours.length > 0 ? Math.max(...weekHours) : DEFAULT_END_HOUR
    const startHour = Math.max(0, Math.min(DEFAULT_START_HOUR, minHour))
    const endHour = Math.min(23, Math.max(DEFAULT_END_HOUR, maxHour))

    return Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i)
  }, [interviews, weekDays])

  const handleClickInterview = (iv: Interview) => {
    setSelectedInterview(iv)
    setDrawerVisible(true)
  }

  const isToday = (day: dayjs.Dayjs) => day.isSame(dayjs(), 'day')

  return (
    <div>
      {/* 周导航 */}
      <div className="flex items-center justify-between mb-4">
        <Space>
          <Button size="small" icon={<LeftOutlined />} onClick={() => setWeekOffset(w => w - 1)} />
          <Button size="small" onClick={() => setWeekOffset(0)}>本周</Button>
          <Button size="small" icon={<RightOutlined />} onClick={() => setWeekOffset(w => w + 1)} />
        </Space>
        <span className="text-sm text-gray-500">
          {weekDays[0].format('YYYY/MM/DD')} — {weekDays[6].format('MM/DD')}
        </span>
      </div>

      {/* 课程表网格 */}
      <div className="overflow-x-auto" style={{ opacity: loading ? 0.5 : 1 }}>
        <table className="w-full border-collapse" style={{ minWidth: 800, tableLayout: 'fixed' }}>
          <thead>
            <tr>
              <th className="w-16 border border-gray-200 bg-gray-50 p-2 text-xs text-gray-500">时间</th>
              {weekDays.map(day => (
                <th
                  key={day.format('YYYY-MM-DD')}
                  className={`border border-gray-200 p-2 text-center text-sm ${
                    isToday(day) ? 'bg-blue-50 text-blue-600 font-bold' : 'bg-gray-50 text-gray-700'
                  }`}
                >
                  <div>{['周一', '周二', '周三', '周四', '周五', '周六', '周日'][day.isoWeekday() - 1]}</div>
                  <div className="text-xs">{day.format('MM/DD')}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleHours.map(hour => (
              <tr key={hour}>
                <td className="border border-gray-200 bg-gray-50 p-1 text-center text-xs text-gray-400 align-top">
                  {String(hour).padStart(2, '0')}:00
                </td>
                {weekDays.map(day => {
                  const key = day.format('YYYY-MM-DD') + '-' + String(hour).padStart(2, '0')
                  const cellInterviews = interviewMap[key] || []
                  return (
                    <td
                      key={key}
                      className={`border border-gray-200 p-1 align-top ${
                        isToday(day) ? 'bg-blue-50/30' : ''
                      }`}
                      style={{ minHeight: 48, height: 48 }}
                    >
                      {cellInterviews.map(iv => {
                        const s = statusMap[iv.status] || { color: 'default', text: iv.status }
                        return (
                          <Tooltip
                            key={iv.id}
                            title={`${iv.candidate_name} · ${iv.position || '未知职位'} · ${iv.duration_minutes}分钟`}
                          >
                            <div
                              className="rounded px-1.5 py-0.5 mb-1 cursor-pointer text-xs truncate hover:shadow-md transition-shadow"
                              style={{
                                backgroundColor: `var(--ant-color-${s.color}-1, #e6f4ff)`,
                                borderLeft: `3px solid var(--ant-color-${s.color}, #1677ff)`,
                              }}
                              onClick={() => handleClickInterview(iv)}
                            >
                              <div className="font-medium truncate">{iv.candidate_name}</div>
                              <div className="text-gray-500">
                                {dayjs(iv.scheduled_at).format('HH:mm')}
                                <Tag
                                  color={s.color}
                                  className="ml-1 scale-75 origin-left"
                                  style={{ fontSize: 10, lineHeight: '16px', padding: '0 4px' }}
                                >
                                  {s.text}
                                </Tag>
                              </div>
                            </div>
                          </Tooltip>
                        )
                      })}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 面试详情抽屉 */}
      <Drawer
        title="面试详情"
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        width={420}
      >
        {selectedInterview && (() => {
          const iv = selectedInterview
          const s = statusMap[iv.status] || { color: 'default', text: iv.status }
          return (
            <div>
              <Descriptions column={1} size="small" bordered>
                <Descriptions.Item label="候选人">{iv.candidate_name}</Descriptions.Item>
                <Descriptions.Item label="邮箱">{iv.candidate_email}</Descriptions.Item>
                <Descriptions.Item label="职位">{iv.position || '-'}</Descriptions.Item>
                <Descriptions.Item label="面试时间">
                  {dayjs(iv.scheduled_at).format('YYYY-MM-DD HH:mm')}
                </Descriptions.Item>
                <Descriptions.Item label="时长">{iv.duration_minutes} 分钟</Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={s.color}>{s.text}</Tag>
                </Descriptions.Item>
                {iv.zoom_join_url && (
                  <Descriptions.Item label="Zoom">
                    <Button
                      type="link"
                      size="small"
                      icon={<VideoCameraOutlined />}
                      href={iv.zoom_start_url || iv.zoom_join_url}
                      target="_blank"
                    >
                      进入会议
                    </Button>
                  </Descriptions.Item>
                )}
                {iv.notes && (
                  <Descriptions.Item label="备注">{iv.notes}</Descriptions.Item>
                )}
              </Descriptions>
              <div className="mt-4 flex gap-2">
                {iv.status === 'scheduled' && onSendInvite && (
                  <Button type="primary" size="small" onClick={() => { onSendInvite(iv.id); setDrawerVisible(false) }}>
                    发送邀请
                  </Button>
                )}
                {['scheduled', 'invite_sent', 'confirmed'].includes(iv.status) && onComplete && (
                  <Button size="small" onClick={() => { onComplete(iv.id); setDrawerVisible(false) }}>
                    标记完成
                  </Button>
                )}
                {onDelete && (
                  <Button size="small" danger onClick={() => { onDelete(iv.id); setDrawerVisible(false) }}>
                    取消面试
                  </Button>
                )}
              </div>
            </div>
          )
        })()}
      </Drawer>
    </div>
  )
}
