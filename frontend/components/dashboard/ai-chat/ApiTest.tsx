/**
 * API连接测试组件
 * 用于诊断Kimi API连接问题
 */

import React, { useState } from 'react';
import { Button, Card, Space, Typography, Alert } from 'antd';
import { ApiOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

interface ApiTestProps {
  onTestComplete?: (result: boolean) => void;
}

export const ApiTest: React.FC<ApiTestProps> = ({ onTestComplete }) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<boolean | null>(null);
  const [errorDetails, setErrorDetails] = useState<string>('');

  const testApiConnection = async () => {
    setTesting(true);
    setTestResult(null);
    setErrorDetails('');

    try {
      console.log('开始测试Kimi API连接...');
      console.log('环境变量检查:');
      console.log('- NEXT_PUBLIC_MOONSHOT_API_KEY:', !!process.env.NEXT_PUBLIC_MOONSHOT_API_KEY);
      console.log('- API Key长度:', process.env.NEXT_PUBLIC_MOONSHOT_API_KEY?.length);

      // 简单的API连接测试
      const response = await fetch('https://api.moonshot.cn/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_MOONSHOT_API_KEY}`,
          'Content-Type': 'application/json',
        },
      });

      console.log('API响应状态:', response.status);
      console.log('API响应头:', Object.fromEntries(response.headers.entries()));

      if (response.ok) {
        const data = await response.json();
        console.log('API响应数据:', data);
        setTestResult(true);
        onTestComplete?.(true);
      } else {
        const errorText = await response.text();
        console.error('API响应错误:', errorText);
        setTestResult(false);
        setErrorDetails(`HTTP ${response.status}: ${errorText}`);
        onTestComplete?.(false);
      }
    } catch (error) {
      console.error('API连接测试失败:', error);
      setTestResult(false);
      setErrorDetails(error.message);
      onTestComplete?.(false);
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card 
      title={
        <Space>
          <ApiOutlined />
          <span>Kimi API连接测试</span>
        </Space>
      }
      className="mb-4"
    >
      <Space direction="vertical" style={{ width: '100%' }}>
        <Text type="secondary">
          点击测试按钮检查与Kimi API的连接状态
        </Text>
        
        <Space>
          <Button
            type="primary"
            icon={<ApiOutlined />}
            onClick={testApiConnection}
            loading={testing}
          >
            测试连接
          </Button>
        </Space>

        {testResult !== null && (
          <Alert
            message={
              testResult ? (
                <Space>
                  <CheckCircleOutlined style={{ color: '#52c41a' }} />
                  <Text>API连接正常</Text>
                </Space>
              ) : (
                <Space>
                  <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                  <Text>API连接失败</Text>
                </Space>
              )
            }
            description={testResult ? 
              'Kimi API连接成功，可以正常使用聊天功能' : 
              `连接失败: ${errorDetails || '请检查网络连接和API密钥配置'}`
            }
            type={testResult ? 'success' : 'error'}
            showIcon={false}
          />
        )}

        <div style={{ marginTop: 16 }}>
          <Title level={5}>调试信息：</Title>
          <Text type="secondary" style={{ fontSize: 12 }}>
            API密钥状态: {process.env.NEXT_PUBLIC_MOONSHOT_API_KEY ? '已配置' : '未配置'}
          </Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            API端点: https://api.moonshot.cn/v1/chat/completions
          </Text>
        </div>
      </Space>
    </Card>
  );
};

export default ApiTest;
