'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/layout';
import LiteratureCard from '@/components/literature/literatureCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { LiteraturePaper, LiteratureDetailResponse } from '@/types/types';
import { Database } from '@/types/types_db';
import { ChevronLeft, ExternalLink, Calendar, UserIcon, FileText, Quote } from 'lucide-react';

type Subscription = Database['public']['Tables']['subscriptions']['Row'];
type Product = Database['public']['Tables']['products']['Row'];
type Price = Database['public']['Tables']['prices']['Row'];
interface ProductWithPrices extends Product {
  prices: Price[];
}
interface PriceWithProduct extends Price {
  products: Product | null;
}
interface SubscriptionWithProduct extends Subscription {
  prices: PriceWithProduct | null;
}

interface Props {
  user: any;
  products: ProductWithPrices[];
  subscription: SubscriptionWithProduct | null;
  userDetails: { [x: string]: any } | null;
  paperId: string;
}

export default function LiteratureDetail({
  user,
  products,
  subscription,
  userDetails,
  paperId
}: Props) {
  const router = useRouter();
  const [paper, setPaper] = useState<LiteratureDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    fetchPaperDetails();
  }, [paperId]);

  const fetchPaperDetails = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await fetch('/api/literature-new', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ paper_id: paperId }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: '获取文献详情失败' }));
        throw new Error(errorData.error || '获取文献详情失败');
      }

      const data: LiteratureDetailResponse = await response.json();
      setPaper(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取文献详情失败');
      console.error('Error fetching paper details:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAuthorClick = (authorName: string) => {
    // 跳转到作者页面，使用作者名称作为ID
    router.push(`/author/${encodeURIComponent(authorName)}`);
  };

  const handleBackClick = () => {
    router.back();
  };

  if (loading) {
    return (
      <DashboardLayout
        userDetails={userDetails}
        user={user}
        products={products}
        subscription={subscription}
        title="文献详情"
        description="查看文献详细信息"
      >
        <div className="space-y-6">
          {/* 返回按钮 */}
          <Button variant="ghost" onClick={handleBackClick} className="mb-4">
            <ChevronLeft className="mr-2 h-4 w-4" />
            返回
          </Button>

          {/* 主要内容骨架屏 */}
          <Card className="p-6">
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-20 w-full" />
            </div>
          </Card>

          {/* 参考文献骨架屏 */}
          <Card className="p-6">
            <Skeleton className="h-6 w-1/4 mb-4" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[...Array(4)].map((_, i) => (
                <Card key={i} className="p-4">
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-3 w-2/3" />
                </Card>
              ))}
            </div>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  if (error || !paper) {
    return (
      <DashboardLayout
        userDetails={userDetails}
        user={user}
        products={products}
        subscription={subscription}
        title="文献详情"
        description="查看文献详细信息"
      >
        <div className="space-y-6">
          <Button variant="ghost" onClick={handleBackClick} className="mb-4">
            <ChevronLeft className="mr-2 h-4 w-4" />
            返回
          </Button>

          <Card className="p-6">
            <div className="text-center py-8">
              <div className="text-6xl mb-4">📄</div>
              <h3 className="text-xl font-semibold mb-2">获取文献详情失败</h3>
              <p className="text-muted-foreground mb-4">{error}</p>
              <Button onClick={fetchPaperDetails}>
                重新加载
              </Button>
            </div>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  const { paper: paperData, related_papers: relatedPapers, citations } = paper;

  return (
    <DashboardLayout
      userDetails={userDetails}
      user={user}
      products={products}
      subscription={subscription}
      title={paperData.title || '文献详情'}
      description="查看文献详细信息"
    >
      <div className="space-y-6">
        {/* 返回按钮 */}
        <Button variant="ghost" onClick={handleBackClick} className="mb-4">
          <ChevronLeft className="mr-2 h-4 w-4" />
          返回
        </Button>

        {/* 主要文献信息 */}
        <Card className="p-6">
          <CardHeader>
            <CardTitle className="text-2xl leading-tight">
              {paperData.title}
            </CardTitle>
            <CardDescription className="mt-4">
              {/* 作者信息 */}
              <div className="flex items-center gap-2 mb-2">
                <UserIcon className="h-4 w-4" />
                <div className="flex flex-wrap gap-2">
                  {paperData.authors?.map((author, index) => (
                    <Button
                      key={index}
                      variant="link"
                      size="sm"
                      className="p-0 h-auto text-blue-600 hover:text-blue-800"
                      onClick={() => handleAuthorClick(author.name)}
                    >
                      {author.name}
                      {author.orcid && (
                        <ExternalLink className="ml-1 h-3 w-3" />
                      )}
                    </Button>
                  ))}
                </div>
              </div>

              {/* 发表年份 */}
              {paperData.publication_year && (
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="h-4 w-4" />
                  <span>{paperData.publication_year}年</span>
                </div>
              )}

              {/* 期刊信息 */}
              {paperData.journal && (
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="h-4 w-4" />
                  <span>{paperData.journal.name}</span>
                </div>
              )}

              {/* DOI */}
              {paperData.doi && (
                <div className="flex items-center gap-2 mb-2">
                  <Quote className="h-4 w-4" />
                  <a
                    href={paperData.doi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 underline"
                  >
                    {paperData.doi}
                  </a>
                </div>
              )}

              {/* 引用次数 */}
              {paperData.citation_count > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    被引用 {paperData.citation_count} 次
                  </span>
                </div>
              )}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {/* 摘要 */}
            {paperData.abstract && (
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">摘要</h3>
                <p className="text-muted-foreground leading-relaxed">
                  {paperData.abstract}
                </p>
              </div>
            )}

            {/* 主题标签 */}
            {paperData.topics && paperData.topics.length > 0 && (
              <div className="mt-4 space-y-2">
                <h4 className="font-semibold">研究主题</h4>
                <div className="flex flex-wrap gap-2">
                  {paperData.topics.map((topic, index) => (
                    <Badge key={index} variant="secondary">
                      {topic}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 参考文献 */}
        {citations && citations.length > 0 && (
          <Card className="p-6">
            <CardHeader>
              <CardTitle>参考文献</CardTitle>
              <CardDescription>
                本文引用的相关文献 ({citations.length} 篇)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {citations.map((citation, index) => (
                  <LiteratureCard
                    key={citation.id || index}
                    literatureData={citation}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 相关文献 */}
        {relatedPapers && relatedPapers.length > 0 && (
          <Card className="p-6">
            <CardHeader>
              <CardTitle>相关文献</CardTitle>
              <CardDescription>
                与本文相关的推荐文献 ({relatedPapers.length} 篇)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {relatedPapers.map((relatedPaper, index) => (
                  <LiteratureCard
                    key={relatedPaper.id || index}
                    literatureData={relatedPaper}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
