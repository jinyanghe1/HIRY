import { useEffect, useMemo, useState } from 'react';
// @ts-ignore
import { DragDropContext, Draggable, Droppable, DropResult } from 'react-beautiful-dnd';
import api from '../api';
import { API_ROUTES } from '../api-routes';
import { getSendEmailFeedback } from '../utils/email-send-guard';
import './EmailTemplateBuilder.css';

export interface EmailComponent {
  id: string;
  type: 'paragraph' | 'heading' | 'button' | 'divider' | 'table';
  content?: string;
  properties?: Record<string, any>;
  children?: EmailComponent[];
}

interface Placeholder {
  id: number;
  variable_key: string;
  display_name: string;
  category: string;
  description: string;
  sample_value: string;
}

export interface Template {
  id?: number;
  template_type: string;
  name: string;
  subject: string;
  html_content: string;
  builder_config?: EmailComponent[] | string | null;
  use_builder?: boolean;
}

interface Recipient {
  email: string;
  name: string;
  resume_id?: string;
  context?: any;
}

interface EmailTemplateBuilderProps {
  prefilledData?: {
    recipient_name?: string;
    recipient_email?: string;
    candidate_position?: string;
    [key: string]: any;
  };
  recipients?: Recipient[];
  initialTemplate?: Template;
  onSuccess?: () => void;
  /** 是否显示收件人编辑区，默认 true */
  showRecipients?: boolean;
}

export default function EmailTemplateBuilder({
  prefilledData,
  recipients: propRecipients,
  initialTemplate,
  onSuccess,
  showRecipients = true,
}: EmailTemplateBuilderProps) {
  const [editMode, setEditMode] = useState<'builder' | 'html'>('builder');
  const [template, setTemplate] = useState<Template>({
    template_type: 'interview_invite',
    name: '',
    subject: '',
    html_content: '',
    builder_config: [],
    use_builder: true,
  });
  const [components, setComponents] = useState<EmailComponent[]>([]);
  const [placeholders, setPlaceholders] = useState<Placeholder[]>([]);
  const [preview, setPreview] = useState<string>('');
  const [selectedComponent, setSelectedComponent] = useState<EmailComponent | null>(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // AI 润色状态
  const [polishModalVisible, setPolishModalVisible] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [polishedResult, setPolishedResult] = useState('');
  const [customLang, setCustomLang] = useState('');

  // 侧边栏折叠状态
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  // 收件人管理
  const [recipientEmails, setRecipientEmails] = useState<string[]>([]);
  const [recipientInput, setRecipientInput] = useState('');
  const [recipientMap, setRecipientMap] = useState<Map<string, Recipient>>(new Map());

  // 从 props 初始化收件人
  useEffect(() => {
    const map = new Map<string, Recipient>();
    const emails: string[] = [];

    if (propRecipients && propRecipients.length > 0) {
      propRecipients.forEach(r => {
        if (r.email) {
          emails.push(r.email);
          map.set(r.email, r);
        }
      });
    } else if (prefilledData?.recipient_email) {
      const email = prefilledData.recipient_email;
      emails.push(email);
      map.set(email, {
        email,
        name: prefilledData.recipient_name || '',
        resume_id: prefilledData.resume_id || '',
        context: { ...prefilledData },
      });
    }

    setRecipientEmails(emails);
    setRecipientMap(map);
  }, [propRecipients, prefilledData]);

  const parseBuilderConfig = (rawConfig: Template['builder_config']): EmailComponent[] => {
    if (Array.isArray(rawConfig)) return rawConfig;
    if (typeof rawConfig !== 'string' || !rawConfig.trim()) return [];
    try {
      const parsed = JSON.parse(rawConfig);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  // 加载模版：将模版 HTML 写入邮件正文，同时填充主题
  useEffect(() => {
    if (initialTemplate) {
      const normalizedBuilderConfig = parseBuilderConfig(initialTemplate.builder_config);
      const hasBuilderConfig = normalizedBuilderConfig.length > 0;

      // 生成完整 HTML：优先用 builder_config 渲染，否则用 html_content
      let html = initialTemplate.html_content || '';
      if (hasBuilderConfig) {
        html = normalizedBuilderConfig.map(comp => renderComponentToHTML(comp)).join('\n');
      }

      // 将模版内容写入邮件正文
      setTemplate(prev => ({
        ...prev,
        template_type: initialTemplate.template_type || prev.template_type,
        name: initialTemplate.name || prev.name,
        subject: initialTemplate.subject || prev.subject,
        html_content: html,
      }));

      // 如果模版包含构建器配置，则加载组件并切换到构建器模式
      if (hasBuilderConfig) {
        setComponents(normalizedBuilderConfig);
        setEditMode('builder');
      } else {
        // 否则清空组件，使用 HTML 模式
        setComponents([]);
        setEditMode('html');
      }

      // 切换模板后，避免旧的组件选中状态残留
      setSelectedComponent(null);
    }
  }, [initialTemplate]);

  const componentLibrary = [
    { type: 'paragraph' as const, label: '段落', icon: '¶' },
    { type: 'heading' as const, label: '标题', icon: '#' },
    { type: 'button' as const, label: '按钮', icon: '⬜' },
    { type: 'divider' as const, label: '分割线', icon: '─' },
    { type: 'table' as const, label: '表格', icon: '█' },
  ];

  // 获取占位符列表
  useEffect(() => {
    const fetchPlaceholders = async () => {
      try {
        const response = await api.get(`${API_ROUTES.EMAILS}/placeholders`);
        setPlaceholders((response as any).data || []);
      } catch (error) {
        console.error('Failed to fetch placeholders:', error);
      }
    };
    fetchPlaceholders();
  }, []);

  const placeholdersByCategory = useMemo(() => {
    const grouped: Record<string, Placeholder[]> = {};
    placeholders.forEach((placeholder) => {
      const category = placeholder.category || 'system';
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(placeholder);
    });
    return grouped;
  }, [placeholders]);

  const placeholderCategoryLabels: Record<string, string> = {
    ai: 'AI 占位符',
    system: '系统占位符',
  };

  // 生成当前邮件 HTML 内容
  const getCurrentHtml = (): string => {
    if (editMode === 'builder') {
      return components.map(comp => renderComponentToHTML(comp)).join('\n');
    }
    return template.html_content;
  };

  // 处理拖放
  const handleDragEnd = (result: DropResult) => {
    const { source, destination, draggableId } = result;

    if (!destination) return;

    // 从组件库拖入编辑区域
    if (source.droppableId === 'library' && destination.droppableId === 'canvas') {
      const componentType = draggableId.replace('library-', '') as EmailComponent['type'];
      const newComponent: EmailComponent = {
        id: `comp-${Date.now()}`,
        type: componentType,
        content: getDefaultContent(componentType),
        properties: getDefaultProperties(componentType),
      };
      const newComponents = [...components];
      newComponents.splice(destination.index, 0, newComponent);
      setComponents(newComponents);
    }

    // 重新排序已编辑的组件
    if (source.droppableId === 'canvas' && destination.droppableId === 'canvas') {
      const newComponents = Array.from(components);
      const [removed] = newComponents.splice(source.index, 1);
      newComponents.splice(destination.index, 0, removed);
      setComponents(newComponents);
    }
  };

  const getDefaultContent = (type: EmailComponent['type']): string => {
    const defaults: Record<string, string> = {
      paragraph: '新段落文本',
      heading: '新标题',
      button: '点击按钮',
      divider: '',
      table: '表格行1列1|表格行1列2\n表格行2列1|表格行2列2',
    };
    return defaults[type] || '';
  };

  const getDefaultProperties = (type: EmailComponent['type']): Record<string, any> => {
    const defaults: Record<string, Record<string, any>> = {
      paragraph: { fontSize: 14, color: '#333333' },
      heading: { level: 1, fontSize: 24, color: '#000000' },
      button: { bgColor: '#1890ff', textColor: '#ffffff', url: '#', padding: '12px 24px' },
      divider: { color: '#cccccc', height: 2 },
      table: { borderColor: '#cccccc', padding: 8 },
    };
    return defaults[type] || {};
  };

  // 插入占位符到选中的组件
  const insertPlaceholder = (placeholder: Placeholder) => {
    if (!selectedComponent) {
      alert('请先选择一个要编辑的组件');
      return;
    }

    const newContent = (selectedComponent.content || '') + `{{${placeholder.variable_key}}}`;
    const updatedComponents = components.map(comp =>
      comp.id === selectedComponent.id ? { ...comp, content: newContent } : comp
    );
    setComponents(updatedComponents);
    setSelectedComponent({ ...selectedComponent, content: newContent });
  };

  // AI生成内容
  const generateAIContent = async () => {
    if (!selectedComponent) {
      alert('请先选择一个要编辑的组件');
      return;
    }

    setAiGenerating(true);
    try {
      const response = await api.post(`${API_ROUTES.EMAILS}/ai-generate`, {
        placeholder_key: `ai:${selectedComponent.type}`,
        component_type: selectedComponent.type,
        context: prefilledData || {},
        current_content: selectedComponent.content,
      });

      const aiData = (response as any).data;
      if (aiData) {
        const content = typeof aiData === 'string' ? aiData : aiData.content || aiData;
        const updatedComponents = components.map(comp =>
          comp.id === selectedComponent.id
            ? { ...comp, content }
            : comp
        );
        setComponents(updatedComponents);
        setSelectedComponent({ ...selectedComponent, content });
      }
    } catch (error) {
      console.error('AI generation failed:', error);
      alert('AI生成失败，请重试');
    } finally {
      setAiGenerating(false);
    }
  };

  // 删除组件
  const deleteComponent = (componentId: string) => {
    setComponents(components.filter(c => c.id !== componentId));
    setSelectedComponent(null);
  };

  // 渲染预览
  const renderPreview = async () => {
    try {
      const html = getCurrentHtml();
      if (!html.trim()) {
        setPreview('');
        return;
      }

      const response = await api.post(`${API_ROUTES.EMAILS}/render`, { content: html });
      const data = (response as any).data;
      if (data) {
        setPreview(typeof data === 'string' ? data : data.rendered_content || '');
      }
    } catch (error) {
      // 渲染失败时用本地 HTML 作为预览
      setPreview(getCurrentHtml());
    }
  };

  const renderComponentToHTML = (comp: EmailComponent): string => {
    switch (comp.type) {
      case 'paragraph':
        return `<p style="font-size: ${comp.properties?.fontSize || 14}px; color: ${comp.properties?.color || '#333'}">${comp.content || ''}</p>`;
      case 'heading': {
        const level = comp.properties?.level || 1;
        return `<h${level} style="font-size: ${comp.properties?.fontSize || 24}px; color: ${comp.properties?.color || '#000'}">${comp.content || ''}</h${level}>`;
      }
      case 'button':
        return `<a href="${comp.properties?.url || '#'}" style="display: inline-block; background: ${comp.properties?.bgColor || '#1890ff'}; color: ${comp.properties?.textColor || '#fff'}; padding: ${comp.properties?.padding || '12px 24px'}; text-decoration: none; border-radius: 4px">${comp.content || '按钮'}</a>`;
      case 'divider':
        return `<hr style="border: none; border-top: ${comp.properties?.height || 2}px solid ${comp.properties?.color || '#ccc'}; margin: 16px 0" />`;
      case 'table': {
        const rows = (comp.content || '')
          .split('\n')
          .map(row =>
            `<tr>${row.split('|').map(cell => `<td style="border: 1px solid ${comp.properties?.borderColor || '#ccc'}; padding: ${comp.properties?.padding || 8}px">${cell}</td>`).join('')}</tr>`
          )
          .join('');
        return `<table style="width: 100%; border-collapse: collapse">${rows}</table>`;
      }
      default:
        return '';
    }
  };

  // ====== 操作：保存为模板 ======
  const saveAsTemplate = async () => {
    if (!template.name.trim()) {
      alert('请输入模板名称');
      return;
    }
    setSaving(true);
    try {
      const html = getCurrentHtml();
      const payload = {
        ...template,
        html_content: html,
        builder_config: editMode === 'builder' ? components : [],
      };

      const response = await api.post('/email-templates', payload);
      if ((response as any).success) {
        alert('模板保存成功');
      }
    } catch (error) {
      console.error('Save template failed:', error);
      alert('模板保存失败');
    } finally {
      setSaving(false);
    }
  };

  // ====== 操作：保存草稿 ======
  const saveDraft = async () => {
    if (!template.subject.trim()) {
      alert('请填写邮件主题');
      return;
    }
    const html = getCurrentHtml();
    if (!html.trim()) {
      alert('请填写邮件内容');
      return;
    }
    setSavingDraft(true);
    try {
      const response = await api.post(`${API_ROUTES.EMAILS}/drafts`, {
        subject: template.subject,
        content: html,
        recipient_candidates: recipientEmails.map(email => {
          const r = recipientMap.get(email);
          return { email, name: r?.name || '', resume_id: r?.resume_id || '' };
        }),
      });
      if ((response as any).success) {
        alert('草稿保存成功');
      }
    } catch (error) {
      console.error('Save draft failed:', error);
      alert('草稿保存失败');
    } finally {
      setSavingDraft(false);
    }
  };

  // ====== 操作：AI 润色 ======
  const handleAiPolish = async (language: string) => {
    const html = getCurrentHtml();
    if (!html.trim()) {
      alert('请先输入邮件内容');
      return;
    }

    setPolishing(true);
    setPolishedResult('');
    try {
      const response = await api.post(`${API_ROUTES.EMAILS}/ai-polish`, {
        content: html,
        language,
        custom_language: language === 'custom' ? customLang : undefined,
      });

      const data = (response as any).data;
      if (data?.polished_content) {
        setPolishedResult(data.polished_content);
      } else {
        alert('AI 润色未返回内容');
      }
    } catch (error: any) {
      console.error('AI polish failed:', error);
      alert('AI 润色失败: ' + (error.message || '网络错误'));
    } finally {
      setPolishing(false);
    }
  };

  const applyPolishedContent = () => {
    if (!polishedResult) return;
    setTemplate(prev => ({ ...prev, html_content: polishedResult }));
    setEditMode('html');
    setComponents([]);
    setPolishModalVisible(false);
    setPolishedResult('');
  };

  // ====== 操作：发送邮件 ======
  const handleSendEmail = async () => {
    if (recipientEmails.length === 0) {
      alert('请添加至少一个收件人');
      return;
    }
    if (!template.subject.trim()) {
      alert('请输入邮件主题');
      return;
    }

    const html = getCurrentHtml();
    if (!html.trim()) {
      alert('邮件内容不能为空');
      return;
    }

    setSending(true);
    try {
      const finalRecipients = recipientEmails.map(email => {
        const r = recipientMap.get(email);
        return {
          email,
          name: r?.name || '',
          resume_id: r?.resume_id,
          context: r?.context || {},
        };
      });

      const response = await api.post(`${API_ROUTES.EMAILS}/send`, {
        recipients: finalRecipients,
        subject: template.subject,
        content: html,
        template_type: template.template_type,
      });

      const feedback = getSendEmailFeedback(response as any);
      alert(feedback.alertMessage);

      if (!feedback.isError && feedback.shouldCloseDraft) {
        onSuccess?.();
      }
    } catch (error: any) {
      console.error('Send email failed:', error);
      alert('发送失败: ' + (error.message || '网络错误'));
    } finally {
      setSending(false);
    }
  };

  // 收件人输入管理
  const addRecipient = (email: string) => {
    const trimmed = email.trim();
    if (!trimmed) return;
    // 简单邮箱格式校验
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      alert('邮箱格式不正确: ' + trimmed);
      return;
    }
    if (recipientEmails.includes(trimmed)) return;

    setRecipientEmails(prev => [...prev, trimmed]);
    if (!recipientMap.has(trimmed)) {
      setRecipientMap(prev => new Map(prev).set(trimmed, { email: trimmed, name: '' }));
    }
    setRecipientInput('');
  };

  const removeRecipient = (email: string) => {
    setRecipientEmails(prev => prev.filter(e => e !== email));
  };

  const handleRecipientKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addRecipient(recipientInput);
    }
  };

  // 收件人摘要
  const recipientSummary = useMemo(() => {
    if (recipientEmails.length === 0) return '';
    if (recipientEmails.length === 1) {
      const r = recipientMap.get(recipientEmails[0]);
      return r?.name ? `${r.name} <${recipientEmails[0]}>` : recipientEmails[0];
    }
    const first = recipientMap.get(recipientEmails[0]);
    return `${first?.name || recipientEmails[0]} 等 ${recipientEmails.length} 人`;
  }, [recipientEmails, recipientMap]);

  useEffect(() => {
    renderPreview();
  }, [components, template.html_content, editMode]);

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="email-template-builder">
        <div className="builder-header">
          <div className="header-top-row">
            <h2>邮件编辑器</h2>
            <div className="action-buttons">
              <button
                className="btn-ai-polish"
                onClick={() => {
                  setPolishedResult('');
                  setCustomLang('');
                  setPolishModalVisible(true);
                }}
              >
                AI 润色
              </button>
              <button
                className="btn-draft"
                onClick={saveDraft}
                disabled={savingDraft}
              >
                {savingDraft ? '保存中...' : '保存草稿'}
              </button>
              <button
                className="btn-save-template"
                onClick={saveAsTemplate}
                disabled={saving}
              >
                {saving ? '保存中...' : '保存为模板'}
              </button>
              <button
                className="btn-send"
                onClick={handleSendEmail}
                disabled={sending || recipientEmails.length === 0}
              >
                {sending ? '发送中...' : `发送邮件${recipientEmails.length > 0 ? ` (${recipientEmails.length})` : ''}`}
              </button>
            </div>
          </div>
          <div className="header-controls">
            <select
              value={template.template_type}
              onChange={(e) => setTemplate({ ...template, template_type: e.target.value })}
            >
              <option value="interview_invite">面试邀请</option>
              <option value="rejection">拒绝通知</option>
              <option value="offer">录用通知</option>
            </select>
            <input
              type="text"
              placeholder="模板名称（保存模板时使用）"
              value={template.name}
              onChange={(e) => setTemplate({ ...template, name: e.target.value })}
              className="template-name-input"
            />
          </div>
        </div>

        <div className={`builder-container ${leftCollapsed ? 'left-collapsed' : ''} ${rightCollapsed ? 'right-collapsed' : ''}`}>
          {/* 左侧：编辑模式/组件库 */}
          <div className={`builder-sidebar-left ${leftCollapsed ? 'collapsed' : ''}`}>
            <button
              className="sidebar-toggle sidebar-toggle-left"
              onClick={() => setLeftCollapsed(!leftCollapsed)}
              title={leftCollapsed ? '展开组件库' : '折叠组件库'}
            >
              {leftCollapsed ? '▶' : '◀'}
            </button>
            <div className="mode-selector">
              <button
                className={editMode === 'builder' ? 'active' : ''}
                onClick={() => setEditMode('builder')}
              >
                拖放编辑
              </button>
              <button
                className={editMode === 'html' ? 'active' : ''}
                onClick={() => setEditMode('html')}
              >
                &lt;/&gt; HTML
              </button>
            </div>

            {editMode === 'builder' ? (
              <Droppable droppableId="library" isDropDisabled={false}>
                {(provided: any, snapshot: any) => (
                  <div
                    className={`component-library ${snapshot.isDraggingOver ? 'dragging' : ''}`}
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                  >
                    <h4>组件库</h4>
                    {componentLibrary.map((comp, index) => (
                      <Draggable
                        key={`library-${comp.type}`}
                        draggableId={`library-${comp.type}`}
                        index={index}
                      >
                        {(provided: any, snapshot: any) => (
                          <div
                            className={`component-item ${snapshot.isDragging ? 'dragging' : ''}`}
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                          >
                            <span className="icon">{comp.icon}</span>
                            <span>{comp.label}</span>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            ) : (
              <textarea
                value={template.html_content}
                onChange={(e) => setTemplate({ ...template, html_content: e.target.value })}
                className="html-editor"
                placeholder="输入HTML内容..."
              />
            )}
          </div>

          {/* 中央：编辑画布 */}
          <div className="builder-canvas">
            {/* 收件人区域 */}
            {showRecipients && (
              <div className="recipient-area">
                <label>收件人:</label>
                <div className="recipient-tags">
                  {recipientEmails.map(email => {
                    const r = recipientMap.get(email);
                    return (
                      <span key={email} className="recipient-tag">
                        <span className="recipient-tag-text">
                          {r?.name ? `${r.name} <${email}>` : email}
                        </span>
                        <span
                          className="recipient-tag-close"
                          onClick={() => removeRecipient(email)}
                        >
                          x
                        </span>
                      </span>
                    );
                  })}
                  <input
                    type="text"
                    className="recipient-input"
                    placeholder={recipientEmails.length === 0 ? '输入邮箱后按 Enter 添加...' : '添加更多...'}
                    value={recipientInput}
                    onChange={(e) => setRecipientInput(e.target.value)}
                    onKeyDown={handleRecipientKeyDown}
                    onBlur={() => { if (recipientInput.trim()) addRecipient(recipientInput); }}
                  />
                </div>
              </div>
            )}

            <div className="subject-input-group">
              <label>主题:</label>
              <input
                type="text"
                value={template.subject}
                onChange={(e) => setTemplate({ ...template, subject: e.target.value })}
                placeholder="输入邮件主题..."
              />
            </div>

            {editMode === 'builder' ? (
              <Droppable droppableId="canvas">
                {(provided: any, snapshot: any) => (
                  <div
                    className={`canvas-area ${snapshot.isDraggingOver ? 'dragging-over' : ''}`}
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                  >
                    {components.length === 0 ? (
                      <div className="canvas-empty">
                        从左侧拖放组件到这里开始编辑...
                      </div>
                    ) : (
                      components.map((comp, index) => (
                        <Draggable key={comp.id} draggableId={comp.id} index={index}>
                          {(provided: any, snapshot: any) => (
                            <div
                              className={`canvas-component ${selectedComponent?.id === comp.id ? 'selected' : ''} ${snapshot.isDragging ? 'dragging' : ''}`}
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              onClick={() => setSelectedComponent(comp)}
                            >
                              <div
                                className="component-preview"
                                dangerouslySetInnerHTML={{ __html: renderComponentToHTML(comp) }}
                              />
                              <button
                                className="delete-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteComponent(comp.id);
                                }}
                              >
                                x
                              </button>
                            </div>
                          )}
                        </Draggable>
                      ))
                    )}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            ) : (
              <div className="html-preview-area">
                <div dangerouslySetInnerHTML={{ __html: preview }} />
              </div>
            )}
          </div>

          {/* 右侧：属性面板 */}
          <div className={`builder-sidebar-right ${rightCollapsed ? 'collapsed' : ''}`}>
            <button
              className="sidebar-toggle sidebar-toggle-right"
              onClick={() => setRightCollapsed(!rightCollapsed)}
              title={rightCollapsed ? '展开属性面板' : '折叠属性面板'}
            >
              {rightCollapsed ? '◀' : '▶'}
            </button>
            {selectedComponent ? (
              <div className="properties-panel">
                <h4>属性编辑</h4>

                <div className="property-group">
                  <label>内容</label>
                  <textarea
                    value={selectedComponent.content || ''}
                    onChange={(e) => {
                      const updated = { ...selectedComponent, content: e.target.value };
                      setSelectedComponent(updated);
                      setComponents(components.map(c => c.id === selectedComponent.id ? updated : c));
                    }}
                    className="content-editor"
                    placeholder="编辑内容..."
                  />
                </div>

                {selectedComponent.type === 'heading' && (
                  <div className="property-group">
                    <label>标题等级</label>
                    <select
                      value={selectedComponent.properties?.level || 1}
                      onChange={(e) => {
                        const updated = {
                          ...selectedComponent,
                          properties: { ...selectedComponent.properties, level: parseInt(e.target.value) }
                        };
                        setSelectedComponent(updated);
                        setComponents(components.map(c => c.id === selectedComponent.id ? updated : c));
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6].map(level => (
                        <option key={level} value={level}>H{level}</option>
                      ))}
                    </select>
                  </div>
                )}

                {selectedComponent.type === 'button' && (
                  <>
                    <div className="property-group">
                      <label>链接</label>
                      <input
                        type="text"
                        value={selectedComponent.properties?.url || ''}
                        onChange={(e) => {
                          const updated = {
                            ...selectedComponent,
                            properties: { ...selectedComponent.properties, url: e.target.value }
                          };
                          setSelectedComponent(updated);
                          setComponents(components.map(c => c.id === selectedComponent.id ? updated : c));
                        }}
                        placeholder="按钮链接..."
                      />
                    </div>
                    <div className="property-group">
                      <label>背景色</label>
                      <input
                        type="color"
                        value={selectedComponent.properties?.bgColor || '#1890ff'}
                        onChange={(e) => {
                          const updated = {
                            ...selectedComponent,
                            properties: { ...selectedComponent.properties, bgColor: e.target.value }
                          };
                          setSelectedComponent(updated);
                          setComponents(components.map(c => c.id === selectedComponent.id ? updated : c));
                        }}
                      />
                    </div>
                  </>
                )}

                {(selectedComponent.type === 'paragraph' || selectedComponent.type === 'heading') && (
                  <div className="property-group">
                    <label>字体颜色</label>
                    <input
                      type="color"
                      value={selectedComponent.properties?.color || '#333333'}
                      onChange={(e) => {
                        const updated = {
                          ...selectedComponent,
                          properties: { ...selectedComponent.properties, color: e.target.value }
                        };
                        setSelectedComponent(updated);
                        setComponents(components.map(c => c.id === selectedComponent.id ? updated : c));
                      }}
                    />
                  </div>
                )}

                <button
                  onClick={generateAIContent}
                  disabled={aiGenerating}
                  className="ai-generate-btn"
                >
                  {aiGenerating ? '生成中...' : 'AI 生成内容'}
                </button>
              </div>
            ) : (
              <div className="no-selection">
                选择组件以编辑属性
              </div>
            )}

            <div className="placeholders-panel">
              <h4>占位符</h4>
              <div className="placeholders-list">
                {Object.keys(placeholdersByCategory).length === 0 && (
                  <div className="placeholder-empty">暂无可用占位符</div>
                )}
                {Object.entries(placeholdersByCategory).map(([category, items]) => (
                  <div key={category} className="placeholder-group">
                    <div className="placeholder-group-title">
                      {placeholderCategoryLabels[category] || category}
                    </div>
                    {items.map((p) => (
                      <button
                        key={p.id}
                        className="placeholder-btn"
                        onClick={() => insertPlaceholder(p)}
                        title={p.description}
                      >
                        <span className="placeholder-btn-title">{p.display_name}</span>
                        <span className="placeholder-btn-key">{`{{${p.variable_key}}}`}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="preview-panel">
              <h4>预览</h4>
              <div className="preview-content">
                <div dangerouslySetInnerHTML={{ __html: preview }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AI 润色弹窗 */}
      {polishModalVisible && (
        <div className="polish-modal-overlay" onClick={() => !polishing && setPolishModalVisible(false)}>
          <div className="polish-modal" onClick={(e) => e.stopPropagation()}>
            <div className="polish-modal-header">
              <h3>AI 润色</h3>
              <button
                className="polish-modal-close"
                onClick={() => !polishing && setPolishModalVisible(false)}
              >
                x
              </button>
            </div>

            {!polishedResult && !polishing && (
              <div className="polish-modal-body">
                <p className="polish-hint">选择输出语言，AI 将对邮件内容进行格式优化、语气润色，并保留所有占位符。</p>
                <div className="polish-lang-options">
                  <button className="polish-lang-card" onClick={() => handleAiPolish('zh')}>
                    <span className="polish-lang-icon">CN</span>
                    <span className="polish-lang-label">中文邮件</span>
                    <span className="polish-lang-desc">专业中文商务语气</span>
                  </button>
                  <button className="polish-lang-card" onClick={() => handleAiPolish('en')}>
                    <span className="polish-lang-icon">EN</span>
                    <span className="polish-lang-label">英文邮件</span>
                    <span className="polish-lang-desc">Professional English tone</span>
                  </button>
                  <div className="polish-lang-custom">
                    <input
                      type="text"
                      placeholder="其他语言（如：日文、韩文、法文...）"
                      value={customLang}
                      onChange={(e) => setCustomLang(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && customLang.trim()) {
                          handleAiPolish('custom');
                        }
                      }}
                    />
                    <button
                      disabled={!customLang.trim()}
                      onClick={() => handleAiPolish('custom')}
                    >
                      润色
                    </button>
                  </div>
                </div>
              </div>
            )}

            {polishing && (
              <div className="polish-loading">
                <div className="polish-spinner" />
                <p>AI 正在润色中，请稍候...</p>
              </div>
            )}

            {polishedResult && !polishing && (
              <div className="polish-result">
                <div className="polish-result-preview">
                  <h4>润色结果预览</h4>
                  <div
                    className="polish-result-html"
                    dangerouslySetInnerHTML={{ __html: polishedResult }}
                  />
                </div>
                <div className="polish-result-actions">
                  <button className="polish-btn-apply" onClick={applyPolishedContent}>
                    应用到编辑器
                  </button>
                  <button
                    className="polish-btn-retry"
                    onClick={() => setPolishedResult('')}
                  >
                    重新选择
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </DragDropContext>
  );
}
