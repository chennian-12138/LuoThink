/**
 * 主聊天界面组件
 * 基于Ant Design的现代化聊天界面
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Button, 
  Space, 
  Typography, 
  Tooltip,
  message,
  List,
  Avatar,
  Input,
  Spin
} from 'antd';
import { 
  PaperClipOutlined,
  ClearOutlined,
  ExportOutlined,
  ReloadOutlined,
  SendOutlined,
  UserOutlined,
  RobotOutlined,
  BugOutlined
} from '@ant-design/icons';
import { Conversation, ChatMessage, ChatSettings } from '@/types/chat';
import { 
  generateId, 
  generateConversationTitle,
  saveConversation,
  saveCurrentSession,
  getChatSettings
} from '@/utils/chat/chatStorage';
import { OpenAIStream } from '@/utils/streams/chatStream';
import { getMoonshotModel } from '@/utils/streams/moonshotConfig';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/cjs/styles/prism';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import 'katex/dist/katex.min.css';
import '@/styles/chat.css';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface ChatInterfaceProps {
  conversation: Conversation;
  onConversationUpdate: (conversation: Conversation) => void;
  onNewConversation: () => void;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({
  conversation,
  onConversationUpdate,
  onNewConversation
}) => {
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<ChatSettings>(getChatSettings());
  const [inputValue, setInputValue] = useState('');
  const [streamingContent, setStreamingContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 检测深色主题
  useEffect(() => {
    const checkDarkMode = () => {
      const isDark = document.documentElement.classList.contains('dark') || 
                     window.matchMedia('(prefers-color-scheme: dark)').matches;
      setIsDarkMode(isDark);
    };

    checkDarkMode();
    
    // 监听主题变化
    const observer = new MutationObserver(checkDarkMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', checkDarkMode);

    return () => {
      observer.disconnect();
      mediaQuery.removeEventListener('change', checkDarkMode);
    };
  }, []);

  // 滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation.messages, streamingContent]);

  // 渲染消息内容（支持Markdown、数学公式和代码高亮）
  const renderMessageContent = (content: string) => {
    return (
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          code: ({ inline, className, children, ...props }: any) => {
            const match = /language-(\w+)/.exec(className || '');
            return !inline && match ? (
              <div className="code-block">
                <div className="code-header">
                  <span className="code-language">{match[1]}</span>
                  <Button
                    size="small"
                    type="text"
                    onClick={() => {
                      navigator.clipboard.writeText(String(children).replace(/\n$/, ''));
                      message.success('代码已复制到剪贴板');
                    }}
                  >
                    复制
                  </Button>
                </div>
                <SyntaxHighlighter
                  style={isDarkMode ? oneDark : oneLight}
                  language={match[1]}
                  PreTag="div"
                  showLineNumbers={true}
                  customStyle={{
                    margin: 0,
                    borderRadius: '0 0 8px 8px',
                    fontSize: '14px',
                    lineHeight: '1.5',
                    backgroundColor: isDarkMode ? '#0f172a' : '#ffffff',
                  }}
                >
                  {String(children).replace(/\n$/, '')}
                </SyntaxHighlighter>
              </div>
            ) : (
              <code className={`${className} inline-code`} {...props}>
                {children}
              </code>
            );
          },
          img: ({ src, alt }) => (
            <img 
              src={src} 
              alt={alt} 
              style={{ maxWidth: '100%', borderRadius: '8px', margin: '8px 0' }} 
            />
          ),
          table: ({ children }) => (
            <table className="markdown-table">
              {children}
            </table>
          ),
          h1: ({ children }) => <h1 className="text-2xl font-bold mt-4 mb-2">{children}</h1>,
          h2: ({ children }) => <h2 className="text-xl font-bold mt-3 mb-2">{children}</h2>,
          h3: ({ children }) => <h3 className="text-lg font-bold mt-2 mb-1">{children}</h3>,
          p: ({ children }) => <p className="mb-2 leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc list-inside mb-2">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal list-inside mb-2">{children}</ol>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-blue-400 pl-4 my-2 italic bg-blue-50 dark:bg-blue-900/20">
              {children}
            </blockquote>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    );
  };

  // 处理发送消息
  const handleSend = useCallback(async () => {
    if (!inputValue.trim() || loading || isStreaming) return;

    const content = inputValue.trim();
    setInputValue('');
    setLoading(true);
    setIsStreaming(true);
    setStreamingContent('');
    
    // 创建用户消息
    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: content,
      timestamp: new Date(),
    };

    // 更新对话
    const updatedConversation = {
      ...conversation,
      messages: [...conversation.messages, userMessage],
      updatedAt: new Date(),
    };

    // 如果是第一条消息，生成标题
    if (updatedConversation.messages.length === 1) {
      updatedConversation.title = generateConversationTitle(content);
    }

    onConversationUpdate(updatedConversation);

    try {
      console.log('开始调用Kimi API...');
      console.log('API Key存在:', !!process.env.NEXT_PUBLIC_MOONSHOT_API_KEY);
      console.log('模型:', settings.model);
      
      // 创建AbortController用于取消请求
      abortControllerRef.current = new AbortController();
      
      // 构建消息历史（包含上下文）
      const messageHistory = updatedConversation.messages.slice(-10).map(msg => ({
        role: msg.role,
        content: msg.content,
      }));
      
      console.log('消息历史长度:', messageHistory.length);

      // 调用Kimi API - 添加超时和更详细的错误处理
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30秒超时

      const stream = await OpenAIStream(
        content,
        settings.model,
        process.env.NEXT_PUBLIC_MOONSHOT_API_KEY,
        messageHistory
      );
      
      clearTimeout(timeoutId);
      console.log('API调用成功，开始处理流式响应...');

      // 创建AI响应消息
      const aiMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: '',
        timestamp: new Date(),
      };

      updatedConversation.messages.push(aiMessage);
      onConversationUpdate(updatedConversation);

      // 处理流式响应
      const reader = stream.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let fullContent = '';

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        const chunkValue = decoder.decode(value);
        fullContent += chunkValue;

        // 实时更新流式内容
        setStreamingContent(fullContent);

        // 更新AI消息内容
        const streamingConversation = {
          ...updatedConversation,
          messages: updatedConversation.messages.map(msg =>
            msg.id === aiMessage.id
              ? { ...msg, content: fullContent }
              : msg
          ),
        };

        onConversationUpdate(streamingConversation);
      }

      // 保存对话到本地存储
      saveConversation(updatedConversation);
      saveCurrentSession(updatedConversation.id);

    } catch (error) {
      console.error('发送消息失败:', error);
      console.error('错误详情:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      
      // 显示详细的错误信息
      let errorMessage = '发送消息失败';
      if (error.message.includes('Failed to fetch')) {
        errorMessage = '网络连接失败，请检查网络连接';
      } else if (error.message.includes('401')) {
        errorMessage = 'API密钥无效，请检查配置';
      } else if (error.message.includes('429')) {
        errorMessage = '请求过于频繁，请稍后再试';
      } else if (error.message.includes('500')) {
        errorMessage = '服务器内部错误，请稍后再试';
      } else {
        errorMessage = `发送失败: ${error.message}`;
      }
      
      // 更新错误状态
      const errorConversation = {
        ...updatedConversation,
        messages: updatedConversation.messages.map(msg =>
          msg.id === userMessage.id
            ? { ...msg, metadata: { ...msg.metadata, error: errorMessage } }
            : msg
        ),
      };
      
      onConversationUpdate(errorConversation);
      message.error(errorMessage);
    } finally {
      setLoading(false);
      setIsStreaming(false);
      setStreamingContent('');
      abortControllerRef.current = null;
    }
  }, [conversation, loading, isStreaming, inputValue, settings, onConversationUpdate]);

  // 处理输入框回车
  const handleInputPressEnter = (e: React.KeyboardEvent) => {
    if (!e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 处理文件上传
  const handleFileUpload = (file: File) => {
    const isLt10M = file.size / 1024 / 1024 < 10;
    if (!isLt10M) {
      message.error('文件大小不能超过10MB');
      return false;
    }

    // 支持文件类型检查
    const supportedTypes = [
      'text/plain',
      'text/markdown',
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/gif',
    ];

    if (!supportedTypes.includes(file.type)) {
      message.error('不支持的文件类型');
      return false;
    }

    message.success(`文件 ${file.name} 上传成功`);
    return true;
  };

  // 处理清空对话
  const handleClear = () => {
    const clearedConversation = {
      ...conversation,
      messages: [],
      updatedAt: new Date(),
    };
    onConversationUpdate(clearedConversation);
    message.success('对话已清空');
  };

  // 处理导出当前对话
  const handleExport = () => {
    const data = JSON.stringify(conversation, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${conversation.title}_${new Date().toISOString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 获取所有消息（包括流式消息）
  const displayMessages = [...conversation.messages];
  if (isStreaming && streamingContent) {
    displayMessages.push({
      id: 'streaming',
      role: 'assistant',
      content: streamingContent,
      timestamp: new Date(),
    });
  }

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-zinc-900">
      {/* 固定头部工具栏 */}
      <div className="flex-shrink-0 p-3 border-b border-zinc-200 dark:border-zinc-700 flex items-center justify-between bg-white dark:bg-zinc-900">
        <div className="flex items-center gap-2">
          <Title level={5} className="!mb-0 dark:text-white text-base">
            {conversation.title}
          </Title>
          <Text type="secondary" className="text-xs">
            {conversation.messages.length} 条消息
          </Text>
        </div>
        <Space size="small">
          <Button
            icon={<ReloadOutlined />}
            onClick={onNewConversation}
            className="dark:text-white text-sm"
            size="small"
          >
            新对话
          </Button>
          <Tooltip title="清空对话">
            <Button
              icon={<ClearOutlined />}
              type="text"
              onClick={handleClear}
              size="small"
            />
          </Tooltip>
          <Tooltip title="导出对话">
            <Button
              icon={<ExportOutlined />}
              type="text"
              onClick={handleExport}
              size="small"
            />
          </Tooltip>
        </Space>
      </div>

      {/* 可滚动消息列表区域 - 唯一滚动区域 */}
      <div className="flex-1 overflow-y-auto p-3 chat-messages-container">
        <List
          dataSource={displayMessages}
          renderItem={(msg) => (
            <List.Item
              className={`mb-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div className={`flex items-start gap-2 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <Avatar
                  icon={msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
                  className={`${msg.role === 'user' ? 'bg-blue-500' : 'bg-green-500'}`}
                  size="small"
                />
                <div className={`p-2 rounded-lg message-bubble ${
                  msg.role === 'user' 
                    ? 'bg-blue-500 text-white' 
                    : 'bg-gray-100 dark:bg-gray-700'
                }`}>
                  <div className="mb-1">
                    <Text strong className={msg.role === 'user' ? 'text-white' : ''}>
                      {msg.role === 'user' ? '用户' : 'Kimi AI'}
                    </Text>
                    <Text type="secondary" className="ml-1 text-xs">
                      {formatDistanceToNow(new Date(msg.timestamp), { 
                        addSuffix: true,
                        locale: zhCN 
                      })}
                    </Text>
                  </div>
                  <div className="prose prose-sm max-w-none dark:prose-invert message-content text-sm">
                    {renderMessageContent(msg.content)}
                  </div>
                </div>
              </div>
            </List.Item>
          )}
          className="message-list"
        />
        <div ref={messagesEndRef} />
      </div>

      {/* 固定输入框区域 */}
      <div className="flex-shrink-0 p-3 border-t border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900">
        <div className="flex gap-2">
          <TextArea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onPressEnter={handleInputPressEnter}
            placeholder="输入消息，支持Markdown格式。Shift+Enter换行"
            autoSize={{ minRows: 1, maxRows: 4 }}
            disabled={loading || isStreaming}
            className="dark:bg-gray-800 dark:border-gray-600 dark:text-white text-sm"
            size="small"
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            loading={loading || isStreaming}
            disabled={!inputValue.trim()}
            className="self-end text-sm"
            size="small"
          >
            发送
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;
