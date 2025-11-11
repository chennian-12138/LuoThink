'use client';

import React from 'react';
import NetworkVisualization from './NetworkVisualization';

// 导入测试数据
import testData from '../../../VOSviewer-network.json';

export default function NetworkTest() {
  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">文献网络可视化测试</h1>
        <p className="text-gray-600">
          基于D3 Force的文献合作网络可视化组件测试页面
        </p>
      </div>
      
      <NetworkVisualization 
        data={testData as any}
        width={1000}
        height={700}
        className="shadow-lg"
      />
      
      <div className="mt-6 bg-blue-50 p-4 rounded-lg">
        <h3 className="font-semibold mb-2">📊 数据概览</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <span className="font-medium">节点数量:</span> {testData.network.items.length}
          </div>
          <div>
            <span className="font-medium">连接数量:</span> {testData.network.links.length}
          </div>
          <div>
            <span className="font-medium">聚类数量:</span> {Math.max(...testData.network.items.map(item => item.cluster))}
          </div>
          <div>
            <span className="font-medium">数据类型:</span> 合著网络
          </div>
        </div>
      </div>
    </div>
  );
}
