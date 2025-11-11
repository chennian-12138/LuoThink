import LiteratureDetailFullscreen from '@/components/literature/literatureDetailFullscreen';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function LiteratureDetailPage({ params }: PageProps) {
  const { id } = await params;
  // 解码URL参数
  const paperId = decodeURIComponent(id);

  return (
    <LiteratureDetailFullscreen
      paperId={paperId}
    />
  );
}
