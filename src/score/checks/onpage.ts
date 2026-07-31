import type { CheckDef } from '../../types';

const fixed = (ar: string, en: string) => () => ({ ar, en });

export const onpageChecks: CheckDef[] = [
  {
    id: 'onpage.title', group: 'onpage', weight: 2,
    run: s => !s.title
      ? { status: 'fail', evidence: 'no <title> tag' }
      : s.title.length < 15 || s.title.length > 60
        ? { status: 'warn', evidence: `title is ${s.title.length} chars` }
        : { status: 'pass', evidence: s.title.slice(0, 60) },
    fix: fixed('أضف عنوان صفحة وصفيًا بطول 15–60 حرفًا يتضمن اسم المتجر وكلماته المفتاحية.',
               'Add a descriptive page title of 15–60 characters including your store name and keywords.'),
  },
  {
    id: 'onpage.metaDescription', group: 'onpage', weight: 3,
    run: s => {
      const d = s.metas['description'];
      if (!d) return { status: 'fail', evidence: 'no meta description' };
      if (d.length < 50 || d.length > 160) return { status: 'warn', evidence: `description is ${d.length} chars` };
      return { status: 'pass' };
    },
    fix: p => p === 'salla'
      ? { ar: 'من لوحة سلة: الإعدادات ← بيانات المتجر الأساسية ← وصف المتجر (50–160 حرفًا).', en: 'Salla dashboard: Settings → Store details → store description (50–160 chars).' }
      : p === 'shopify'
        ? { ar: 'من Shopify: Online Store ← Preferences ← Meta description.', en: 'Shopify: Online Store → Preferences → Meta description.' }
        : { ar: 'أضف وسم meta description بطول 50–160 حرفًا يلخّص الصفحة.', en: 'Add a meta description of 50–160 characters summarizing the page.' },
  },
  {
    id: 'onpage.h1', group: 'onpage', weight: 2,
    run: s => {
      const h1s = s.headings.filter(h => h === 1).length;
      if (h1s === 1) return { status: 'pass' };
      if (h1s === 0) return { status: 'fail', evidence: 'no H1 on page' };
      return { status: 'warn', evidence: `${h1s} H1 tags` };
    },
    fix: fixed('اجعل للصفحة عنوان H1 واحدًا فقط يصف محتواها.', 'Give the page exactly one H1 describing its content.'),
  },
  {
    id: 'onpage.headingOrder', group: 'onpage', weight: 1,
    run: s => {
      if (!s.headings.length) return { status: 'na' };
      for (let i = 1; i < s.headings.length; i++) {
        if (s.headings[i] - s.headings[i - 1] > 1)
          return { status: 'warn', evidence: `H${s.headings[i - 1]} followed by H${s.headings[i]}` };
      }
      return { status: 'pass' };
    },
    fix: fixed('رتّب العناوين تسلسليًا دون تخطي مستويات (H2 ثم H3، لا H2 ثم H4).', 'Order headings sequentially without skipping levels (H2 then H3, not H2 then H4).'),
  },
  {
    id: 'onpage.imgAlt', group: 'onpage', weight: 2,
    run: s => {
      if (!s.images.total) return { status: 'na' };
      const ratio = s.images.withAlt / s.images.total;
      const ev = `${s.images.withAlt}/${s.images.total} images have alt text`;
      if (ratio >= 0.8) return { status: 'pass', evidence: ev };
      if (ratio >= 0.5) return { status: 'warn', evidence: ev };
      return { status: 'fail', evidence: ev };
    },
    fix: p => p === 'salla'
      ? { ar: 'أضف نصًا بديلًا لصور المنتجات من صفحة تحرير المنتج في لوحة سلة.', en: 'Add alt text to product images from the product edit page in your Salla dashboard.' }
      : { ar: 'أضف نص alt وصفيًا لكل صورة مهمة.', en: 'Add descriptive alt text to every meaningful image.' },
  },
  {
    id: 'onpage.htmlLang', group: 'onpage', weight: 1,
    run: s => s.htmlLang ? { status: 'pass', evidence: `lang="${s.htmlLang}"` } : { status: 'fail', evidence: 'no lang attribute' },
    fix: fixed('أضف السمة lang لوسم html (مثال: lang="ar").', 'Set the lang attribute on the html tag (e.g. lang="ar").'),
  },
];
