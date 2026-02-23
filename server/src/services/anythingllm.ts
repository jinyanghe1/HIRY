/**
 * AnythingLLM 服务
 * 用于本地化处理会议纪要
 */
import axios from 'axios';
import db from '../database';
import logger from '../logger';

// 定义配置接口
interface AnythingLLMConfig {
  baseUrl: string;
  apiKey?: string;
}

// 获取 AnythingLLM 配置
export function getAnythingLLMConfig(): AnythingLLMConfig | null {
  const stmt = db.prepare('SELECT value FROM config WHERE key = ?');
  const row = stmt.get('anythingllm') as { value: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

// 创建一个 Axios 实例
function createApiClient(config: AnythingLLMConfig) {
  return axios.create({
    baseURL: `${config.baseUrl}/api`,
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey ? { 'Authorization': `Bearer ${config.apiKey}` } : {}),
    },
    timeout: 60000, // 60秒超时
  });
}

// 测试连接
export async function testAnythingLLMConnection(): Promise<{ success: boolean; message: string }> {
  const config = getAnythingLLMConfig();
  if (!config) {
    return { success: false, message: '未配置 AnythingLLM 服务' };
  }

  try {
    const client = createApiClient(config);
    // 尝试获取工作区列表以验证连接
    const response = await client.get('/workspaces');
    if (response.status === 200 && Array.isArray(response.data.workspaces)) {
      return { success: true, message: `连接成功，找到 ${response.data.workspaces.length} 个工作区` };
    }
    return { success: false, message: '连接失败，响应格式不正确' };
  } catch (error: any) {
    logger.error('测试 AnythingLLM 连接失败', { error: error.message });
    return { success: false, message: `连接失败: ${error.message}` };
  }
}

// 创建工作区
export async function createWorkspace(name: string): Promise<string | null> {
  const config = getAnythingLLMConfig();
  if (!config) throw new Error('未配置 AnythingLLM 服务');
  
  const client = createApiClient(config);
  try {
    const response = await client.post('/workspace/new', { name });
    const workspace = response.data.workspace;
    if (workspace && workspace.slug) {
      logger.info('AnythingLLM 工作区创建成功', { name, slug: workspace.slug });
      return workspace.slug;
    }
    return null;
  } catch (error: any) {
    logger.error('AnythingLLM 创建工作区失败', { name, error: error.message });
    throw error;
  }
}

// 上传转写文本
export async function uploadTranscript(workspaceSlug: string, transcript: string, fileName: string): Promise<boolean> {
  const config = getAnythingLLMConfig();
  if (!config) throw new Error('未配置 AnythingLLM 服务');

  const client = createApiClient(config);
  try {
    const response = await client.post(`/workspace/${workspaceSlug}/upload`, {
      documents: [{
        name: fileName,
        content: transcript,
        mimeType: 'text/plain',
      }]
    });

    if (response.status === 200 && response.data.documents) {
      logger.info('AnythingLLM 文本上传成功', { workspaceSlug, fileName });
      return true;
    }
    return false;
  } catch (error: any) {
    logger.error('AnythingLLM 文本上传失败', { workspaceSlug, error: error.message });
    throw error;
  }
}

// 获取摘要
export async function getSummary(workspaceSlug: string, prompt: string): Promise<string | null> {
  const config = getAnythingLLMConfig();
  if (!config) throw new Error('未配置 AnythingLLM 服务');

  const client = createApiClient(config);
  try {
    const response = await client.post(`/workspace/${workspaceSlug}/chat`, {
      message: prompt,
    });
    
    if (response.status === 200 && response.data.textResponse) {
      logger.info('AnythingLLM 摘要获取成功', { workspaceSlug });
      return response.data.textResponse;
    }
    return null;
  } catch (error: any) {
    logger.error('AnythingLLM 摘要获取失败', { workspaceSlug, error: error.message });
    throw error;
  }
}
