/**
 * 面试 CC 邮件生成与发送组件
 * 用于生成进入二轮候选人的结构化邮件
 */

import { Button, Drawer, Input, Modal, Space, Spin, Table, Tag, message } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { interviewApi } from '../../api';
import { APP_ROUTES } from '../../routes';

interface InterviewCCEmailProps {
  interview_ids: string[];
  onClose: () => void;
  onSendSuccess?: () => void;
}

interface CCInfo {
  interview_id: string;
  candidate_name: string;
  candidate_email: string;
  scheduled_at: string;
  position: string;
  department: string;
  evaluation_comment: string;
  rating: number;
}

const InterviewCCEmail: React.FC<InterviewCCEmailProps> = ({
  interview_ids,
  onClose,
  onSendSuccess,
}) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sendLoading, setSendLoading] = useState(false);
  const [ccInfoList, setCCInfoList] = useState<CCInfo[]>([]);
  const [emailSubject, setEmailSubject] = useState('以下求职者已进入二轮面试');
  const [emailContent, setEmailContent] = useState('');
  const [previewVisible, setPreviewVisible] = useState(false);

  // 加载 CC 邮件所需的信息
  useEffect(() => {
    const loadCCInfo = async () => {
      try {
        setLoading(true);
        const res: any = await interviewApi.getBatchCCInfo(interview_ids);
        // D.1 修正层级: api.interceptors 返回的是 body，即 { success, data: [...] }
        const data = res.data; 
        
        if (data && Array.isArray(data) && data.length > 0) {
          setCCInfoList(data);
          generateEmailContent(data);
        } else {
          // D.2 处理空数据
          setCCInfoList([]);
          message.warning('暂无可展示的二轮候选人信息，请确认候选人是否已有面试评价');
        }
      } catch (error: any) {
        message.error(error.message || '加载信息失败');
      } finally {
        setLoading(false);
      }
    };

    if (interview_ids.length > 0) {
      loadCCInfo();
    }
  }, [interview_ids]);

  // 生成邮件正文
  const generateEmailContent = (data: CCInfo[]) => {
    const candidatesList = data
      .map(
        (c) => `
- 姓名：${c.candidate_name}
  邮箱：${c.candidate_email}
  岗位：${c.position}
  部门：${c.department}
  面试时间：${dayjs(c.scheduled_at).format('YYYY-MM-DD HH:mm')}
  评价意见：${c.evaluation_comment || '（暂无评价）'}
  评分：${c.rating > 0 ? c.rating + ' / 5' : '（暂无评分）'}
`
      )
      .join('\n');

    const content = `以下求职者已进入二轮面试：

${candidatesList}

---
此邮件由HIRY系统自动生成。`;

    setEmailContent(content);
  };

  // 处理邮件发送 (F22 补丁: 复制 -> 跳转 -> 预填)
  const handleSendEmail = async () => {
    if (!emailSubject.trim()) {
      message.error('请输入邮件主题');
      return;
    }

    if (!emailContent.trim()) {
      message.error('请输入邮件内容');
      return;
    }

    setSendLoading(true);
    
    // 1. 尝试复制到剪贴板 (行为 1)
    try {
      const fullContent = `【主题】${emailSubject}\n\n【内容】\n${emailContent}`;
      await navigator.clipboard.writeText(fullContent);
      message.success('邮件内容已复制到剪贴板');
    } catch (error: any) {
      // 行为 4: 复制失败仍跳转的兜底逻辑
      console.warn('复制失败，将直接跳转', error);
      message.warning('内容复制失败，正在跳转至邮件中心...');
    }

    const recipients = ccInfoList
      .filter(info => info.candidate_email)
      .map(info => ({
        email: info.candidate_email,
        name: info.candidate_name,
      }));

    // 2. 跳转到邮件系统并预填草稿 (行为 2)
    navigate(APP_ROUTES.EMAIL_SEND, {
      state: {
        initialTemplate: {
          subject: emailSubject,
          html_content: emailContent,
          template_type: 'general',
          name: 'CC邮件草稿',
        },
        recipients,
      }
    });

    setSendLoading(false);
    onSendSuccess?.();
    onClose();
  };

  // 表格列定义
  const columns = [
    {
      title: '姓名',
      dataIndex: 'candidate_name',
      key: 'candidate_name',
      width: 100,
    },
    {
      title: '邮箱',
      dataIndex: 'candidate_email',
      key: 'candidate_email',
      width: 150,
    },
    {
      title: '岗位',
      dataIndex: 'position',
      key: 'position',
      width: 120,
    },
    {
      title: '部门',
      dataIndex: 'department',
      key: 'department',
      width: 100,
    },
    {
      title: '面试时间',
      dataIndex: 'scheduled_at',
      key: 'scheduled_at',
      width: 160,
      render: (text: string) => dayjs(text).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '评价',
      dataIndex: 'evaluation_comment',
      key: 'evaluation_comment',
      width: 200,
      render: (text: string) => text || '-',
    },
    {
      title: '评分',
      dataIndex: 'rating',
      key: 'rating',
      width: 80,
      render: (rating: number) =>
        rating > 0 ? <Tag color="blue">{rating} / 5</Tag> : '-',
    },
  ];

  return (
    <Drawer
      title="CC 邮件生成"
      placement="right"
      onClose={onClose}
      width={1000}
      extra={
        <Space>
          <Button onClick={onClose}>关闭</Button>
          <Button type="primary" onClick={() => setPreviewVisible(true)}>
            预览邮件
          </Button>
          <Button type="primary"loading={sendLoading} onClick={handleSendEmail}>
            发送邮件
          </Button>
        </Space>
      }
    >
      <Spin spinning={loading}>
        {/* 已选求职者列表 */}
        <div style={{ marginBottom: '24px' }}>
          <h3>已选求职者列表</h3>
          <Tag color="blue">共 {ccInfoList.length} 人</Tag>
          <Table
            columns={columns}
            dataSource={ccInfoList}
            rowKey="interview_id"
            pagination={false}
            size="small"
            style={{ marginTop: '12px' }}
          />
        </div>

        {/* 邮件编辑区 */}
        <div style={{ marginBottom: '20px' }}>
          <h3>邮件内容编辑</h3>

          <div style={{ marginBottom: '12px' }}>
            <label>邮件主题</label>
            <Input
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="邮件主题"
            />
          </div>

          <div>
            <label>邮件正文</label>
            <Input.TextArea
              value={emailContent}
              onChange={(e) => setEmailContent(e.target.value)}
              rows={12}
              placeholder="邮件正文内容"
            />
          </div>

          <p style={{ fontSize: '12px', color: '#999', marginTop: '8px' }}>
            支持编辑邮件内容。保持空白则使用系统默认格式。
          </p>
        </div>
      </Spin>

      {/* 邮件预览弹窗 */}
      <Modal
        title="邮件预览"
        open={previewVisible}
        onCancel={() => setPreviewVisible(false)}
        footer={[
          <Button key="close" onClick={() => setPreviewVisible(false)}>
            关闭
          </Button>,
          <Button
            key="send"
            type="primary"
            loading={sendLoading}
            onClick={() => {
              setPreviewVisible(false);
              handleSendEmail();
            }}
          >
            发送邮件
          </Button>,
        ]}
        width={700}
      >
        <div style={{ padding: '16px', backgroundColor: '#f5f5f5' }}>
          <p>
            <strong>主题：</strong> {emailSubject}
          </p>
          <div
            style={{
              marginTop: '12px',
              padding: '12px',
              backgroundColor: '#fff',
              border: '1px solid #d9d9d9',
              borderRadius: '4px',
              minHeight: '200px',
              whiteSpace: 'pre-wrap',
            }}
          >
            {emailContent}
          </div>
        </div>
      </Modal>
    </Drawer>
  );
};

export default InterviewCCEmail;
