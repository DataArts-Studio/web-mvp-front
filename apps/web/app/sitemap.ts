import { MetadataRoute } from 'next';

import { NESTED_DOC_SLUGS } from '@/view/docs/docs-loader';

// 페이지별 실제 콘텐츠 수정일. 해당 페이지 내용을 고칠 때 함께 갱신한다.
// 배포 시각(new Date())을 쓰면 바뀌지 않은 페이지까지 수정된 것으로 알려 lastmod 신뢰도가 떨어진다.
const UPDATED_AT = {
  landing: new Date('2026-10-14'),
  docs: new Date('2026-06-20'),
  team: new Date('2026-06-01'),
};

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = 'https://gettestea.com';

  // Expose ko/en hreflang pairs without duplicate sitemap entries.
  const localized = (path: string) => ({
    ko: `${siteUrl}${path}`,
    en: `${siteUrl}/en${path}`,
  });

  return [
    {
      url: siteUrl,
      lastModified: UPDATED_AT.landing,
      changeFrequency: 'weekly',
      priority: 1,
      alternates: {
        languages: {
          ko: siteUrl,
          en: `${siteUrl}/en`,
        },
      },
    },
    {
      url: `${siteUrl}/docs`,
      lastModified: UPDATED_AT.docs,
      changeFrequency: 'monthly',
      priority: 0.8,
      alternates: { languages: localized('/docs') },
    },
    ...NESTED_DOC_SLUGS.map((slug) => ({
      url: `${siteUrl}/docs/${slug}`,
      lastModified: UPDATED_AT.docs,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
      alternates: { languages: localized(`/docs/${slug}`) },
    })),
    {
      url: `${siteUrl}/team`,
      lastModified: UPDATED_AT.team,
      changeFrequency: 'monthly',
      priority: 0.5,
      alternates: { languages: localized('/team') },
    },
  ];
}
