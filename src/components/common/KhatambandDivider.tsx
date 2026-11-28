export function KhatambandDivider({ dark = false, className = '' }: { dark?: boolean; className?: string }) {
  const stroke = dark ? 'rgba(238,232,220,0.22)' : 'rgba(41,59,50,0.18)';
  const accent = dark ? 'rgba(171,137,85,0.55)' : 'rgba(171,137,85,0.65)';
  return (
    <div className={`flex items-center gap-4 ${className}`} aria-hidden="true">
      <div className="h-px flex-1" style={{ backgroundColor: stroke }} />
      <svg width="28" height="16" viewBox="0 0 28 16" fill="none">
        <polygon points="14,1 21,8 14,15 7,8" stroke={accent} strokeWidth="1" />
        <polygon points="14,4 18,8 14,12 10,8" stroke={stroke} strokeWidth="0.9" />
        <line x1="1" y1="8" x2="7" y2="8" stroke={stroke} strokeWidth="0.9" />
        <line x1="21" y1="8" x2="27" y2="8" stroke={stroke} strokeWidth="0.9" />
      </svg>
      <div className="h-px flex-1" style={{ backgroundColor: stroke }} />
    </div>
  );
}

export function OrganicEditorialCurve({
  dark = false,
  className = '',
}: {
  dark?: boolean;
  className?: string;
}) {
  const stroke = dark ? 'rgba(238,232,220,0.12)' : 'rgba(119,85,62,0.14)';
  return (
    <svg
      viewBox="0 0 1200 220"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      preserveAspectRatio="none"
    >
      <path
        d="M-40 165 C 240 230, 520 45, 770 115 C 940 162, 1080 28, 1240 75"
        stroke={stroke}
        strokeWidth="1"
      />
    </svg>
  );
}
