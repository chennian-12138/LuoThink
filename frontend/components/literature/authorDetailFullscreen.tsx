'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LiteratureCard from '@/components/literature/literatureCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { LiteraturePaper, LiteratureSearchResponse } from '@/types/types';
import { ChevronLeft, User, FileText, Calendar, Award, Home, Menu, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Props {
  authorId: string;
}

export default function AuthorDetailFullscreen({ authorId }: Props) {
  const router = useRouter();
  const [papers, setPapers] = useState<LiteraturePaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    fetchAuthorPapers();
  }, [authorId]);

  const fetchAuthorPapers = async (page: number = 1, isLoadMore: boolean = false) => {
    try {
      if (isLoadMore) {
        setIsLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      const queryParams = new URLSearchParams({
        q: `author:${authorId}`,
        page: page.toString(),
        per_page: '20',
        sort: 'publication_date',
        order: 'desc'
      });

      const response = await fetch(`/api/literature-new?${queryParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '获取作者论文失败' }));
        throw new Error(errorData.error || '获取作者论文失败');
      }

      const data: LiteratureSearchResponse = await response.json();
      
      if (isLoadMore) {
        setPapers(prev => [...prev, ...data.papers]);
      } else {
        setPapers(data.papers);
      }
      
      setHasMore(data.has_next);
      setCurrentPage(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取作者论文失败');
      console.error('Error fetching author papers:', err);
    } finally {
      setLoading(false);
      setIsLoadingMore(false);
    }
  };

  const handleLoadMore = () => {
    fetchAuthorPapers(currentPage + 1, true);
  };

  const handleBackClick = () => {
    router.back();
  };

  const handleHomeClick = () => {
    router.push('/');
  };

  const handlePaperClick = (paperId: string) => {
    router.push(`/literature/${encodeURIComponent(paperId)}`);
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
            <h1 className="text-xl font-bold">作者详情</h1>
            <div className="w-20"></div>
          </div>
        </header>

        <main className="container mx-auto px-6 py-8">
          <div className="max-w-6xl mx-auto">
            {/* 作者标题骨架屏 */}
            <Skeleton className="h-16 w-1/2 mb-8" />
            
            {/* 统计信息骨架屏 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <Card className="p-6">
                <Skeleton className="h-8 w-8 mx-auto mb-2" />
                <Skeleton className="h-8 w-16 mx-auto mb-2" />
                <Skeleton className="h-4 w-20 mx-auto" />
              </Card>
              <Card className="p-6">
                <Skeleton className="h-8 w-8 mx-auto mb-2" />
                <Skeleton className="h-8 w-16 mx-auto mb-2" />
                <Skeleton className="h-4 w-24 mx-auto" />
              </Card>
              <Card className="p-6">
                <Skeleton className="h-8 w-8 mx-auto mb-2" />
                <Skeleton className="h-8 w-16 mx-auto mb-2" />
                <Skeleton className="h-4 w-20 mx-auto" />
              </Card>
            </div>

            {/* 论文列表骨架屏 */}
            <Card className="p-8">
              <Skeleton className="h-8 w-32 mb-6" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[...Array(6)].map((_, i) => (
                  <Card key={i} className="p-6">
                    <Skeleton className="h-6 w-full mb-3" />
                    <Skeleton className="h-4 w-2/3" />
                  </Card>
                ))}
              </div>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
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
            <h1 className="text-xl font-bold">作者详情</h1>
            <div className="w-20"></div>
          </div>
        </header>

        <main className="container mx-auto px-6 py-8">
          <div className="max-w-2xl mx-auto">
            <Card className="p-8">
              <div className="text-center py-12">
                <div className="text-7xl mb-6">👤</div>
                <h3 className="text-2xl font-bold mb-4">获取作者信息失败</h3>
                <p className="text-muted-foreground mb-6 text-lg">{error}</p>
                <Button onClick={() => fetchAuthorPapers(1, false)} size="lg">
                  重新加载
                </Button>
              </div>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  // 计算作者统计信息
  const totalPapers = papers.length;
  const recentPapers = papers.filter(paper => 
    paper.publication_year && paper.publication_year >= new Date().getFullYear() - 2
  ).length;
  const totalCitations = papers.reduce((sum, paper) => sum + (paper.citation_count || 0), 0);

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
          <h1 className="text-xl font-bold">作者详情</h1>
          <div className="w-20"></div>
        </div>
      </header>

      <main className="container mx-auto px-6 py-8">
        <div className="max-w-6xl mx-auto">
          {/* 主标题 - Times风格大字体 */}
          <h1 className="text-5xl font-bold mb-8 leading-tight flex items-center gap-4" style={{ fontFamily: 'Times New Roman, serif' }}>
            <User className="h-12 w-12" />
            {authorId}
          </h1>

          {/* 作者统计信息 - 放大字号 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
            <Card className="p-8 text-center">
              <FileText className="h-12 w-12 mx-auto mb-4 text-blue-600" />
              <div className="text-4xl font-bold mb-2">{totalPapers}</div>
              <div className="text-xl text-muted-foreground">总论文数</div>
            </Card>
            <Card className="p-8 text-center">
              <Calendar className="h-12 w-12 mx-auto mb-4 text-green-600" />
              <div className="text-4xl font-bold mb-2">{recentPapers}</div>
              <div className="text-xl text-muted-foreground">近两年论文</div>
            </Card>
            <Card className="p-8 text-center">
              <Award className="h-12 w-12 mx-auto mb-4 text-purple-600" />
              <div className="text-4xl font-bold mb-2">{totalCitations}</div>
              <div className="text-xl text-muted-foreground">总引用数</div>
            </Card>
          </div>

          {/* 主要内容区域 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* 左侧论文列表 */}
            <div className="lg:col-span-2">
              <Card className="p-8">
                <CardHeader>
                  <CardTitle className="text-3xl">发表论文</CardTitle>
                  <CardDescription className="text-lg">
                    该作者发表的相关论文 ({papers.length} 篇)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {papers.map((paper, index) => (
                      <div 
                        key={paper.id || index} 
                        className="cursor-pointer hover:shadow-lg transition-shadow duration-200"
                        onClick={() => handlePaperClick(paper.id)}
                      >
                        <LiteratureCard
                          literatureData={paper}
                          className="h-auto"
                        />
                      </div>
                    ))}
                  </div>

                  {/* 加载更多按钮 */}
                  {hasMore && (
                    <div className="flex justify-center mt-8">
                      <Button 
                        onClick={handleLoadMore} 
                        disabled={isLoadingMore}
                        variant="outline"
                        size="lg"
                        className="min-w-[150px]"
                      >
                        {isLoadingMore ? '加载中...' : '加载更多'}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 右侧边栏 - 可收缩 */}
            <div className="lg:col-span-1">
              <Card className="sticky top-8">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-xl">作者信息</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  >
                    {isSidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                  </Button>
                </CardHeader>
                {isSidebarOpen && (
                  <CardContent className="space-y-6">
                    <div>
                      <h3 className="font-semibold mb-3 text-lg">研究领域</h3>
                      <div className="space-y-2">
                        {papers.length > 0 && (
                          <>
                            <p className="text-muted-foreground">主要研究方向基于发表论文分析</p>
                            <div className="flex flex-wrap gap-2">
                              {/* 提取主要研究领域 */}
                              {Array.from(new Set(papers.flatMap(p => p.topics || []).slice(0, 5))).map((topic, index) => (
                                <Badge key={index} variant="secondary">
                                  {topic}
                                </Badge>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-3 text-lg">活跃程度</h3>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span>论文总数:</span>
                          <span className="font-semibold">{totalPapers}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>近两年论文:</span>
                          <span className="font-semibold">{recentPapers}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>总引用数:</span>
                          <span className="font-semibold">{totalCitations}</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            </div>
          </div>

          {/* 空状态 */}
          {papers.length === 0 && (
            <Card className="p-12 mt-8">
              <div className="text-center">
                <div className="text-8xl mb-6">📄</div>
                <h3 className="text-3xl font-bold mb-4">暂无相关论文</h3>
                <p className="text-muted-foreground text-xl">
                  未找到作者 "{authorId}" 的相关论文
                </p>
              </div>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
