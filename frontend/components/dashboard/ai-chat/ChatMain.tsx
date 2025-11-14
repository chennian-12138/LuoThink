/**
 * 主聊天组件
 * 整合侧边栏和聊天界面
 */

import React, { useState, useEffect } from 'react';
import { Layout, message, Button } from 'antd';
import { Conversation, ChatMessage } from '@/types/chat';
import { 
  generateId, 
  getConversations, 
  saveConversation,
  getCurrentSession,
  saveCurrentSession
} from '@/utils/chat/chatStorage';
import ChatSidebar from './ChatSidebar';
import ChatInterface from './ChatInterface';
import ApiTest from './ApiTest';

const { Sider, Content } = Layout;

interface ChatMainProps {
  user: any;
  products: any[];
  subscription: any;
  userDetails: any;
}

export const ChatMain: React.FC<ChatMainProps> = ({
  user,
  products,
  subscription,
  userDetails
}) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // 初始化对话
  useEffect(() => {
    initializeConversations();
  }, []);

  const initializeConversations = () => {
    try {
      // 加载现有对话
      const existingConversations = getConversations();
      setConversations(existingConversations);

      // 获取当前会话
      const session = getCurrentSession();
      
      if (session.currentConversationId) {
        // 恢复之前的对话
        const savedConversation = existingConversations.find(
          c => c.id === session.currentConversationId
        );
        if (savedConversation) {
          setCurrentConversation(savedConversation);
        } else {
          // 如果找不到保存的对话，创建新对话
          createNewConversation();
        }
      } else if (existingConversations.length > 0) {
        // 如果有现有对话，选择最新的一个
        setCurrentConversation(existingConversations[0]);
      } else {
        // 创建新对话
        createNewConversation();
      }
    } catch (error) {
      console.error('初始化对话失败:', error);
      createNewConversation();
    }
  };

  // 创建新对话
  const createNewConversation = () => {
    const newConversation: Conversation = {
      id: generateId(),
      title: '新对话',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    setCurrentConversation(newConversation);
    // 保存到本地存储
    saveConversation(newConversation);
    saveCurrentSession(newConversation.id);
  };

  // 处理对话选择
  const handleConversationSelect = (conversation: Conversation) => {
    setCurrentConversation(conversation);
    saveCurrentSession(conversation.id);
  };

  // 处理对话更新
  const handleConversationUpdate = (updatedConversation: Conversation) => {
    setCurrentConversation(updatedConversation);
    
    // 更新对话列表
    const updatedConversations = conversations.map(conv =>
      conv.id === updatedConversation.id ? updatedConversation : conv
    );
    
    // 如果是新对话，添加到列表
    if (!updatedConversations.find(c => c.id === updatedConversation.id)) {
      updatedConversations.unshift(updatedConversation);
    }
    
    setConversations(updatedConversations);
    
    // 保存到本地存储
    saveConversation(updatedConversation);
  };

  // 处理对话删除后的状态更新
  const handleConversationDelete = (deletedConversationId: string) => {
    // 重新加载对话列表
    const updatedConversations = getConversations();
    setConversations(updatedConversations);
    
    // 如果删除的是当前对话，需要选择其他对话
    if (currentConversation && currentConversation.id === deletedConversationId) {
      if (updatedConversations.length > 0) {
        setCurrentConversation(updatedConversations[0]);
        saveCurrentSession(updatedConversations[0].id);
      } else {
        // 如果没有剩余对话，创建新对话
        createNewConversation();
      }
    }
  };

  // 处理新对话
  const handleNewConversation = () => {
    createNewConversation();
  };

  return (
    <div className="flex h-screen bg-white dark:bg-zinc-900 overflow-hidden">
      {/* 固定侧边栏 - 历史记录 */}
      <div className={`${sidebarCollapsed ? 'w-0' : 'w-64'} transition-all duration-300 flex-shrink-0 flex flex-col h-full border-r border-zinc-200 dark:border-zinc-700`}>
        <ChatSidebar
          conversations={conversations}
          onConversationSelect={handleConversationSelect}
          onNewConversation={handleNewConversation}
          onConversationDelete={handleConversationDelete}
          currentConversationId={currentConversation?.id}
        />
      </div>

      {/* 主聊天区域 - 固定布局 */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {currentConversation ? (
          <ChatInterface
            conversation={currentConversation}
            onConversationUpdate={handleConversationUpdate}
            onNewConversation={handleNewConversation}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <h2 className="text-2xl font-bold mb-4 dark:text-white">欢迎使用络思AI助手</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                基于Kimi AI的智能对话系统，支持多轮对话、文件上传和学术讨论
              </p>
              <Button type="primary" size="large" onClick={handleNewConversation}>
                开始新对话
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatMain;
