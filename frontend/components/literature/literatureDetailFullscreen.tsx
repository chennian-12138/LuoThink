'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LiteratureCard from '@/components/literature/literatureCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { LiteraturePaper, LiteratureDetailResponse } from '@/types/types';
import { ChevronLeft, ExternalLink, Calendar, UserIcon, FileText, Quote, Home, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  paperId: string;
}

export default function LiteratureDetailFullscreen({ paperId }: Props) {
  const router = useRouter();
  const [paper, setPaper] = useState<LiteratureDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    fetchPaperDetails();
  }, [paperId]);

  // 提取paper_id中的实际ID（处理OpenAlex URL格式）
  const extractPaperId = (id: string): string => {
    if (id.includes('openalex.org/')) {
      return id.split('openalex.org/').pop() || id;
    }
    return id;
  };

  const fetchPaperDetails = async () => {
    try {
      setLoading(true);
      setError('');

      const cleanPaperId = extractPaperId(paperId);

      const response = await fetch('/api/literature-new', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ paper_id: cleanPaperId }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '获取文献详情失败' }));
        throw new Error(errorData.error || '获取文献详情失败');
      }

      const data: LiteratureDetailResponse = await response.json();
      console.log('API Response:', data); // 调试日志
      console.log('Paper abstract:', data.paper?.abstract); // 摘要调试
      setPaper(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取文献详情失败');
      console.error('Error fetching paper details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuthorClick = (authorName: string) => {
    router.push(`/author/${encodeURIComponent(authorName)}`);
  };

  const handleBackClick = () => {
    router.back();
  };

  const handleHomeClick = () => {
    router.push('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        {/* 顶部导航栏 - 黑色背景 */}
        <header className="bg-black text-white">
          <div className="container mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={handleBackClick} className="text-white hover:text-gray-300">
                <ChevronLeft className="h-5 w-5" />
                返回
              </Button>
              <Button variant="ghost" size="sm" onClick={handleHomeClick} className="text-white hover:text-gray-300">
                <Home className="h-5 w-5" />
                首页
              </Button>
            </div>
            <h1 className="text-xl font-bold">文献详情</h1>
            <div className="w-20"></div>
          </div>
        </header>

        <main className="container mx-auto px-6 py-8">
          <div className="max-w-6xl mx-auto">
            {/* 标题骨架屏 */}
            <Skeleton className="h-16 w-3/4 mb-8" />
            
            {/* 作者信息骨架屏 */}
            <div className="flex items-center gap-4 mb-6">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-6 w-28" />
            </div>

            {/* 摘要骨架屏 */}
            <Card className="p-8 mb-8">
              <Skeleton className="h-6 w-16 mb-4" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </Card>

            {/* 主题标签骨架屏 */}
            <Card className="p-8 mb-8">
              <Skeleton className="h-6 w-20 mb-4" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-8 w-28" />
              </div>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  if (error || !paper) {
    return (
      <div className="min-h-screen bg-background">
        {/* 顶部导航栏 - 黑色背景 */}
        <header className="bg-black text-white">
          <div className="container mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={handleBackClick} className="text-white hover:text-gray-300">
                <ChevronLeft className="h-5 w-5" />
                返回
              </Button>
              <Button variant="ghost" size="sm" onClick={handleHomeClick} className="text-white hover:text-gray-300">
                <Home className="h-5 w-5" />
                首页
              </Button>
            </div>
            <h1 className="text-xl font-bold">文献详情</h1>
            <div className="w-20"></div>
          </div>
        </header>

        <main className="container mx-auto px-6 py-8">
          <div className="max-w-2xl mx-auto">
            <Card className="p-8">
              <div className="text-center py-12">
                <div className="text-7xl mb-6">📄</div>
                <h3 className="text-2xl font-bold mb-4">获取文献详情失败</h3>
                <p className="text-muted-foreground mb-6 text-lg">{error}</p>
                <Button onClick={fetchPaperDetails} size="lg">
                  重新加载
                </Button>
              </div>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  const { paper: paperData, related_papers: relatedPapers, citations } = paper;

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部导航栏 - 黑色背景 */}
      <header className="bg-black text-white">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={handleBackClick} className="text-white hover:text-gray-300">
              <ChevronLeft className="h-5 w-5" />
              返回
            </Button>
            <Button variant="ghost" size="sm" onClick={handleHomeClick} className="text-white hover:text-gray-300">
              <Home className="h-5 w-5" />
              首页
            </Button>
          </div>
          <h1 className="text-xl font-bold">文献详情</h1>
          <div className="w-20"></div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <div className="max-w-6xl mx-auto">
          {/* 主标题 - Times风格大字体 */}
          <h1 className="text-5xl font-bold mb-8 leading-tight" style={{ fontFamily: 'Times New Roman, serif' }}>
            {paperData.title}
          </h1>

          {/* 作者信息 - 放大字号 */}
          <div className="flex items-center gap-6 mb-8 text-lg">
            <div className="flex items-center gap-2">
              <UserIcon className="h-6 w-6" />
              <div className="flex flex-wrap gap-3">
                {paperData.authors?.map((author, index) => (
                  <Button
                    key={index}
                    variant="link"
                    className="p-0 h-auto text-blue-600 hover:text-blue-800 text-lg font-medium"
                    onClick={() => handleAuthorClick(author.name)}
                  >
                    {author.name}
                    {author.orcid && (
                      <ExternalLink className="ml-1 h-4 w-4" />
                    )}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* 基本信息 - 放大字号 */}
          <div className="flex flex-wrap gap-6 mb-8 text-lg">
            {paperData.publication_year && (
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                <span>{paperData.publication_year}年</span>
              </div>
            )}
            {paperData.journal && (
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                <span>{paperData.journal.name}</span>
              </div>
            )}
            {paperData.doi && (
              <div className="flex items-center gap-2">
                <Quote className="h-5 w-5" />
                <a
                  href={paperData.doi}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 underline"
                >
                  DOI
                </a>
              </div>
            )}
            {paperData.citation_count > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">
                  被引用 {paperData.citation_count} 次
                </span>
              </div>
            )}
          </div>

          {/* 主要内容区域 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* 左侧主要内容 */}
            <div className="lg:col-span-2 space-y-8">
              {/* 摘要 - 确保获取摘要 */}
              <Card className="p-8">
                <h2 className="text-2xl font-bold mb-6">摘要</h2>
                {paperData.abstract ? (
                  <p className="text-lg leading-relaxed text-muted-foreground">
                    {paperData.abstract}
                  </p>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-4xl mb-4">📝</div>
                    <p className="text-muted-foreground text-lg">
                      该文献暂无摘要信息
                    </p>
                    <p className="text-sm text-muted-foreground mt-2">
                      摘要信息可能尚未收录或该文献未提供摘要
                    </p>
                  </div>
                )}
              </Card>

              {/* 研究主题 */}
              {paperData.topics && paperData.topics.length > 0 && (
                <Card className="p-8">
                  <h2 className="text-2xl font-bold mb-6">研究主题</h2>
                  <div className="flex flex-wrap gap-3">
                    {paperData.topics.map((topic, index) => (
                      <Badge key={index} variant="secondary" className="text-lg px-4 py-2">
                        {topic}
                      </Badge>
                    ))}
                  </div>
                </Card>
              )}
            </div>

            {/* 右侧可收缩文献列表 */}
            <div className="lg:col-span-1">
              <Card className="sticky top-8">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-xl">相关文献</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  >
                    {isSidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                  </Button>
                </CardHeader>
                {isSidebarOpen && (
                  <CardContent className="space-y-4 max-h-96 overflow-y-auto">
                    {/* 参考文献 */}
                    {citations && citations.length > 0 && (
                      <div>
                        <h3 className="font-semibold mb-3">参考文献</h3>
                        {citations.map((citation, index) => (
                          <div key={citation.id || index} className="mb-3">
                            <LiteratureCard
                              literatureData={citation}
                              className="h-auto"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {/* 相关文献 */}
                    {relatedPapers && relatedPapers.length > 0 && (
                      <div>
                        <h3 className="font-semibold mb-3">相关文献</h3>
                        {relatedPapers.map((relatedPaper, index) => (
                          <div key={relatedPaper.id || index} className="mb-3">
                            <LiteratureCard
                              literatureData={relatedPaper}
                              className="h-auto"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
