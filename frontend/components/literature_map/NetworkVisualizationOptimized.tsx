'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import LiteratureCard from '@/components/literature/literatureCard';

interface NetworkNode {
  id: number;
  label: string;
  x?: number;
  y?: number;
  cluster: number;
  weights: {
    Documents: number;
    Citations: number;
    'Norm. citations': number;
  };
  scores: {
    'Avg. pub. year': number;
    'Avg. citations': number;
    'Avg. norm. citations': number;
  };
}

interface NetworkLink {
  source_id: number;
  target_id: number;
  strength: number;
}

interface NetworkData {
  network: {
    items: NetworkNode[];
    links: NetworkLink[];
  };
}

interface NetworkVisualizationProps {
  data: NetworkData;
  width?: number;
  height?: number;
  className?: string;
  maxLinkDistance?: number; // 最大连接距离
  chargeStrength?: number;  // 斥力强度
}

export default function NetworkVisualization({
  data,
  width = 800,
  height = 600,
  className = '',
  maxLinkDistance = 150, // 默认最大连接距离
  chargeStrength = -80   // 默认斥力强度（减小斥力）
}: NetworkVisualizationProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);
  const [isClickMode, setIsClickMode] = useState(false); // 区分悬停模式和点击模式
  const [zoomLevel, setZoomLevel] = useState(1);
  const simulationRef = useRef<d3.Simulation<d3.SimulationNodeDatum, undefined> | null>(null);

  // 颜色映射函数 - 25个聚类的颜色
  const getClusterColor = (cluster: number): string => {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
      '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
      '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#F4D03F',
      '#D2B4DE', '#AED6F1', '#A9DFBF', '#F9E79F', '#D7BDE2',
      '#A3E4D7', '#FAD7A0', '#D5A6BD', '#AED6F1', '#A9CCE3'
    ];
    return colors[cluster % colors.length];
  };

  // 节点大小映射函数 - 优化版，增强视觉差异
  const getNodeSize = (node: NetworkNode): number => {
    const baseSize = 4;
    const maxSize = 25;
    const minSize = 3;
    
    // 使用对数缩放增强大小差异 - 让高权重节点更明显
    const docWeight = Math.log10(node.weights.Documents + 1) * 6;
    const citationWeight = Math.log10(Math.max(1, node.weights.Citations)) * 2;
    
    // 添加影响力因子 - 标准化引用数
    const influenceFactor = Math.sqrt(node.weights['Norm. citations']) * 1.5;
    
    // 计算总大小，确保在合理范围内
    const totalSize = baseSize + docWeight + citationWeight + influenceFactor;
    return Math.max(minSize, Math.min(totalSize, maxSize));
  };

  // 连接宽度映射函数
  const getLinkWidth = (strength: number): number => {
    return Math.min(strength * 0.5, 3);
  };

  // 转换函数：将网络节点数据转换为LiteratureCard所需的格式
  const convertNetworkNodeToLiteratureData = (node: NetworkNode) => {
    return {
      id: node.id.toString(),
      title: node.label,
      authors: [], // 网络数据中没有作者信息
      publication_year: node.scores['Avg. pub. year'],
      journal: undefined, // 网络数据中没有期刊信息
      abstract: `聚类 ${node.cluster} 中的文献。权重指标：文档数 ${node.weights.Documents}，引用数 ${node.weights.Citations}，标准化引用 ${node.weights['Norm. citations'].toFixed(2)}。`,
      doi: undefined, // 网络数据中没有DOI
      url: `https://openalex.org/${node.id}`,
      citation_count: node.weights.Citations,
      open_access: false, // 默认不是开放获取
      topics: [`聚类${node.cluster}`], // 使用聚类作为主题
      created_date: `${node.scores['Avg. pub. year']}-01-01`, // 使用年份作为日期
      updated_date: undefined
    };
  };

  // 处理卡片点击事件 - 跳转到文献详情页
  const handleCardClick = (nodeId: string) => {
    // 跳转到文献详情页，格式：/literature/W[id]
    const literatureUrl = `/literature/W${nodeId}`;
    window.location.href = literatureUrl;
  };

  // 数据转换函数
  const transformData = useCallback(() => {
    if (!data?.network) return { nodes: [], links: [] };

    const nodes = data.network.items.map(item => ({
      ...item,
      id: item.id,
      x: item.x ? item.x * width / 2 + width / 2 : undefined,
      y: item.y ? item.y * height / 2 + height / 2 : undefined
    }));

    const links = data.network.links.map(link => ({
      source: link.source_id,
      target: link.target_id,
      strength: link.strength
    }));

    return { nodes, links };
  }, [data, width, height]);

  // 主要的D3可视化函数
  const renderVisualization = useCallback(() => {
    if (!svgRef.current || !data) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { nodes, links } = transformData();
    if (nodes.length === 0) return;

    // 创建缩放行为
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 10])
      .on('zoom', (event) => {
        const { transform } = event;
        setZoomLevel(transform.k);
        svg.select('.main-group').attr('transform', transform);
      });

    svg.call(zoom as any);

    // 创建主组
    const mainGroup = svg.append('g').attr('class', 'main-group');

    // 创建力导向模拟 - 优化参数
    const simulation = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force('link', d3.forceLink(links)
        .id((d: any) => d.id)
        .distance(d => {
          // 限制连接距离，不超过最大值
          const baseDistance = 50 + (d as any).strength * 20;
          return Math.min(baseDistance, maxLinkDistance);
        })
        .strength(d => (d as any).strength * 0.1)
      )
      .force('charge', d3.forceManyBody()
        .strength(chargeStrength) // 使用较小的斥力值
        .distanceMax(maxLinkDistance * 2) // 限制斥力作用范围
      )
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide()
        .radius(d => getNodeSize(d as NetworkNode) + 3)
        .strength(0.7) // 减小碰撞强度
      );

    simulationRef.current = simulation;

    // 创建连接线
    const linkGroup = mainGroup.append('g').attr('class', 'links');
    const link = linkGroup.selectAll('line')
      .data(links)
      .enter().append('line')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', d => getLinkWidth(d.strength));

    // 创建节点组
    const nodeGroup = mainGroup.append('g').attr('class', 'nodes');
    const node = nodeGroup.selectAll('g')
      .data(nodes)
      .enter().append('g')
      .attr('class', 'node')
      .style('cursor', 'pointer');

    // 添加节点圆圈
    node.append('circle')
      .attr('r', d => getNodeSize(d))
      .attr('fill', d => getClusterColor(d.cluster))
      .attr('stroke', '#fff')
      .attr('stroke-width', 2)
      .style('filter', 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))');

    // 添加节点标签
    node.append('text')
      .text(d => d.label)
      .attr('x', d => getNodeSize(d) + 5)
      .attr('y', 5)
      .style('font-size', '12px')
      .style('font-family', 'Arial, sans-serif')
      .style('fill', '#333')
      .style('pointer-events', 'none');

    // 拖拽行为 - 优化拖拽时的斥力
    const drag = d3.drag<SVGGElement, NetworkNode>()
      .on('start', (event, d: any) => {
        if (!event.active) simulation.alphaTarget(0.1).restart(); // 降低alpha目标
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d: any) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d: any) => {
        if (!event.active) simulation.alphaTarget(0);
        // 可以选择保持位置或释放
        // d.fx = null;
        // d.fy = null;
      });

    node.call(drag);

        // 鼠标事件 - 实现点击锁定功能
        node.on('mouseenter', (event, d) => {
          // 悬停时显示卡片并放大节点（非锁定模式）
          if (!isClickMode) {
            setSelectedNode(d);
            d3.select(event.currentTarget).select('circle')
              .transition()
              .duration(200)
              .attr('r', getNodeSize(d) * 1.2)
              .attr('stroke-width', 3);
          }
        });

        node.on('mouseleave', (event, d) => {
          // 鼠标离开时隐藏卡片并恢复节点大小（非锁定模式）
          if (!isClickMode) {
            setSelectedNode(null);
            d3.select(event.currentTarget).select('circle')
              .transition()
              .duration(200)
              .attr('r', getNodeSize(d))
              .attr('stroke-width', 2);
          }
        });

        node.on('click', (event, d) => {
          // 点击时进入锁定模式，卡片保持显示
          setSelectedNode(d);
          setIsClickMode(true);
          // 保持节点放大状态
          d3.select(event.currentTarget).select('circle')
            .attr('r', getNodeSize(d) * 1.2)
            .attr('stroke-width', 3);
        });

    // 模拟更新函数
    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

  }, [data, width, height, transformData, maxLinkDistance, chargeStrength]);

  // 重置视图
  const resetView = () => {
    if (svgRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition().duration(750).call(
        d3.zoom<SVGSVGElement, unknown>().transform,
        d3.zoomIdentity
      );
      setZoomLevel(1);
    }
  };

  // 缩放控制
  const zoomIn = () => {
    if (svgRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition().duration(300).call(
        d3.zoom<SVGSVGElement, unknown>().scaleBy,
        1.5
      );
    }
  };

  const zoomOut = () => {
    if (svgRef.current) {
      const svg = d3.select(svgRef.current);
      svg.transition().duration(300).call(
        d3.zoom<SVGSVGElement, unknown>().scaleBy,
        1 / 1.5
      );
    }
  };

  // 组件挂载时渲染
  useEffect(() => {
    renderVisualization();
  }, [renderVisualization]);

  return (
    <Card className={`p-4 ${className}`}>
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">文献合作网络</h3>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={zoomIn}
            title="放大"
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={zoomOut}
            title="缩小"
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={resetView}
            title="重置视图"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="relative border rounded-lg overflow-hidden bg-gray-50">
        <svg
          ref={svgRef}
          width={width}
          height={height}
          className="w-full h-full"
          style={{ maxWidth: '100%', height: 'auto' }}
        />
        
        {/* 移除左侧悬停卡片，统一使用右侧详情卡片 */}

        {/* LiteratureCard 组件显示 */}
        {selectedNode && (
          <div className="absolute top-4 right-4 max-w-md w-full">
            <div className="flex justify-end mb-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedNode(null)}
                className="h-6 w-6 p-0 bg-white rounded-full shadow-md hover:bg-gray-100"
              >
                ×
              </Button>
            </div>
            <div onClick={() => handleCardClick(selectedNode.id.toString())} className="cursor-pointer">
              <LiteratureCard 
                literatureData={convertNetworkNodeToLiteratureData(selectedNode)}
                className="shadow-lg border hover:shadow-xl transition-shadow duration-200"
              />
            </div>
          </div>
        )}

        {/* 缩放级别显示 */}
        <div className="absolute bottom-4 right-4 bg-white px-2 py-1 rounded text-xs text-gray-600 border">
          缩放: {(zoomLevel * 100).toFixed(0)}%
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="text-xs text-gray-500">
          <p>💡 提示: 拖拽节点移动位置，滚轮缩放，点击节点查看详情</p>
        </div>
        
        {/* 节点大小图例 */}
        <div className="flex items-center gap-4 text-xs text-gray-600">
          <span>节点大小表示:</span>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-gray-400"></div>
            <span>小 (低影响力)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-gray-400"></div>
            <span>中 (中等影响力)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gray-400"></div>
            <span>大 (高影响力)</span>
          </div>
        </div>
        
        {/* 权重说明 */}
        <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded">
          <p><strong>节点大小基于:</strong> 文档数量、引用数、标准化引用指标</p>
          <p><strong>连接粗细:</strong> 表示文献间关联强度</p>
        </div>
      </div>
    </Card>
  );
}
