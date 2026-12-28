import type { MetadataRoute } from 'next';

import { CHALLENGES } from '@/shared/challenges/registry';

// Sitemap for public crawlable qaground pages.
const SITE_URL = 'https://qaground.gettestea.com';
// 페이지별 실제 콘텐츠 수정일. 해당 페이지 내용을 고칠 때 함께 갱신한다.
const UPDATED_AT = {
  landing: new Date('2026-07-01'),
  playground: new Date('2026-07-01'),
  challenges: new Date('2026-09-27'),
  learn: new Date('2026-06-29'),
  guide: new Date('2026-06-29'),
  privacy: new Date('2026-06-27'),
};

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: UPDATED_AT.landing, changeFrequency: 'weekly', priority: 1 },
    {
      url: `${SITE_URL}/playground`,
      lastModified: UPDATED_AT.playground,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/playground/postman-v1`,
      lastModified: UPDATED_AT.playground,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/challenges`,
      lastModified: UPDATED_AT.challenges,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/learn`,
      lastModified: UPDATED_AT.learn,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/guide`,
      lastModified: UPDATED_AT.guide,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: UPDATED_AT.privacy,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];

  const challengePages: MetadataRoute.Sitemap = CHALLENGES.map((c) => ({
    url: `${SITE_URL}/challenges/${c.slug}`,
    lastModified: UPDATED_AT.challenges,
    changeFrequency: 'monthly',
    priority: 0.7,
  }));

  return [...staticPages, ...challengePages];
}
