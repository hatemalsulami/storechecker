import type { CheckDef } from '../../types';
import { parseRobotsGroups } from './robots';

const fixed = (ar: string, en: string) => () => ({ ar, en });

function robotsBlocksAll(robots: string): boolean {
  const groups = parseRobotsGroups(robots);
  const group = groups.find(g => g.agents.includes('*'));
  if (!group) return false;
  return group.rules.some(r => /^\s*disallow:\s*\/\s*$/i.test(r));
}

export const technicalChecks: CheckDef[] = [
  {
    id: 'technical.https', group: 'technical', weight: 2,
    run: s => s.https ? { status: 'pass' } : { status: 'fail', evidence: 'page served over http' },
    fix: fixed('فعّل شهادة SSL ليعمل المتجر عبر https.', 'Enable SSL so the store is served over https.'),
  },
  {
    id: 'technical.robots', group: 'technical', weight: 2,
    run: s => {
      if (s.fetched.robots === null) return { status: 'na', evidence: 'robots.txt unreachable' };
      if (robotsBlocksAll(s.fetched.robots)) return { status: 'fail', evidence: 'robots.txt disallows everything' };
      return { status: 'pass' };
    },
    fix: fixed('تأكد أن robots.txt لا يمنع أرشفة المتجر بالكامل.', 'Make sure robots.txt does not block the whole store from indexing.'),
  },
  {
    id: 'technical.sitemap', group: 'technical', weight: 2,
    run: s => s.fetched.sitemapOk === null ? { status: 'na' }
      : s.fetched.sitemapOk ? { status: 'pass' } : { status: 'fail', evidence: 'no sitemap.xml found' },
    fix: fixed('وفّر خريطة موقع sitemap.xml وأشر إليها في robots.txt.', 'Provide a sitemap.xml and reference it from robots.txt.'),
  },
  {
    id: 'technical.canonical', group: 'technical', weight: 2,
    run: s => s.linkHrefs.some(l => l.startsWith('canonical|'))
      ? { status: 'pass' } : { status: 'fail', evidence: 'no canonical link' },
    fix: fixed('أضف وسم canonical لكل صفحة لتجنب المحتوى المكرر.', 'Add a canonical link tag to each page to avoid duplicate content.'),
  },
  {
    id: 'technical.hreflang', group: 'technical', weight: 1,
    run: (s, p) => {
      if (s.hreflangs.length >= 2) return { status: 'pass', evidence: s.hreflangs.map(h => h.lang).join(', ') };
      if ((p.languages ?? []).length >= 2) {
        return { status: 'fail', evidence: 'multilingual store without hreflang alternates' };
      }
      return { status: 'na', evidence: 'no multilingual alternates detected' };
    },
    fix: fixed('لمتجر متعدد اللغات أضف وسوم hreflang لكل نسخة لغوية.', 'For a multilingual store, add hreflang tags for each language version.'),
  },
  {
    id: 'technical.og', group: 'technical', weight: 2,
    run: s => {
      const have = ['og:title', 'og:image', 'og:description'].filter(k => s.metas[k]);
      if (have.length === 3) return { status: 'pass' };
      if (have.length > 0) return { status: 'warn', evidence: `has ${have.join(', ')} only` };
      return { status: 'fail', evidence: 'no Open Graph tags' };
    },
    fix: fixed('أضف وسوم Open Graph (العنوان والصورة والوصف) لتحسين المشاركة في السوشال.', 'Add Open Graph tags (title, image, description) for better social sharing.'),
  },
  {
    id: 'technical.twitter', group: 'technical', weight: 1,
    run: s => s.metas['twitter:card'] ? { status: 'pass' } : { status: 'warn', evidence: 'no twitter:card' },
    fix: fixed('أضف وسم twitter:card لعرض بطاقة غنية عند المشاركة في X.', 'Add a twitter:card meta tag for rich cards when shared on X.'),
  },
  {
    id: 'technical.favicon', group: 'technical', weight: 1,
    run: s => s.linkHrefs.some(l => /^(icon|shortcut icon|apple-touch-icon)\|/.test(l))
      ? { status: 'pass' } : { status: 'warn', evidence: 'no favicon link' },
    fix: fixed('أضف أيقونة favicon للمتجر.', 'Add a favicon for the store.'),
  },
  {
    id: 'technical.viewport', group: 'technical', weight: 1,
    run: s => s.metas['viewport'] ? { status: 'pass' } : { status: 'fail', evidence: 'no viewport meta — not mobile-friendly' },
    fix: fixed('أضف وسم viewport ليتجاوب المتجر مع الجوال.', 'Add a viewport meta tag so the store is mobile-responsive.'),
  },
];
