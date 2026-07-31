export function gradeColor(score: number): string {
  if (score >= 90) return '#2BBF86';
  if (score >= 70) return '#2CF2C7';
  if (score >= 50) return '#FFBF69';
  return '#F77479';
}

export function ScoreBadge({ score, size }: { score: number; size: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const color = gradeColor(score);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`score ${score}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--c-line)' }} stroke-width="6" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} stroke-width="6"
        stroke-dasharray={`${(c * score) / 100} ${c}`} stroke-linecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
        font-size={size / 3} font-weight="700" style={{ fill: 'var(--c-primary)' }}>{score}</text>
    </svg>
  );
}
