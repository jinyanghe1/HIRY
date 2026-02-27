export interface SendEmailRouteResponse {
  success?: boolean;
  message?: string;
  data?: {
    sent_count?: number;
    failed_count?: number;
    errors?: Array<{ recipient?: string; error?: string }>;
  };
}

export interface SendEmailFeedback {
  shouldCloseDraft: boolean;
  alertMessage: string;
  isError: boolean;
}

export function getSendEmailFeedback(response: SendEmailRouteResponse): SendEmailFeedback {
  const success = !!response?.success;
  const data = response?.data || {};
  const sentCount = Number(data.sent_count || 0);
  const failedCount = Number(data.failed_count || 0);
  const errors = Array.isArray(data.errors) ? data.errors : [];

  if (!success) {
    return {
      shouldCloseDraft: false,
      isError: true,
      alertMessage: '发送失败: ' + (response?.message || '未知错误'),
    };
  }

  // 严格模式：只要有失败，就停留在草稿页，避免误以为发送完成
  if (failedCount > 0) {
    const errorPreview = errors
      .slice(0, 3)
      .map((e) => {
        const recipient = e?.recipient || 'unknown';
        const error = e?.error || '未知错误';
        return `${recipient}: ${error}`;
      })
      .join('\n');

    const details = errorPreview ? `\n${errorPreview}` : '';
    return {
      shouldCloseDraft: false,
      isError: true,
      alertMessage: `发送失败: ${sentCount} 封成功, ${failedCount} 封失败${details}`,
    };
  }

  return {
    shouldCloseDraft: true,
    isError: false,
    alertMessage: `发送完成: ${sentCount} 封成功, ${failedCount} 封失败`,
  };
}

export default {
  getSendEmailFeedback,
};
