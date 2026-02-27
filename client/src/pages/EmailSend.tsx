import { FileTextOutlined } from '@ant-design/icons';
import { Button, List, Skeleton, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { emailTemplateApi } from '../api';
import EmailTemplateBuilder, { Template } from '../components/EmailTemplateBuilder';

const { Title, Text } = Typography;

export default function EmailSend() {
  const navigate = useNavigate();
  const location = useLocation();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  // 从路由状态获取初始数据
  const initialTemplateFromState = location.state?.initialTemplate;
  const [selectedTemplate, setSelectedTemplate] = useState<Template | undefined>(initialTemplateFromState);

  // 从路由状态获取收件人信息
  const recipients = location.state?.recipients || [];
  const prefilledData = location.state?.prefilledData;

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    setLoadingTemplates(true);
    try {
      const res: any = await emailTemplateApi.getList();
      if (res.success) {
        setTemplates(res.data || []);
      }
    } catch (error: any) {
      message.error('加载模板失败: ' + error.message);
    } finally {
      setLoadingTemplates(false);
    }
  };

  const handleTemplateSelect = (template: Template, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // 使用展开运算符创建新引用，确保重复点击同一模板也能触发加载
    setSelectedTemplate({ ...template });
    message.info(`已加载模板「${template.name}」到邮件正文`);
  };

  const handleSuccess = () => {
    message.success('邮件操作完成');
    navigate(-1);
  };

  // 模板类型映射
  const typeLabels: Record<string, string> = {
    interview_invite: '面试邀请',
    rejection: '拒绝通知',
    offer: '录用通知',
    general: '通用',
  };

  return (
    <div style={{ height: 'calc(100vh - 112px)', display: 'flex', flexDirection: 'column' }}>
      {/* 顶部标题栏 */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
        flexShrink: 0,
      }}>
        <Title level={4} style={{ margin: 0 }}>邮件中心</Title>
        <Button onClick={() => navigate(-1)}>返回</Button>
      </div>

      {/* 主体区域 */}
      <div style={{ display: 'flex', flex: 1, gap: 12, overflow: 'hidden' }}>
        {/* 左侧：邮件编辑器 */}
        <div style={{
          flex: 1,
          overflow: 'hidden',
          background: 'white',
          borderRadius: 8,
          border: '1px solid #e8e8e8',
        }}>
          <EmailTemplateBuilder
            recipients={recipients.length > 0 ? recipients : undefined}
            prefilledData={prefilledData}
            initialTemplate={selectedTemplate}
            onSuccess={handleSuccess}
            showRecipients={true}
          />
        </div>

        {/* 右侧：模板选择面板 */}
        <div style={{
          width: 280,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          background: 'white',
          borderRadius: 8,
          border: '1px solid #e8e8e8',
          padding: 16,
        }}>
          <div style={{ marginBottom: 12 }}>
            <Text strong>模板库</Text>
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>点击加载模板到编辑器</Text>
            </div>
          </div>

          <div style={{ flex: 1, overflow: 'auto' }}>
            <Skeleton loading={loadingTemplates} active paragraph={{ rows: 6 }}>
              {templates.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#999', padding: '24px 0' }}>
                  暂无模板
                </div>
              ) : (
                <List
                  dataSource={templates}
                  split={false}
                  renderItem={(item) => (
                    <div
                      key={item.id}
                      onClick={(e) => handleTemplateSelect(item, e)}
                      style={{
                        padding: '10px 12px',
                        marginBottom: 6,
                        borderRadius: 6,
                        border: '1px solid #f0f0f0',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = '#1890ff';
                        e.currentTarget.style.background = '#f6f9ff';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = '#f0f0f0';
                        e.currentTarget.style.background = 'white';
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <FileTextOutlined style={{ color: '#1890ff', fontSize: 14 }} />
                        <Text strong style={{ fontSize: 13 }}>{item.name}</Text>
                      </div>
                      {item.subject && (
                        <div style={{
                          fontSize: 11,
                          color: '#999',
                          marginTop: 4,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}>
                          {item.subject}
                        </div>
                      )}
                      <div style={{ fontSize: 10, color: '#bbb', marginTop: 2 }}>
                        {typeLabels[item.template_type] || item.template_type}
                      </div>
                    </div>
                  )}
                />
              )}
            </Skeleton>
          </div>
        </div>
      </div>
    </div>
  );
}
