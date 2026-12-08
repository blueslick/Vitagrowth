import type { Banner, Motif } from '@/lib/rules/rewards';

// Profile banner artwork (T37): a gradient plus one small original motif on the right.
// Pure SVG, no image files. Fills its parent, so the parent sets the size.
// xMaxYMid keeps the motif on screen when a wide banner is cropped into a narrow strip or tile.

function MotifShape({ motif, ink }: { motif: Motif; ink: string }) {
  switch (motif) {
    case 'leaf':
      return (
        <g fill={ink} opacity={0.45}>
          <ellipse cx="246" cy="70" rx="16" ry="8" transform="rotate(-35 246 70)" />
          <ellipse cx="270" cy="64" rx="16" ry="8" transform="rotate(35 270 64)" />
          <rect x="257" y="60" width="2.5" height="36" rx="1.2" />
        </g>
      );
    case 'stem':
      return (
        <g fill={ink} opacity={0.45}>
          <rect x="257" y="38" width="3" height="62" rx="1.5" />
          <ellipse cx="243" cy="46" rx="14" ry="7" transform="rotate(-30 243 46)" />
          <ellipse cx="273" cy="38" rx="14" ry="7" transform="rotate(30 273 38)" />
        </g>
      );
    case 'bloom':
      return (
        <g>
          <g fill={ink} opacity={0.45}>
            {[0, 72, 144, 216, 288].map((deg) => {
              const r = (deg * Math.PI) / 180;
              return <circle key={deg} cx={258 + 14 * Math.cos(r)} cy={56 + 14 * Math.sin(r)} r="10" />;
            })}
          </g>
          <circle cx="258" cy="56" r="7" fill={ink} opacity={0.8} />
        </g>
      );
    case 'trees':
      return (
        <g fill={ink} opacity={0.45}>
          <rect x="238.5" y="78" width="3" height="18" />
          <rect x="259.5" y="70" width="3" height="26" />
          <rect x="282.5" y="80" width="3" height="16" />
          <circle cx="240" cy="70" r="14" />
          <circle cx="261" cy="58" r="18" />
          <circle cx="284" cy="72" r="13" />
        </g>
      );
    case 'canopy':
      return (
        <g fill={ink} opacity={0.45}>
          <rect x="255" y="74" width="6" height="34" rx="2" />
          <circle cx="258" cy="50" r="34" />
        </g>
      );
    case 'pine':
      return (
        <g fill={ink} opacity={0.45}>
          <polygon points="258,18 240,56 276,56" />
          <polygon points="258,40 236,80 280,80" />
          <polygon points="258,62 230,104 286,104" />
          <rect x="255" y="104" width="6" height="10" />
        </g>
      );
  }
}

export default function BannerArt({ banner }: { banner: Banner }) {
  const gradientId = `banner-${banner.id}`;
  return (
    <svg
      viewBox="0 0 320 120"
      preserveAspectRatio="xMaxYMid slice"
      width="100%"
      height="100%"
      role="img"
      aria-label={`${banner.name} banner`}
      style={{ display: 'block' }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={banner.from} />
          <stop offset="1" stopColor={banner.to} />
        </linearGradient>
      </defs>
      <rect width="320" height="120" fill={`url(#${gradientId})`} />
      <MotifShape motif={banner.motif} ink={banner.ink} />
    </svg>
  );
}
