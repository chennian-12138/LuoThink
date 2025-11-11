'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Network, Users, Tag, RefreshCw, Download } from 'lucide-react';
import { convertToNetwork, NetworkType } from './DataProcessor';
import { LiteraturePaper } from '@/types/types';

// 动态导入网络可视化组件
const NetworkVisualization = dynamic(
  () => import('./NetworkVisualization'),
  { 
    ssr: false,
    loading: () => (
      <div className="flex justify-center items-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">加载网络可视化组件...</p>
        </div>
      </div>
    )
  }
);

interface LiteratureNetworkMapProps {
  initialPapers?: LiteraturePaper[];
  className?: string;
}

export default function LiteratureNetworkMap({ 
  initialPapers = [], 
  className = '' 
}: LiteratureNetworkMapProps) {
  const [papers, setPapers] = useState<LiteraturePaper[]>(initialPapers);
  const [networkData, setNetworkData] = useState<any>(null);
  const [networkType, setNetworkType] = useState<NetworkType>(NetworkType.AUTHORSHIP);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [nodeCount, setNodeCount] = useState(0);
  const [linkCount, setLinkCount] = useState(0);

  // 网络类型配置
  const networkTypeConfig = {
    [NetworkType.AUTHORSHIP]: {
      label: '合著网络',
      icon: Users,
      description: '基于作者合作关系的网络'
    },
    [NetworkType.CITATION]: {
      label: '引用网络',
      icon: Network,
      description: '基于文献引用关系的网络'
    },
    [NetworkType.TOPIC]: {
      label: '主题网络',
      icon: Tag,
      description: '基于主题共现关系的网络'
    }
  };

  // 生成网络数据
  const generateNetwork = async () => {
    if (papers.length === 0) {
      setError('没有可用的文献数据');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 模拟异步处理
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const network = convertToNetwork(papers, networkType);
      setNetworkData(network);
      setNodeCount(network.network.items.length);
      setLinkCount(network.network.links.length);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : '网络生成失败');
      console.error('Network generation error:', err);
    } finally {
      setLoading(false);
    }
  };

  // 从后端获取文献数据
  const fetchLiteratureData = async () => {
    setLoading(true);
    setError('');

    try {
      // 使用示例查询获取文献数据
      const queryParams = new URLSearchParams({
        q: 'machine learning artificial intelligence',
        page: '1',
        per_page: '50',
        sort: 'citation_count',
        order: 'desc'
      });

      const response = await fetch(`/api/literature-new?${queryParams.toString()}`);
      
      if (!response.ok) {
        throw new Error('获取文献数据失败');
      }

      const data = await response.json();
      const fetchedPapers = data.papers || [];
      
      setPapers(fetchedPapers);
      
      // 自动生成网络
      if (fetchedPapers.length > 0) {
        const network = convertToNetwork(fetchedPapers, networkType);
        setNetworkData(network);
        setNodeCount(network.network.items.length);
        setLinkCount(network.network.links.length);
      }
      
    } catch (err) {
      setError(err instanceof Error ? err.message : '数据获取失败');
      console.error('Data fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  // 导出网络数据
  const exportNetworkData = () => {
    if (!networkData) return;
    
    const dataStr = JSON.stringify(networkData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `literature-network-${networkType}-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
  };

  // 初始加载
  useEffect(() => {
    if (initialPapers.length > 0) {
      generateNetwork();
    } else {
      fetchLiteratureData();
    }
  }, []);

  // 网络类型变化时重新生成
  useEffect(() => {
    if (papers.length > 0) {
      generateNetwork();
    }
  }, [networkType]);

  const CurrentIcon = networkTypeConfig[networkType].icon;

  return (
    <Card className={`p-6 ${className}`}>
      {/* 头部控制区域 */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <CurrentIcon className="w-6 h-6" />
            文献网络分析
          </h2>
          <p className="text-gray-600 mt-1">{networkTypeConfig[networkType].description}</p>
        </div>
        
        <div className="flex flex-wrap gap-3">
          {/* 网络类型选择 */}
          <Select value={networkType} onValueChange={(value) => setNetworkType(value as NetworkType)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="选择网络类型" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(networkTypeConfig).map(([type, config]) => (
                <SelectItem key={type} value={type}>
                  <div className="flex items-center gap-2">
                    <config.icon className="w-4 h-4" />
                    {config.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* 操作按钮 */}
          <Button
            variant="outline"
            size="sm"
            onClick={fetchLiteratureData}
            disabled={loading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            刷新数据
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            onClick={exportNetworkData}
            disabled={!networkData}
          >
            <Download className="w-4 h-4 mr-2" />
            导出数据
          </Button>
        </div>
      </div>

      {/* 统计信息 */}
      {networkData && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-blue-600">{nodeCount}</div>
            <div className="text-sm text-blue-800">节点数量</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-green-600">{linkCount}</div>
            <div className="text-sm text-green-800">连接数量</div>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-purple-600">{papers.length}</div>
            <div className="text-sm text-purple-800">文献数量</div>
          </div>
        </div>
      )}

      {/* 错误提示 */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center">
            <div className="text-red-600 mr-2">⚠️</div>
            <div className="text-red-800">{error}</div>
          </div>
        </div>
      )}

      {/* 网络可视化 */}
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10 rounded-lg">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
              <p className="text-gray-600">正在生成网络...</p>
            </div>
          </div>
        )}
        
        {networkData ? (
          <NetworkVisualization 
            data={networkData}
            width={1000}
            height={600}
            className="w-full"
          />
        ) : (
          <div className="flex justify-center items-center h-96 bg-gray-50 rounded-lg">
            <div className="text-center text-gray-500">
              <Network className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>暂无网络数据</p>
              <p className="text-sm mt-1">点击"刷新数据"获取文献信息</p>
            </div>
          </div>
        )}
      </div>

      {/* 使用说明 */}
      <div className="mt-6 bg-blue-50 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">💡 使用提示</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-blue-800">
          <div>
            <h5 className="font-medium mb-1">交互操作</h5>
            <ul className="space-y-1">
              <li>• 拖拽节点调整位置</li>
              <li>• 滚轮缩放视图</li>
              <li>• 悬停查看详情</li>
            </ul>
          </div>
          <div>
            <h5 className="font-medium mb-1">网络类型</h5>
            <ul className="space-y-1">
              <li>• 合著网络：作者合作关系</li>
              <li>• 引用网络：文献引用关系</li>
              <li>• 主题网络：主题共现关系</li>
            </ul>
          </div>
        </div>
      </div>
    </Card>
  );
}
