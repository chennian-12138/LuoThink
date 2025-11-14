'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Search, 
  Clock, 
  MessageSquare, 
  Trash2, 
  Download,
  Filter,
  Calendar,
  BarChart3,
  TrendingUp,
  ExternalLink
} from 'lucide-react';
import { Conversation } from '@/types/chat';
import { 
  getConversations, 
  deleteConversation, 
  exportConversations
} from '@/utils/chat/chatStorage';
import { message, Empty, Spin } from 'antd';
import { format, formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { useRouter } from 'next/navigation';

export default function HistoryTab() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [filteredConversations, setFilteredConversations] = useState<Conversation[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [loading, setLoading] = useState(true);
  const [selectedConversations, setSelectedConversations] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'messages'>('updated');
  const router = useRouter();

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = () => {
    try {
      setLoading(true);
      const loadedConversations = getConversations();
      setConversations(loadedConversations);
      setFilteredConversations(loadedConversations);
    } catch (error) {
      console.error('加载对话历史失败:', error);
      message.error('加载历史记录失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    filterAndSortConversations();
  }, [conversations, searchTerm, dateFilter, sortBy]);

  const filterAndSortConversations = () => {
    let filtered = [...conversations];

    // 搜索过滤
    if (searchTerm) {
      filtered = filtered.filter(conv =>
        conv.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        conv.messages.some(msg => 
          msg.content.toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    }

    // 日期过滤
    const now = new Date();
    switch (dateFilter) {
      case 'today':
        filtered = filtered.filter(conv => 
          new Date(conv.updatedAt).toDateString() === now.toDateString()
        );
        break;
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(conv => 
          new Date(conv.updatedAt) >= weekAgo
        );
        break;
      case 'month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(conv => 
          new Date(conv.updatedAt) >= monthAgo
        );
        break;
    }

    // 排序
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'updated':
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        case 'created':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'messages':
          return b.messages.length - a.messages.length;
        default:
          return 0;
      }
    });

    setFilteredConversations(filtered);
  };

  const handleDeleteConversation = async (conversationId: string) => {
    try {
      await deleteConversation(conversationId);
      message.success('对话已删除');
      loadConversations();
    } catch (error) {
      console.error('删除对话失败:', error);
      message.error('删除失败');
    }
  };

  const handleViewConversation = (conversation: Conversation) => {
    // 保存当前对话ID到localStorage，然后跳转到AI聊天页面
    localStorage.setItem('luothink_current_session', JSON.stringify({
      currentConversationId: conversation.id,
      lastActive: new Date().toISOString()
    }));
    
    // 跳转到AI聊天页面
    router.push('/dashboard/ai-chat');
    message.success('正在跳转到对话页面...');
  };

  const handleBatchDelete = () => {
    if (selectedConversations.size === 0) {
      message.warning('请选择要删除的对话');
      return;
    }

    // TODO: 实现批量删除确认对话框
    message.info('批量删除功能开发中...');
  };

  const handleExportHistory = () => {
    try {
      const data = exportConversations();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `conversation_history_${format(new Date(), 'yyyy-MM-dd')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      message.success('历史记录已导出');
    } catch (error) {
      console.error('导出失败:', error);
      message.error('导出失败');
    }
  };

  const handleNewConversation = () => {
    // 清除当前会话，创建新对话
    localStorage.removeItem('luothink_current_session');
    router.push('/dashboard/ai-chat');
    message.success('正在创建新对话...');
  };

  const handleConversationSelect = (conversationId: string, selected: boolean) => {
    const newSelected = new Set(selectedConversations);
    if (selected) {
      newSelected.add(conversationId);
    } else {
      newSelected.delete(conversationId);
    }
    setSelectedConversations(newSelected);
  };

  const formatConversationTime = (date: Date) => {
    return formatDistanceToNow(date, { 
      addSuffix: true,
      locale: zhCN 
    });
  };

  const getActivityStats = () => {
    const totalMessages = conversations.reduce((sum, conv) => sum + conv.messages.length, 0);
    const avgMessages = conversations.length > 0 ? Math.round(totalMessages / conversations.length) : 0;
    const todayMessages = conversations
      .filter(conv => new Date(conv.updatedAt).toDateString() === new Date().toDateString())
      .reduce((sum, conv) => sum + conv.messages.length, 0);
    
    return { totalMessages, avgMessages, todayMessages };
  };

  const stats = getActivityStats();

  if (loading) {
    return (
      <Card className="p-12 dark:border-zinc-800">
        <div className="flex justify-center items-center">
          <Spin size="large" />
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      {/* 页面标题 */}
      <div>
        <h1 className="text-3xl font-bold text-foreground dark:text-white mb-2">
          对话历史
        </h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400">
          查看和管理您与AI助手的所有对话记录
        </p>
      </div>

      {/* 统计卡片 - 更大气 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="p-6 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">总对话数</p>
              <p className="text-3xl font-bold text-foreground dark:text-white">
                {conversations.length}
              </p>
            </div>
            <MessageSquare className="h-8 w-8 text-blue-500" />
          </div>
        </Card>
        
        <Card className="p-6 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">总消息数</p>
              <p className="text-3xl font-bold text-foreground dark:text-white">
                {stats.totalMessages}
              </p>
            </div>
            <BarChart3 className="h-8 w-8 text-green-500" />
          </div>
        </Card>
        
        <Card className="p-6 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">平均消息数</p>
              <p className="text-3xl font-bold text-foreground dark:text-white">
                {stats.avgMessages}
              </p>
            </div>
            <TrendingUp className="h-8 w-8 text-purple-500" />
          </div>
        </Card>
        
        <Card className="p-6 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">今日消息</p>
              <p className="text-3xl font-bold text-foreground dark:text-white">
                {stats.todayMessages}
              </p>
            </div>
            <Calendar className="h-8 w-8 text-orange-500" />
          </div>
        </Card>
      </div>

      {/* 搜索和筛选工具栏 - 更大气 */}
      <Card className="p-6 dark:border-zinc-800">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-zinc-400" />
            <Input
              placeholder="搜索对话标题或内容..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-12 text-lg py-3"
            />
          </div>
          
          <div className="flex gap-3">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as any)}
              className="px-4 py-3 border rounded-lg bg-background dark:bg-zinc-800 dark:border-zinc-700 text-base"
            >
              <option value="all">全部时间</option>
              <option value="today">今天</option>
              <option value="week">最近一周</option>
              <option value="month">最近一月</option>
            </select>
            
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-4 py-3 border rounded-lg bg-background dark:bg-zinc-800 dark:border-zinc-700 text-base"
            >
              <option value="updated">按更新时间</option>
              <option value="created">按创建时间</option>
              <option value="messages">按消息数量</option>
            </select>
            
            <Button
              variant="outline"
              size="lg"
              onClick={handleExportHistory}
              className="px-6"
            >
              <Download className="h-5 w-5 mr-2" />
              导出
            </Button>
            
            {selectedConversations.size > 0 && (
              <Button
                variant="outline"
                size="lg"
                onClick={handleBatchDelete}
                className="px-6 text-red-600 hover:text-red-700"
              >
                <Trash2 className="h-5 w-5 mr-2" />
                删除 ({selectedConversations.size})
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* 新建对话按钮 - 添加在顶部 */}
      <div className="flex justify-between items-center">
        <div>
          <p className="text-lg text-zinc-600 dark:text-zinc-400">
            找到 <span className="font-semibold text-foreground dark:text-white">{filteredConversations.length}</span> 个对话
          </p>
          {selectedConversations.size > 0 && (
            <p className="text-lg text-zinc-600 dark:text-zinc-400">
              已选择 <span className="font-semibold text-blue-600 dark:text-blue-400">{selectedConversations.size}</span> 个
            </p>
          )}
        </div>
        <Button
          size="lg"
          onClick={handleNewConversation}
          className="px-6"
        >
          <MessageSquare className="h-5 w-5 mr-2" />
          新建对话
        </Button>
      </div>

      {/* 对话历史列表 - 更大气 */}
      <Card className="dark:border-zinc-800">
        {filteredConversations.length === 0 ? (
          <div className="p-12">
            <Empty
              description={searchTerm ? "未找到匹配的对话" : "暂无对话记录"}
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            >
              {!searchTerm && (
                <div className="text-center">
                  <p className="text-zinc-500 dark:text-zinc-400 mb-4">
                    开始与AI助手对话，您的历史记录将显示在这里
                  </p>
                  <Button size="lg" onClick={handleNewConversation}>
                    开始新对话
                  </Button>
                </div>
              )}
            </Empty>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-700">
            {filteredConversations.map((conversation) => (
              <div
                key={conversation.id}
                className="p-6 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all duration-200"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4 flex-1">
                    <input
                      type="checkbox"
                      checked={selectedConversations.has(conversation.id)}
                      onChange={(e) => handleConversationSelect(conversation.id, e.target.checked)}
                      className="mt-1 h-5 w-5"
                    />
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-lg text-foreground dark:text-white truncate">
                          {conversation.title}
                        </h3>
                        <Badge variant="secondary" className="text-sm">
                          {conversation.messages.length} 条消息
                        </Badge>
                        {conversation.messages.length > 10 && (
                          <Badge variant="default" className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                            活跃
                          </Badge>
                        )}
                      </div>
                      
                      <p className="text-base text-zinc-600 dark:text-zinc-400 line-clamp-2 mb-3">
                        {conversation.messages.length > 0
                          ? conversation.messages[conversation.messages.length - 1].content
                          : '暂无消息内容'}
                      </p>
                      
                      <div className="flex items-center gap-6 text-sm text-zinc-500 dark:text-zinc-400">
                        <span className="flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          {formatConversationTime(conversation.updatedAt)}
                        </span>
                        <span className="flex items-center gap-2">
                          <MessageSquare className="h-4 w-4" />
                          {conversation.messages.length} 条消息
                        </span>
                        <span className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          {format(new Date(conversation.createdAt), 'yyyy年MM月dd日')}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 ml-4">
                    <Button
                      variant="ghost"
                      size="lg"
                      onClick={() => handleViewConversation(conversation)}
                      className="px-6"
                    >
                      <ExternalLink className="h-5 w-5 mr-2" />
                      查看对话
                    </Button>
                    <Button
                      variant="ghost"
                      size="lg"
                      onClick={() => handleDeleteConversation(conversation.id)}
                      className="px-4 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
