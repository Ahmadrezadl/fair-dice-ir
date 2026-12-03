import { EmbedProof } from './EmbedProof';

export const metadata = { robots: { index: false } };

export default async function EmbedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <EmbedProof token={decodeURIComponent(token)} />;
}
