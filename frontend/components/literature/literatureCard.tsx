'use client';

import { LiteraturePaper, LiteratureResponse } from '@/types/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useRouter } from 'next/navigation';

interface LiteratureCardProps {
  literatureData: LiteraturePaper | LiteratureResponse;
  className?: string;
}

export default function LiteratureCard({
  literatureData,
  className = ''
}: LiteratureCardProps) {
  const router = useRouter();

  // 统一数据结构处理函数
  const normalizeLiteratureData = (data: LiteraturePaper | LiteratureResponse) => {
    if ('basic' in data) {
      // 旧的数据结构 (LiteratureResponse)
      return {
        id: data.basic.id,
        title: data.basic.title || '未知标题',
        authors: data.authors?.map(author => ({ name: author.name, orcid: undefined })) || [],
        publication_year: data.basic.publication_year || new Date().getFullYear(),
        journal: undefined,
        abstract: data.basic.abstract,
        doi: data.basic.doi,
        url: `https://openalex.org/${data.basic.id}`,
        citation_count: data.basic.cited_by_count || 0,
        open_access: false,
        topics: data.topics?.map(topic => topic.name) || [],
        created_date: data.basic.publication_date, // 旧格式可能没有具体日期
        updated_date: undefined
      };
    } else {
      // 新的数据结构 (LiteraturePaper)
      return data;
    }
  };

  const paper = normalizeLiteratureData(literatureData);

  // 空值检查
  if (!paper || !paper.id) {
    return null;
  }

  // 标题完全展示，不进行截断
  const displayTitle = paper.title || '未知标题';

  // 截取摘要，只显示前100个字符
  const truncatedAbstract =
    paper.abstract && paper.abstract.length > 100
      ? paper.abstract.substring(0, 100) + '...'
      : paper.abstract || '';

  // 只显示前3个作者
  const displayAuthors = paper.authors?.slice(0, 3) || [];

  // 提取paper_id中的实际ID（处理OpenAlex URL格式）
  const extractPaperId = (id: string): string => {
    // 如果是OpenAlex URL格式，提取最后的ID部分
    if (id.includes('openalex.org/')) {
      return id.split('openalex.org/').pop() || id;
    }
    // 如果已经是简洁格式，直接返回
    return id;
  };

  // 格式化日期显示
  const formatDate = (dateString: string | undefined): string => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    } catch {
      return '';
    }
  };

  // 点击卡片跳转到详情页面
  const handleCardClick = () => {
    if (paper.id) {
      // 提取实际的paper_id，然后跳转到文献详情页面
      const cleanPaperId = extractPaperId(paper.id);
      router.push(`/literature/${encodeURIComponent(cleanPaperId)}`);
    }
  };

  return (
    <Card
      className={`w-full h-64 cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105 ${className}`}
      onClick={handleCardClick}
    >
      <CardHeader className="pb-2">
        {/* 修复标题颜色适配问题 */}
        <CardTitle
          className="text-base leading-tight line-clamp-2 text-foreground"
          title={displayTitle}
        >
          {displayTitle}
        </CardTitle>

        {/* 作者 */}
        {displayAuthors.length > 0 && (
          <div className="flex items-center gap-1">
            <span className="text-xs font-medium text-foreground">作者:</span>
            <div className="flex flex-wrap gap-1">
              {(() => {
                // 智能作者显示逻辑
                // 如果作者数量超过3个，只显示前两个作者和计数
                if (paper.authors && paper.authors.length > 3) {
                  return (
                    <>
                      {paper.authors[0] && (
                        <Badge variant="outline" className="text-xs py-0 px-1">
                          {paper.authors[0].name}
                        </Badge>
                      )}
                      {paper.authors[1] && (
                        <Badge variant="outline" className="text-xs py-0 px-1">
                          {paper.authors[1].name}
                        </Badge>
                      )}
                      <Badge variant="outline" className="text-xs py-0 px-1">
                        +{paper.authors.length - 2}
                      </Badge>
                    </>
                  );
                } else {
                  // 正常显示所有作者
                  return (
                    <>
                      {paper.authors && paper.authors.map((author, index) => (
                        <Badge
                          key={index}
                          variant="outline"
                          className="text-xs py-0 px-1"
                        >
                          {author?.name || '未知作者'}
                        </Badge>
                      ))}
                    </>
                  );
                }
              })()}
            </div>
          </div>
        )}

        <CardDescription className="space-y-1 text-xs">
          {(paper.created_date || paper.publication_year) && (
            <div className="flex items-center gap-1">
              <span className="font-medium text-foreground">发表日期:</span>
              <span className="text-muted-foreground">
                {paper.created_date 
                  ? formatDate(paper.created_date)
                  : paper.publication_year
                }
              </span>
            </div>
          )}
          {paper.journal && (
            <div className="flex items-center gap-1">
              <span className="font-medium text-foreground">期刊:</span>
              <span className="text-muted-foreground">
                {paper.journal.name}
              </span>
            </div>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-0 space-y-2">
        {/* 摘要 - 调试和优化显示 */}
        {truncatedAbstract ? (
          <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
            {truncatedAbstract}
          </p>
        ) : (
          <div className="text-center py-2">
            <p className="text-xs text-muted-foreground italic">
              暂无摘要信息
            </p>
          </div>
        )}

        {/* 主题标签 */}
        {paper.topics && paper.topics.length > 0 && (
          <div className="flex items-center gap-1">
            <span className="text-xs font-medium text-foreground">主题:</span>
            <div className="flex flex-wrap gap-1">
              {(() => {
                // 智能主题显示逻辑
                // 如果主题数量超过3个，或者第一个主题名称超过15个字符，只显示第一个主题
                if (
                  paper.topics.length > 3 ||
                  (paper.topics[0] && paper.topics[0].length > 15)
                ) {
                  return (
                    <>
                      <Badge variant="secondary" className="text-xs py-0 px-1">
                        {paper.topics[0] || '未知主题'}
                      </Badge>
                      {paper.topics.length > 1 && (
                        <Badge
                          variant="secondary"
                          className="text-xs py-0 px-1"
                        >
                          +{paper.topics.length - 1}
                        </Badge>
                      )}
                    </>
                  );
                } else {
                  // 正常显示最多3个主题
                  return (
                    <>
                      {paper.topics.slice(0, 3).map((topic, index) => (
                        <Badge
                          key={index}
                          variant="secondary"
                          className="text-xs py-0 px-1"
                        >
                          {topic || '未知主题'}
                        </Badge>
                      ))}
                      {paper.topics.length > 3 && (
                        <Badge
                          variant="secondary"
                          className="text-xs py-0 px-1"
                        >
                          +{paper.topics.length - 3}
                        </Badge>
                      )}
                    </>
                  );
                }
              })()}
            </div>
          </div>
        )}

        {/* 引用次数 */}
        {paper.citation_count !== undefined && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
            <span>引用次数:</span>
            <Badge variant="default" className="text-xs py-0 px-1">
              {paper.citation_count}
            </Badge>
          </div>
        )}

        {/* DOI */}
        {paper.doi && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span>DOI:</span>
            <span className="truncate">{paper.doi}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
