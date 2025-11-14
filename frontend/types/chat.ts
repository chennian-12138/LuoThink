/**
 * 聊天系统类型定义
 * 基于Ant Design X的聊天数据模型
 */

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  attachments?: Attachment[];
  metadata?: MessageMetadata;
  parentId?: string; // 用于支持消息分支
}

export interface Attachment {
  id: string;
  name: string;
  type: 'pdf' | 'image' | 'document' | 'code';
  url: string;
  size: number;
  mimeType: string;
}

export interface MessageMetadata {
  tokens?: number;
  model?: string;
  duration?: number;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  context?: string; // 对话上下文摘要
  tags?: string[];
  isArchived?: boolean;
}

export interface ChatSession {
  currentConversationId?: string;
  conversations: Conversation[];
  settings: ChatSettings;
}

export interface ChatSettings {
  model: string;
  temperature: number;
  maxTokens: number;
  enableFileUpload: boolean;
  enableFormula: boolean;
  enableCodeHighlight: boolean;
}

// Ant Design X 兼容的消息格式
export interface XMessage {
  id: string;
  content: React.ReactNode;
  role: 'user' | 'assistant' | 'system';
  meta?: {
    avatar?: React.ReactNode;
    title?: string;
    time?: string;
    status?: 'loading' | 'success' | 'error';
  };
  extra?: React.ReactNode;
}

// 文件上传相关类型
export interface FileUploadItem {
  uid: string;
  name: string;
  status: 'uploading' | 'done' | 'error';
  percent: number;
  url?: string;
  response?: any;
  error?: any;
}

// 本地存储键名
export const STORAGE_KEYS = {
  CONVERSATIONS: 'luothink_conversations',
  CURRENT_SESSION: 'luothink_current_session',
  CHAT_SETTINGS: 'luothink_chat_settings',
} as const;
