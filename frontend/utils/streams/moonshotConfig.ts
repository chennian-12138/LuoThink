/**
 * Kimi (Moonshot) API 配置
 * 模型名称映射和API配置
 */

export const MOONSHOT_MODELS = {
  // 映射OpenAI模型到Kimi模型
  'gpt-3.5-turbo': 'moonshot-v1-8k',
  'gpt-4': 'moonshot-v1-32k',
  'gpt-4-1106-preview': 'moonshot-v1-128k',
  // 默认模型
  'default': 'moonshot-v1-8k'
} as const;

export type OpenAIModel = keyof typeof MOONSHOT_MODELS;

/**
 * 获取对应的Kimi模型名称
 */
export function getMoonshotModel(openAIModel: string): string {
  return MOONSHOT_MODELS[openAIModel as OpenAIModel] || MOONSHOT_MODELS.default;
}

/**
 * Kimi API配置
 */
export const MOONSHOT_CONFIG = {
  baseURL: 'https://api.moonshot.cn/v1',
  endpoints: {
    chatCompletions: '/chat/completions'
  },
  headers: {
    'Content-Type': 'application/json',
  }
} as const;
