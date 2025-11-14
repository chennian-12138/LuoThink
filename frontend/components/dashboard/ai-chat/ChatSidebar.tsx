/**
 * 聊天侧边栏组件
 * 显示对话历史记录和管理功能
 */

import React, { useState, useEffect } from 'react';
import { 
  Button, 
  Input, 
  List, 
  Typography, 
  Dropdown, 
  Menu, 
  Badge,
  Tooltip,
  Empty,
  Spin
} from 'antd';
import { 
  PlusOutlined, 
  SearchOutlined, 
  MoreOutlined, 
  DeleteOutlined,
  ExportOutlined,
  ImportOutlined,
  ClockCircleOutlined,
  TagOutlined,
  StarOutlined,
  StarFilled
} from '@ant-design/icons';
import { Conversation } from '@/types/chat';
import { 
  getConversations, 
  deleteConversation, 
  updateConversationTitle,
  exportConversations,
  importConversations 
} from '@/utils/chat/chatStorage';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

const { Text, Title } = Typography;

interface ChatSidebarProps {
  conversations: Conversation[];
  onConversationSelect: (conversation: Conversation) => void;
  onNewConversation: () => void;
  onConversationDelete?: (conversationId: string) => void;
  currentConversationId?: string;
  className?: string;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  conversations,
  onConversationSelect,
  onNewConversation,
  onConversationDelete,
  currentConversationId,
  className = ''
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  // 当本地存储变化时重新加载（用于处理导入/删除操作）
  useEffect(() => {
    const handleStorageChange = () => {
      // 可以在这里添加额外的逻辑来处理存储变化
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // 过滤对话
  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    conv.messages.some(msg => 
      msg.content.toLowerCase().includes(searchTerm.toLowerCase())
    )
  );

  // 处理对话选择
  const handleConversationClick = (conversation: Conversation) => {
    onConversationSelect(conversation);
  };

  // 处理新建对话
  const handleNewConversation = () => {
    onNewConversation();
  };

  // 处理删除对话
  const handleDeleteConversation = async (conversationId: string, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    
    try {
      await deleteConversation(conversationId);
      
      // 通知父组件对话已删除
      if (onConversationDelete) {
        onConversationDelete(conversationId);
      }
      
      // 如果删除的是当前对话，通知父组件选择其他对话
      if (conversationId === currentConversationId) {
        // 重新获取剩余对话
        const remainingConvs = getConversations();
        if (remainingConvs.length > 0) {
          onConversationSelect(remainingConvs[0]);
        } else {
          onNewConversation();
        }
      }
    } catch (error) {
      console.error('删除对话失败:', error);
    }
  };

  // 处理导出对话
  const handleExport = async () => {
    try {
      const data = exportConversations();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `luothink_conversations_${new Date().toISOString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('导出失败:', error);
    }
  };

  // 处理导入对话
  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const success = importConversations(text);
      if (success) {
        // 导入成功后，父组件会自动更新conversations属性
        // 可以选择导入后自动选择第一个对话
        const updatedConversations = getConversations();
        if (updatedConversations.length > 0) {
          onConversationSelect(updatedConversations[0]);
        }
      }
    } catch (error) {
      console.error('导入失败:', error);
    }
  };

  // 更多操作菜单
  const moreMenu = (
    <Menu>
      <Menu.Item key="export" icon={<ExportOutlined />} onClick={handleExport}>
        导出所有对话
      </Menu.Item>
      <Menu.Item key="import" icon={<ImportOutlined />}>
        <label htmlFor="import-file" className="cursor-pointer">
          导入对话
          <input
            id="import-file"
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImport(file);
            }}
          />
        </label>
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item key="cleanup" disabled>
        清理过期数据
      </Menu.Item>
    </Menu>
  );

  // 对话项操作菜单
  const getConversationMenu = (conversation: Conversation) => (
    <Menu>
      <Menu.Item 
        key="rename" 
        icon={<TagOutlined />}
        onClick={(e) => {
          e.domEvent.stopPropagation();
          // TODO: 实现重命名功能
        }}
      >
        重命名
      </Menu.Item>
      <Menu.Item 
        key="delete" 
        icon={<DeleteOutlined />}
        danger
        onClick={(e) => handleDeleteConversation(conversation.id, e.domEvent)}
      >
        删除
      </Menu.Item>
    </Menu>
  );

  return (
    <div className={`w-full h-full bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-700 flex flex-col ${className}`}>
      {/* 头部 - 减小内边距 */}
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-700">
        <div className="flex items-center justify-between mb-2">
          <Title level={5} className="!mb-0 dark:text-white text-base">
            对话历史
          </Title>
          <Dropdown overlay={moreMenu} trigger={['click']} placement="bottomRight">
            <Button 
              type="text" 
              icon={<MoreOutlined />} 
              size="small"
              className="dark:text-zinc-400"
            />
          </Dropdown>
        </div>
        
        {/* 搜索框 - 减小尺寸 */}
        <Input
          placeholder="搜索对话..."
          prefix={<SearchOutlined />}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="dark:bg-zinc-800 dark:border-zinc-600 dark:text-white text-sm"
          size="small"
        />
        
        {/* 新建对话按钮 - 减小尺寸 */}
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleNewConversation}
          className="w-full mt-2 text-sm"
          size="small"
        >
          新建对话
        </Button>
      </div>

      {/* 对话列表 */}
      <div className="flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="flex justify-center items-center h-32">
            <Spin />
          </div>
        ) : filteredConversations.length === 0 ? (
          <Empty
            description={searchTerm ? "未找到匹配的对话" : "暂无对话记录"}
            className="mt-8"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          >
            {!searchTerm && (
              <Button type="primary" onClick={handleNewConversation}>
                开始新对话
              </Button>
            )}
          </Empty>
        ) : (
          <List
            dataSource={filteredConversations}
            renderItem={(conversation) => (
              <List.Item
                className={`
                  px-3 py-2 rounded-lg cursor-pointer transition-all
                  ${currentConversationId === conversation.id 
                    ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700' 
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800'
                  }
                `}
                onClick={() => handleConversationClick(conversation)}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Text 
                        className="font-medium truncate dark:text-white"
                        style={{ maxWidth: '150px' }}
                      >
                        {conversation.title}
                      </Text>
                      {conversation.messages.length > 0 && (
                        <Badge 
                          count={conversation.messages.length} 
                          size="small"
                          style={{ backgroundColor: '#1890ff' }}
                        />
                      )}
                    </div>
                    <Text type="secondary" className="text-xs">
                      <ClockCircleOutlined className="mr-1" />
                      {formatDistanceToNow(new Date(conversation.updatedAt), { 
                        addSuffix: true,
                        locale: zhCN 
                      })}
                    </Text>
                  </div>
                  
                  <Dropdown 
                    overlay={getConversationMenu(conversation)} 
                    trigger={['click']}
                    placement="bottomRight"
                  >
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      size="small"
                      onClick={(e) => e.stopPropagation()}
                      className="ml-2 dark:text-zinc-400"
                    />
                  </Dropdown>
                </div>
              </List.Item>
            )}
            className="chat-sidebar-list"
          />
        )}
      </div>

      {/* 底部统计 */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-700">
        <Text type="secondary" className="text-xs">
          共 {conversations.length} 个对话
        </Text>
      </div>
    </div>
  );
};

export default ChatSidebar;
