'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ZoomIn, ZoomOut, Maximize2, RotateCcw, Info } from 'lucide-react';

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
}

export default function NetworkVisualization({
  data,
  width = 800,
  height = 600,
  className = ''
}: NetworkVisualizationProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);
  const [hoveredNode, setHoveredNode] = useState<NetworkNode | null>(null);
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

  // 节点大小映射函数
  const getNodeSize = (node: NetworkNode): number => {
    const baseSize = 5;
    const docWeight = Math.sqrt(node.weights.Documents) * 2;
    const citationWeight = Math.sqrt(node.weights.Citations) * 0.5;
    return Math.min(baseSize + docWeight + citationWeight, 20);
  };

  // 连接宽度映射函数
  const getLinkWidth = (strength: number): number => {
    return Math.min(strength * 0.5, 3);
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

    // 创建力导向模拟
    const simulation = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force('link', d3.forceLink(links)
        .id((d: any) => d.id)
        .distance(d => 50 + (d as any).strength * 20)
        .strength(d => (d as any).strength * 0.1)
      )
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(d => getNodeSize(d as NetworkNode) + 5));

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

    // 拖拽行为
    const drag = d3.drag<SVGGElement, NetworkNode>()
      .on('start', (event, d: any) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d: any) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on('end', (event, d: any) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    node.call(drag);

    // 鼠标事件
    node.on('mouseenter', (event, d) => {
      setHoveredNode(d);
      d3.select(event.currentTarget).select('circle')
        .transition()
        .duration(200)
        .attr('r', getNodeSize(d) * 1.2)
        .attr('stroke-width', 3);
    });

    node.on('mouseleave', (event, d) => {
      setHoveredNode(null);
      d3.select(event.currentTarget).select('circle')
        .transition()
        .duration(200)
        .attr('r', getNodeSize(d))
        .attr('stroke-width', 2);
    });

    node.on('click', (event, d) => {
      setSelectedNode(d);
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

  }, [data, width, height, transformData]);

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
        />
        
        {/* 悬停信息面板 */}
        {hoveredNode && (
          <div className="absolute top-4 left-4 bg-white p-3 rounded-lg shadow-lg border max-w-xs">
            <h4 className="font-semibold text-sm mb-2">{hoveredNode.label}</h4>
            <div className="space-y-1 text-xs">
              <div>聚类: <Badge variant="secondary" className="ml-1">{hoveredNode.cluster}</Badge></div>
              <div>文档数: {hoveredNode.weights.Documents}</div>
              <div>引用数: {hoveredNode.weights.Citations}</div>
              <div>平均年份: {hoveredNode.scores['Avg. pub. year']}</div>
            </div>
          </div>
        )}

        {/* 选中节点详情 */}
        {selectedNode && (
          <div className="absolute top-4 right-4 bg-white p-4 rounded-lg shadow-lg border max-w-sm">
            <div className="flex justify-between items-start mb-2">
              <h4 className="font-semibold text-sm">{selectedNode.label}</h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedNode(null)}
                className="h-6 w-6 p-0"
              >
                ×
              </Button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span>聚类:</span>
                <Badge 
                  style={{ backgroundColor: getClusterColor(selectedNode.cluster) }}
                  className="text-white"
                >
                  {selectedNode.cluster}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>文档数: <span className="font-medium">{selectedNode.weights.Documents}</span></div>
                <div>引用数: <span className="font-medium">{selectedNode.weights.Citations}</span></div>
                <div>标准化引用: <span className="font-medium">{selectedNode.weights['Norm. citations'].toFixed(2)}</span></div>
                <div>平均年份: <span className="font-medium">{selectedNode.scores['Avg. pub. year']}</span></div>
              </div>
              <div className="pt-2 border-t">
                <div className="text-gray-600">平均引用: {selectedNode.scores['Avg. citations'].toFixed(1)}</div>
                <div className="text-gray-600">标准化平均: {selectedNode.scores['Avg. norm. citations'].toFixed(2)}</div>
              </div>
            </div>
          </div>
        )}

        {/* 缩放级别显示 */}
        <div className="absolute bottom-4 right-4 bg-white px-2 py-1 rounded text-xs text-gray-600 border">
          缩放: {(zoomLevel * 100).toFixed(0)}%
        </div>
      </div>

      <div className="mt-4 text-xs text-gray-500">
        <p>💡 提示: 拖拽节点移动位置，滚轮缩放，点击节点查看详情</p>
      </div>
    </Card>
  );
}
