import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://fairdice.ir';
  return ['', '/roll', '/rooms', '/draws', '/verify', '/beacon', '/docs', '/how-it-works'].map((p) => ({
    url: base + p,
    changeFrequency: p === '/beacon' ? 'always' : 'weekly',
    priority: p === '' ? 1 : 0.7,
  }));
}
