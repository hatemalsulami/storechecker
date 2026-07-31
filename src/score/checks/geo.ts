import type { CheckDef } from '../../types';
import { parseRobotsGroups } from './robots';

const fixed = (ar: string, en: string) => () => ({ ar, en });

const AI_BOTS = ['GPTBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'];
const FAQ_RE = /faq|الأسئلة|اسئلة|أسئلة/i;
const POLICY_RES = [/شحن|توصيل|shipping|delivery/i, /استرجاع|استبدال|return|refund/i, /من نحن|عن المتجر|about/i];

const blocksAll = (g: { rules: string[] } | undefined): boolean =>
  !!g && g.rules.some(r => /^\s*disallow:\s*\/\s*$/i.test(r));

function botBlocked(groups: ReturnType<typeof parseRobotsGroups>, bot: string): boolean {
  const group = groups.find(g => g.agents.includes(bot.toLowerCase()));
  if (group) return blocksAll(group);
  // No group names this bot explicitly — it falls back to the wildcard group.
  // This is decided per bot: one bot having its own carve-out (e.g. an
  // explicit `User-agent: GPTBot\nAllow: /`) does not exempt the other AI
  // bots from a wildcard `Disallow: /`.
  return blocksAll(groups.find(g => g.agents.includes('*')));
}

export const geoChecks: CheckDef[] = [
  {
    id: 'geo.aiBots', group: 'geo', weight: 3,
    run: s => {
      if (s.fetched.robots === null) return { status: 'na', evidence: 'robots.txt unreachable' };
      const groups = parseRobotsGroups(s.fetched.robots);
      const blocked = AI_BOTS.filter(b => botBlocked(groups, b));
      return blocked.length
        ? { status: 'fail', evidence: `blocked: ${blocked.join(', ')}` }
        : { status: 'pass', evidence: 'AI crawlers allowed, or unmentioned and not blocked by the wildcard group' };
    },
    fix: fixed('اسمح لزواحف الذكاء الاصطناعي (GPTBot وPerplexityBot وClaudeBot) في robots.txt ليظهر متجرك في إجابات الذكاء الاصطناعي.',
               'Allow AI crawlers (GPTBot, PerplexityBot, ClaudeBot) in robots.txt so your store can appear in AI answers.'),
  },
  {
    id: 'geo.llms', group: 'geo', weight: 1,
    run: s => s.fetched.llms ? { status: 'pass' } : { status: 'warn', evidence: 'no llms.txt (emerging standard)' },
    fix: fixed('أضف ملف llms.txt يلخّص متجرك ومنتجاتك لمحركات الذكاء الاصطناعي.', 'Add an llms.txt file summarizing your store and products for AI engines.'),
  },
  {
    id: 'geo.faqPage', group: 'geo', weight: 2,
    run: s => s.anchors.some(a => FAQ_RE.test(a.href) || FAQ_RE.test(a.text))
      ? { status: 'pass' } : { status: 'fail', evidence: 'no FAQ page discoverable in navigation' },
    fix: fixed('أنشئ صفحة أسئلة شائعة واربطها في القائمة أو التذييل — إجاباتها تُقتبس في نتائج الذكاء الاصطناعي.',
               'Create an FAQ page linked from the nav or footer — its answers get cited by AI search.'),
  },
  {
    id: 'geo.policies', group: 'geo', weight: 2,
    run: s => {
      const found = POLICY_RES.filter(re => s.anchors.some(a => re.test(a.href) || re.test(a.text))).length;
      if (found >= 2) return { status: 'pass', evidence: `${found}/3 policy page types linked` };
      if (found === 1) return { status: 'warn', evidence: '1/3 policy page types linked' };
      return { status: 'fail', evidence: 'no shipping/returns/about pages discoverable' };
    },
    fix: fixed('أضف صفحات سياسة الشحن والاسترجاع ومن نحن واربطها في التذييل — تبني الثقة لدى العملاء ومحركات الذكاء الاصطناعي.',
               'Add shipping, returns and about pages linked in the footer — they build trust with customers and AI engines.'),
  },
  {
    id: 'geo.answerability', group: 'geo', weight: 2,
    run: s => s.bodyText.length >= 300
      ? { status: 'pass', evidence: `${s.bodyText.length} chars of visible text` }
      : { status: 'fail', evidence: 'page has almost no crawlable text' },
    fix: fixed('أضف فقرات نصية وصفية (وليس صورًا فقط) تشرح متجرك ومنتجاتك.', 'Add descriptive text paragraphs (not just images) explaining your store and products.'),
  },
  {
    id: 'geo.storeDescription', group: 'geo', weight: 1,
    run: s => (s.metas['description'] || '').length >= 20
      ? { status: 'pass' } : { status: 'fail', evidence: 'no meaningful store description in metadata' },
    fix: fixed('اكتب وصفًا واضحًا للمتجر في بيانات الميتا يشرح ماذا تبيع ولمن.', 'Write a clear store description in metadata explaining what you sell and for whom.'),
  },
];
