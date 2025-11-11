'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Upload, FileJson, Download, RefreshCw } from 'lucide-react';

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

interface VOSComparisonProps {
  className?: string;
}

export default function VOSComparison({ className = '' }: VOSComparisonProps) {
  const [vosData, setVOSData] = useState<any>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  // 加载默认的VOSviewer测试数据
  const loadDefaultVOSData = async () => {
    setIsLoading(true);
    setError('');
    
    try {
      // 使用fetch加载本地的VOSviewer-network.json文件
      const response = await fetch('/VOSviewer-network.json');
      if (!response.ok) {
        throw new Error('无法加载默认的VOS数据文件');
      }
      
      const data = await response.json();
      setVOSData(data);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载数据失败');
      console.error('VOS data loading error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // 处理文件上传
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setError('请上传JSON格式的文件');
      return;
    }

    setUploadedFile(file);
    setError('');

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const parsedData = JSON.parse(content);
        
        // 验证数据格式是否符合VOSviewer标准
        if (!parsedData.network || !parsedData.network.items || !parsedData.network.links) {
          throw new Error('数据格式不符合VOSviewer标准');
        }
        
        setVOSData(parsedData);
        
      } catch (err) {
        setError(err instanceof Error ? err.message : '文件解析失败');
        console.error('File parsing error:', err);
      }
    };
    
    reader.onerror = () => {
      setError('文件读取失败');
    };
    
    reader.readAsText(file);
  };

  // 导出当前数据
  const exportCurrentData = () => {
    if (!vosData) return;
    
    const dataStr = JSON.stringify(vosData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `vos-network-data-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    URL.revokeObjectURL(url);
  };

  // 组件挂载时加载默认数据
  useEffect(() => {
    loadDefaultVOSData();
  }, []);

  // 数据统计
  const getNetworkStats = () => {
    if (!vosData?.network) return null;
    
    const items = vosData.network.items || [];
    const links = vosData.network.links || [];
    const clusters = new Set(items.map((item: any) => item.cluster)).size;
    
    const totalCitations = items.reduce((sum: number, item: any) => {
      return sum + (item.weights?.Citations || 0);
    }, 0);
    
    const avgCitations = items.length > 0 ? Math.round(totalCitations / items.length) : 0;
    
    return {
      nodes: items.length,
      links: links.length,
      clusters,
      avgCitations,
      totalCitations
    };
  };

  const stats = getNetworkStats();

  return (
    <Card className={`p-6 ${className}`}>
      {/* 头部控制区域 */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <FileJson className="w-6 h-6" />
            VOSviewer 数据对比
          </h2>
          <p className="text-gray-600 mt-1">
            对比原生VOSviewer格式数据与D3 Force实现的差异
          </p>
        </div>
        
        <div className="flex flex-wrap gap-3">
          {/* 文件上传 */}
          <div className="relative">
            <input
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              id="vos-file-upload"
            />
            <label
              htmlFor="vos-file-upload"
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer text-sm font-medium"
            >
              <Upload className="w-4 h-4 mr-2" />
              上传JSON文件
            </label>
          </div>

          {/* 重新加载默认数据 */}
          <Button
            variant="outline"
            size="sm"
            onClick={loadDefaultVOSData}
            disabled={isLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            重新加载
          </Button>
          
          {/* 导出数据 */}
          <Button
            variant="outline"
            size="sm"
            onClick={exportCurrentData}
            disabled={!vosData}
          >
            <Download className="w-4 h-4 mr-2" />
            导出数据
          </Button>
        </div>
      </div>

      {/* 文件信息 */}
      {uploadedFile && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center">
            <FileJson className="w-5 h-5 text-green-600 mr-2" />
            <div>
              <div className="text-sm font-medium text-green-800">已上传文件</div>
              <div className="text-xs text-green-600">{uploadedFile.name}</div>
            </div>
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

      {/* 数据统计 */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.nodes}</div>
            <div className="text-sm text-blue-800">节点数量</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-green-600">{stats.links}</div>
            <div className="text-sm text-green-800">连接数量</div>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-purple-600">{stats.clusters}</div>
            <div className="text-sm text-purple-800">聚类数量</div>
          </div>
          <div className="bg-orange-50 p-4 rounded-lg text-center">
            <div className="text-2xl font-bold text-orange-600">{stats.avgCitations}</div>
            <div className="text-sm text-orange-800">平均引用</div>
          </div>
        </div>
      )}

      {/* 网络可视化 */}
      <div className="relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10 rounded-lg">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
              <p className="text-gray-600">正在加载VOS数据...</p>
            </div>
          </div>
        )}
        
        {vosData ? (
          <NetworkVisualization 
            data={vosData}
            width={1000}
            height={700}
            className="w-full"
          />
        ) : (
          <div className="flex justify-center items-center h-96 bg-gray-50 rounded-lg">
            <div className="text-center text-gray-500">
              <FileJson className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>暂无VOS数据</p>
              <p className="text-sm mt-1">点击"重新加载"获取默认数据</p>
            </div>
          </div>
        )}
      </div>

      {/* 对比说明 */}
      {vosData && (
        <div className="mt-6 bg-blue-50 rounded-lg p-4">
          <h4 className="font-semibold text-blue-900 mb-2">🔍 VOSviewer vs D3 Force 对比</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-blue-800">
            <div>
              <h5 className="font-medium mb-1">VOSviewer 原生特点</h5>
              <ul className="space-y-1">
                <li>• 专业的VOS布局算法</li>
                <li>• 精确的聚类分析</li>
                <li>• 丰富的 bibliometric 指标</li>
                <li>• 高度可定制的参数</li>
              </ul>
            </div>
            <div>
              <h5 className="font-medium mb-1">D3 Force 实现特点</h5>
              <ul className="space-y-1">
                <li>• 基于物理的力导向布局</li>
                <li>• 流畅的交互体验</li>
                <li>• 现代化的Web技术</li>
                <li>• 易于集成和扩展</li>
              </ul>
            </div>
          </div>
          <div className="mt-3 p-3 bg-blue-100 rounded border-l-4 border-blue-500">
            <p className="text-sm text-blue-900">
              <strong>当前展示：</strong>使用您的VOSviewer-network.json数据，通过D3 Force布局算法重新渲染。
              节点位置、聚类颜色和连接关系与原生VOSviewer保持一致，但采用了更现代的Web交互技术。
            </p>
          </div>
        </div>
      )}

      {/* 使用说明 */}
      <div className="mt-6 text-xs text-gray-500">
        <p>💡 提示：您可以上传任何符合VOSviewer格式的JSON文件进行可视化对比</p>
      </div>
    </Card>
  );
}
