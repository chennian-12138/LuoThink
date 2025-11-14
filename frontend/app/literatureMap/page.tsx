'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Upload, FileJson, Download, RefreshCw, ZoomIn, ZoomOut, RotateCcw, Search } from 'lucide-react';
import { NetworkData } from '@/types/types';

// 动态导入优化后的网络可视化组件
const NetworkVisualization = dynamic(
  () => import('@/components/literature_map/NetworkVisualizationOptimized'),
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

export default function LiteratureMapPage() {
  const [vosData, setVOSData] = useState<any>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [clusteringMethod, setClusteringMethod] = useState<'traditional' | 'specter2' | 'llm'>('traditional');

  // 加载VOSviewer-network.json数据
  const loadVOSData = async () => {
    setIsLoading(true);
    setError('');
    
    try {
      const response = await fetch('/VOSviewer-network.json');
      if (!response.ok) {
        throw new Error('无法加载VOS数据文件');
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
        
        // 验证数据格式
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

  // 组件挂载时加载数据
  useEffect(() => {
    loadVOSData();
  }, []);

  // 搜索文献网络
  const searchLiteratureNetwork = async (query: string) => {
    if (!query.trim()) {
      setError('请输入搜索关键词');
      return;
    }

    setIsSearching(true);
    setError('');

    try {
      const response = await fetch('/api/literature-new/network', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          keywords: query.trim(), 
          max_papers: 200,
          clustering_method: clusteringMethod 
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '搜索失败' }));
        throw new Error(errorData.error || '搜索失败');
      }

      const data = await response.json();
      setVOSData(data);
      
      // 更新统计信息
      const items = data.network?.items || [];
      const links = data.network?.links || [];
      console.log(`搜索成功: 找到 ${items.length} 篇文献, ${links.length} 个连接`);
      
    } catch (err) {
      setError(err instanceof Error ? err.message : '搜索失败');
      console.error('Literature search error:', err);
    } finally {
      setIsSearching(false);
    }
  };

  // 处理搜索提交
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchLiteratureNetwork(searchQuery);
  };

  // 处理搜索输入变化
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    if (error) setError(''); // 清除之前的错误
  };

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
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* 页面标题 */}
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            智能文献网络可视化
          </h1>
          <p className="text-lg text-gray-600">
            基于OpenAlex API和VOSviewer标准的学术合作网络分析
          </p>
        </div>

        {/* 关键词搜索 */}
        <Card className="p-6 mb-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Search className="w-5 h-5" />
                智能文献搜索
              </h2>
              <p className="text-gray-600 mt-1">输入关键词搜索相关文献并生成合作网络</p>
            </div>
          </div>
          
          <form onSubmit={handleSearchSubmit} className="mt-4">
            <div className="flex gap-3">
              <Input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="输入关键词，如：machine learning, artificial intelligence, climate change..."
                className="flex-1"
                disabled={isSearching}
              />
              <Button
                type="submit"
                disabled={isSearching || !searchQuery.trim()}
              >
                {isSearching ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    搜索中...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" />
                    搜索
                  </>
                )}
              </Button>
            </div>
            
            {/* 聚类方法选择器 */}
            <div className="mt-3 flex items-center gap-4">
              <label className="text-sm font-medium text-gray-700">聚类方法:</label>
              <select
                value={clusteringMethod}
                onChange={(e) => setClusteringMethod(e.target.value as 'traditional' | 'specter2' | 'llm')}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={isSearching}
              >
                <option value="traditional">传统聚类</option>
                <option value="specter2">SPECTER2语义聚类</option>
                {/* <option value="llm">LLM智能聚类</option> // 暂时移除，后续实现 */}
              </select>
              <div className="text-xs text-gray-500">
                {clusteringMethod === 'traditional' && '基于文献元数据特征'}
                {clusteringMethod === 'specter2' && '基于文献语义嵌入'}
                {/* {clusteringMethod === 'llm' && '基于大语言模型'} // 暂时移除 */}
              </div>
            </div>
          </form>
          
          <div className="mt-3 text-xs text-gray-500">
            <p>💡 提示: 支持英文关键词搜索，如作者名、研究领域、技术术语等</p>
          </div>
        </Card>

        {/* 控制面板 */}
        <Card className="p-6 mb-8">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <FileJson className="w-5 h-5" />
                网络控制面板
              </h2>
              <p className="text-gray-600 mt-1">上传或加载VOS格式的JSON文件进行可视化</p>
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

              {/* 重新加载 */}
              <Button
                variant="outline"
                size="sm"
                onClick={loadVOSData}
                disabled={isLoading || isSearching}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                重新加载
              </Button>
            </div>
          </div>

          {/* 文件信息 */}
          {stats && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-blue-50 p-3 rounded-lg text-center">
                <div className="text-xl font-bold text-blue-600">{stats.nodes}</div>
                <div className="text-xs text-blue-800">节点</div>
              </div>
              <div className="bg-green-50 p-3 rounded-lg text-center">
                <div className="text-xl font-bold text-green-600">{stats.links}</div>
                <div className="text-xs text-green-800">连接</div>
              </div>
              <div className="bg-purple-50 p-3 rounded-lg text-center">
                <div className="text-xl font-bold text-purple-600">{stats.clusters}</div>
                <div className="text-xs text-purple-800">聚类</div>
              </div>
              <div className="bg-orange-50 p-3 rounded-lg text-center">
                <div className="text-xl font-bold text-orange-600">{stats.avgCitations}</div>
                <div className="text-xs text-orange-800">平均引用</div>
              </div>
            </div>
          )}
        </Card>

        {/* 错误提示 */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center">
              <div className="text-red-600 mr-2">⚠️</div>
              <div className="text-red-800">{error}</div>
            </div>
          </div>
        )}

        {/* 网络可视化 */}
        <Card className="p-6 mb-8">
          <div className="relative">
            {(isLoading || isSearching) && (
              <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10 rounded-lg">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                  <p className="text-gray-600">
                    {isSearching ? '正在搜索文献并生成网络...' : '正在加载网络数据...'}
                  </p>
                </div>
              </div>
            )}
            
            {vosData ? (
              <NetworkVisualization 
                data={vosData}
                width={1200}
                height={800}
                className="w-full"
              />
            ) : (
              <div className="flex justify-center items-center h-96 bg-gray-50 rounded-lg">
                <div className="text-center text-gray-500">
                  <FileJson className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>暂无网络数据</p>
                  <p className="text-sm mt-1">正在加载VOSviewer-network.json...</p>
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* 技术说明 */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">技术实现说明</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div>
              <h4 className="font-medium mb-2 text-blue-600">数据格式</h4>
              <ul className="space-y-1 text-gray-700">
                <li>• 支持标准VOSviewer JSON格式</li>
                <li>• 包含节点(items)和连接(links)数据</li>
                <li>• 支持权重、聚类、评分等属性</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-2 text-green-600">渲染技术</h4>
              <ul className="space-y-1 text-gray-700">
                <li>• 基于D3 Force的力导向布局</li>
                <li>• SVG矢量图形渲染</li>
                <li>• 物理模拟和碰撞检测</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-2 text-purple-600">智能搜索</h4>
              <ul className="space-y-1 text-gray-700">
                <li>• 基于OpenAlex API的文献检索</li>
                <li>• 智能聚类和权重计算</li>
                <li>• 实时网络生成和可视化</li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
