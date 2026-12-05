interface JppLogoProps {
  compact?: boolean;
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function JppLogo({ compact = false, showWordmark = true, size = 'md' }: JppLogoProps) {
  const boxSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';

  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 48 48"
        className={`${boxSize} shrink-0`}
        aria-hidden="true"
        role="img"
      >
        <rect
          x="1.5"
          y="1.5"
          width="45"
          height="45"
          rx="4"
          fill="var(--logo-bg)"
          stroke="var(--accent-gold)"
          strokeWidth="1.5"
        />
        <rect
          x="5.5"
          y="5.5"
          width="37"
          height="37"
          rx="2"
          fill="none"
          stroke="var(--accent-gold)"
          strokeOpacity="0.4"
          strokeWidth="0.75"
        />
        <text
          x="24"
          y="29.5"
          textAnchor="middle"
          fill="var(--logo-fg)"
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 600,
            fontSize: '15.5px',
            letterSpacing: '0.08em',
          }}
        >
          JPP
        </text>
      </svg>
      {showWordmark && !compact && (
        <span className="font-display text-lg md:text-xl font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
          John Peter Pelumi
        </span>
      )}
    </span>
  );
}
