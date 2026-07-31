import type { TechCategory } from '../types';
import { TECH_ICONS } from '../assets/tech';

const CATEGORY_TINTS: Partial<Record<TechCategory, string>> = {
  platform: '#F1F8F9', framework: '#EDF8FB', 'ui-framework': '#EDF8FB',
  'js-library': '#F1FFFB', analytics: '#FDF2EC', pixel: '#FFEBF0',
  payment: '#F1FFFB', bnpl: '#F1FFFB', chat: '#FFFBEA', security: '#F1F8F9',
};

export function TechIcon({ name, category, size }: { name: string; category: TechCategory; size: number }) {
  const src = TECH_ICONS[name];
  if (src) return <img src={src} width={size} height={size} alt="" style={{ borderRadius: 4 }} />;
  return (
    <span class="tech-letter" data-category={category}
      style={{ width: size, height: size, background: CATEGORY_TINTS[category] ?? 'var(--c-surface-alt)' }}>
      {name.charAt(0)}
    </span>
  );
}
