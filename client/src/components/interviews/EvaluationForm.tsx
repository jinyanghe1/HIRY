/**
 * 面试评价表单组件
 * 用于填写已完成面试的评价意见与评分
 */

import { Button, Form, Input, InputNumber, Modal, Spin, message } from 'antd';
import { useEffect, useState } from 'react';
import { interviewApi } from '../../api';

interface EvaluationFormProps {
  interview_id: string;
  candidate_name: string;
  candidate_email: string;
  position: string;
  onClose: () => void;
  onSaveSuccess: () => void;
}

const EvaluationForm: React.FC<EvaluationFormProps> = ({
  interview_id,
  candidate_name,
  candidate_email,
  position,
  onClose,
  onSaveSuccess,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // 初始化：加载现有评价数据
  useEffect(() => {
    const loadEvaluation = async () => {
      try {
        const res = await interviewApi.getEvaluation(interview_id);
        if (res.data?.evaluation) {
          form.setFieldsValue({
            evaluator_name: res.data.evaluation.evaluator_name,
            evaluation_comment: res.data.evaluation.evaluation_comment,
            rating: res.data.evaluation.rating,
          });
        }
      } catch (error) {
        console.error('加载评价失败:', error);
      } finally {
        setInitialLoading(false);
      }
    };

    loadEvaluation();
  }, [interview_id, form]);

  // 处理表单提交
  const handleSubmit = async (values: any) => {
    try {
      setLoading(true);
      
      await interviewApi.saveEvaluation(interview_id, {
        evaluator_name: values.evaluator_name || '',
        evaluation_comment: values.evaluation_comment,
        rating: values.rating || 0,
      });

      message.success('评价已保存');
      onSaveSuccess();
      onClose();
    } catch (error: any) {
      message.error(error.message || '保存评价失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title="填写面试评价"
      open={true}
      onCancel={onClose}
      width={500}
      footer={[
        <Button key="cancel" onClick={onClose}>
          取消
        </Button>,
        <Button
          key="submit"
          type="primary"
          loading={loading}
          onClick={() => form.submit()}
        >
          保存
        </Button>,
      ]}
    >
      <Spin spinning={initialLoading}>
        {/* 候选人信息展示 */}
        <div
          style={{
            marginBottom: '20px',
            padding: '12px',
            backgroundColor: '#f5f5f5',
            borderRadius: '4px',
          }}
        >
          <p>
            <strong>候选人：</strong> {candidate_name}
          </p>
          <p>
            <strong>邮箱：</strong> {candidate_email}
          </p>
          <p>
            <strong>岗位：</strong> {position}
          </p>
        </div>

        {/* 评价表单 */}
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          requiredMark="optional"
        >
          <Form.Item
            label="评价人（可选）"
            name="evaluator_name"
            tooltip="请输入进行面试评价的人员名称"
          >
            <Input placeholder="e.g. HR Manager, 张三" />
          </Form.Item>

          <Form.Item
            label="评价意见"
            name="evaluation_comment"
            rules={[
              {
                required: true,
                message: '请输入面试评价意见',
              },
              {
                min: 5,
                message: '评价意见至少需要5个字符',
              },
            ]}
          >
            <Input.TextArea
              rows={4}
              placeholder="请输入对候选人的面试评价意见，如优势、不足、建议等..."
            />
          </Form.Item>

          <Form.Item
            label="评分（可选）"
            name="rating"
            tooltip="1-5 分，1为最低，5为最高"
          >
            <InputNumber
              min={0}
              max={5}
              step={1}
              placeholder="1-5"
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Form>
      </Spin>
    </Modal>
  );
};

export default EvaluationForm;
