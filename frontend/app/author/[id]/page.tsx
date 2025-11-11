import AuthorDetailFullscreen from '@/components/literature/authorDetailFullscreen';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function AuthorDetailPage({ params }: PageProps) {
  const { id } = await params;
  // 解码URL参数
  const authorId = decodeURIComponent(id);

  return (
    <AuthorDetailFullscreen
      authorId={authorId}
    />
  );
}
