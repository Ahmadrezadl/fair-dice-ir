import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/v/', '/p/', '/r/', '/embed/'] }],
    sitemap: 'https://fairdice.ir/sitemap.xml',
  };
}
