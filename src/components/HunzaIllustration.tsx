import React, { useState } from 'react';

interface HunzaIllustrationProps {
  variant: 'welcome' | 'report' | 'public';
  photoUrl?: string;
  className?: string;
}

/**
 * Displays the user's attached/uploaded Hunza header photo if available,
 * falling back cleanly to an animated mountain-and-lake SVG illustration.
 */
export const HunzaIllustration: React.FC<HunzaIllustrationProps> = ({
  variant,
  photoUrl,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const heightClass =
    variant === 'welcome'
      ? 'h-48'
      : variant === 'public'
      ? 'h-44 md:h-52'
      : 'h-28';

  if (photoUrl && !imgError) {
    return (
      <div className={`relative w-full overflow-hidden bg-[#17332B] ${heightClass} ${className}`}>
        <img
          src={photoUrl}
          alt="Hunza valley landscape"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-b from-[#CBE5E0] via-[#E4F0ED] to-[#0F766E]/20 ${heightClass} ${className}`}
      aria-label="Illustration of Hunza mountains and turquoise lake"
      role="img"
    >
      <svg
        viewBox="0 0 640 260"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full block"
      >
        <defs>
          <linearGradient id={`sky-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#BAE0DA" />
            <stop offset="65%" stopColor="#E6F2EF" />
            <stop offset="100%" stopColor="#F5FAF8" />
          </linearGradient>
          <linearGradient id={`lake-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#115E59" />
          </linearGradient>
          <linearGradient id={`peak-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#264D43" />
            <stop offset="100%" stopColor="#17332B" />
          </linearGradient>
        </defs>

        <rect width="640" height="260" fill={`url(#sky-${variant})`} />
        <circle cx="520" cy="54" r="24" fill="#FEF3C7" opacity="0.9" />

        <g className="animate-cloud-slow" opacity="0.88">
          <path
            d="M84 64 C84 54 94 46 106 48 C112 38 128 36 138 45 C150 44 160 52 160 64 Z"
            fill="#FFFFFF"
          />
          <path
            d="M368 48 C368 40 376 34 386 35 C392 26 406 25 415 33 C425 33 433 40 433 48 Z"
            fill="#FFFFFF"
          />
        </g>
        <g className="animate-cloud-gentle" opacity="0.72">
          <path
            d="M212 78 C212 71 219 66 227 67 C232 59 245 58 252 65 C260 65 266 71 266 78 Z"
            fill="#FFFFFF"
          />
          <path
            d="M498 86 C498 80 504 75 512 76 C516 69 527 68 534 74 C541 74 547 79 547 86 Z"
            fill="#FFFFFF"
          />
        </g>

        <path
          d="M0 175 L72 95 L138 142 L226 62 L308 136 L392 52 L478 128 L556 80 L640 152 L640 190 L0 190 Z"
          fill="#5B857A"
          opacity="0.52"
        />

        <path
          d="M0 186 L62 122 L120 162 L198 78 L272 156 L346 88 L422 152 L512 68 L588 140 L640 112 L640 190 L0 190 Z"
          fill={`url(#peak-${variant})`}
        />

        <path
          d="M198 78 L166 113 L188 108 L206 119 L226 108 Z"
          fill="#FFFFFF"
          opacity="0.95"
        />
        <path
          d="M346 88 L322 115 L339 111 L354 119 L368 111 Z"
          fill="#FFFFFF"
          opacity="0.9"
        />
        <path
          d="M512 68 L481 103 L503 98 L522 109 L541 99 Z"
          fill="#FFFFFF"
          opacity="0.95"
        />

        <path
          d="M0 176 Q140 162 290 176 T640 174 L640 194 L0 194 Z"
          fill="#2D6A5E"
        />

        <rect x="0" y="182" width="640" height="78" fill={`url(#lake-${variant})`} />

        <g className="animate-water-ripple" stroke="#A7F3D0" strokeLinecap="round" fill="none">
          <path d="M44 202 Q90 198 136 202" strokeWidth="2.5" opacity="0.65" />
          <path d="M210 214 Q276 209 342 214" strokeWidth="2.5" opacity="0.55" />
          <path d="M420 200 Q482 196 544 200" strokeWidth="2.2" opacity="0.6" />
          <path d="M110 232 Q180 227 250 232" strokeWidth="2" opacity="0.45" />
          <path d="M366 236 Q442 231 518 236" strokeWidth="2" opacity="0.5" />
        </g>

        <path
          d="M0 242 Q180 232 360 245 T640 240 L640 260 L0 260 Z"
          fill="#0B4F4A"
          opacity="0.55"
        />
      </svg>
    </div>
  );
};
