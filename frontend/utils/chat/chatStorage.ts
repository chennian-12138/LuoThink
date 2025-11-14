/**
 * 聊天数据存储管理
 * 负责对话历史的本地存储和检索
 */

import { Conversation, ChatSession, ChatSettings, STORAGE_KEYS } from '@/types/chat';

/**
 * 生成唯一ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 生成对话标题（基于第一条用户消息）
 */
export function generateConversationTitle(firstMessage: string): string {
  if (!firstMessage) return '新对话';
  
  // 取前50个字符，移除特殊字符
  const cleanText = firstMessage.replace(/[#*`>\n]/g, '').trim();
  return cleanText.length > 50 ? cleanText.substring(0, 50) + '...' : cleanText;
}

/**
 * 保存对话到本地存储
 */
export function saveConversation(conversation: Conversation): void {
  try {
    const conversations = getConversations();
    const existingIndex = conversations.findIndex(c => c.id === conversation.id);
    
    if (existingIndex >= 0) {
      conversations[existingIndex] = conversation;
    } else {
      conversations.unshift(conversation); // 新对话放在最前面
    }
    
    // 限制保存的对话数量（最多50个）
    const trimmedConversations = conversations.slice(0, 50);
    
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(trimmedConversations));
  } catch (error) {
    console.error('保存对话失败:', error);
  }
}

/**
 * 获取所有对话
 */
export function getConversations(): Conversation[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    if (!stored) return [];
    
    const conversations = JSON.parse(stored);
    // 恢复日期对象
    return conversations.map((conv: any) => ({
      ...conv,
      createdAt: new Date(conv.createdAt),
      updatedAt: new Date(conv.updatedAt),
      messages: conv.messages.map((msg: any) => ({
        ...msg,
        timestamp: new Date(msg.timestamp)
      }))
    }));
  } catch (error) {
    console.error('获取对话失败:', error);
    return [];
  }
}

/**
 * 获取单个对话
 */
export function getConversation(id: string): Conversation | null {
  const conversations = getConversations();
  return conversations.find(c => c.id === id) || null;
}

/**
 * 删除对话
 */
export function deleteConversation(id: string): void {
  try {
    const conversations = getConversations();
    const filtered = conversations.filter(c => c.id !== id);
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(filtered));
  } catch (error) {
    console.error('删除对话失败:', error);
  }
}

/**
 * 更新对话标题
 */
export function updateConversationTitle(id: string, title: string): void {
  const conversation = getConversation(id);
  if (conversation) {
    conversation.title = title;
    conversation.updatedAt = new Date();
    saveConversation(conversation);
  }
}

/**
 * 保存当前会话状态
 */
export function saveCurrentSession(currentConversationId?: string): void {
  try {
    const session = {
      currentConversationId,
      lastActive: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.CURRENT_SESSION, JSON.stringify(session));
  } catch (error) {
    console.error('保存会话状态失败:', error);
  }
}

/**
 * 获取当前会话状态
 */
export function getCurrentSession(): { currentConversationId?: string; lastActive?: string } {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_SESSION);
    return stored ? JSON.parse(stored) : {};
  } catch (error) {
    console.error('获取会话状态失败:', error);
    return {};
  }
}

/**
 * 保存聊天设置
 */
export function saveChatSettings(settings: ChatSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CHAT_SETTINGS, JSON.stringify(settings));
  } catch (error) {
    console.error('保存设置失败:', error);
  }
}

/**
 * 获取聊天设置
 */
export function getChatSettings(): ChatSettings {
  const defaultSettings: ChatSettings = {
    model: 'gpt-3.5-turbo',
    temperature: 0.7,
    maxTokens: 2000,
    enableFileUpload: true,
    enableFormula: true,
    enableCodeHighlight: true,
  };

  try {
    const stored = localStorage.getItem(STORAGE_KEYS.CHAT_SETTINGS);
    return stored ? { ...defaultSettings, ...JSON.parse(stored) } : defaultSettings;
  } catch (error) {
    console.error('获取设置失败:', error);
    return defaultSettings;
  }
}

/**
 * 清理过期数据（可选功能）
 */
export function cleanupExpiredData(): void {
  try {
    const conversations = getConversations();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    // 删除30天前的对话
    const filtered = conversations.filter(conv => 
      new Date(conv.updatedAt) > thirtyDaysAgo
    );
    
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(filtered));
  } catch (error) {
    console.error('清理过期数据失败:', error);
  }
}

/**
 * 导出对话数据
 */
export function exportConversations(): string {
  const conversations = getConversations();
  return JSON.stringify(conversations, null, 2);
}

/**
 * 导入对话数据
 */
export function importConversations(jsonString: string): boolean {
  try {
    const conversations = JSON.parse(jsonString);
    localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
    return true;
  } catch (error) {
    console.error('导入对话数据失败:', error);
    return false;
  }
}
