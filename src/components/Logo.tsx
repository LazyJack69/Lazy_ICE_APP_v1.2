import React from 'react';

type LogoProps = {
  size?: number;
  className?: string;
};

export const Logo: React.FC<LogoProps> = ({ size = 28, className = '' }) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#9BE7FF" stopOpacity="0.45" />
          <stop offset="65%" stopColor="#64C8FF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#64C8FF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`top-${uid}`} x1="12" y1="8" x2="36" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="55%" stopColor="#C8F2FF" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#7FD3FF" stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id={`left-${uid}`} x1="10" y1="18" x2="24" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9BE1FF" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#46A6DE" stopOpacity="0.62" />
        </linearGradient>
        <linearGradient id={`right-${uid}`} x1="24" y1="22" x2="39" y2="39" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DCF7FF" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#68C3F2" stopOpacity="0.58" />
        </linearGradient>
      </defs>

      {/* Subtle inner glow aura */}
      <circle cx="24" cy="24" r="21" fill={`url(#glow-${uid})`} />

      {/* Top facet (rounded isometric path) */}
      <path
        d="M22.2 8.9 C23.3 8.25 24.7 8.25 25.8 8.9 L37.2 15.5 C38.25 16.1 38.25 17.6 37.2 18.2 L25.8 24.8 C24.7 25.45 23.3 25.45 22.2 24.8 L10.8 18.2 C9.75 17.6 9.75 16.1 10.8 15.5 Z"
        fill={`url(#top-${uid})`}
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />

      {/* Left facet */}
      <path
        d="M10.1 18.4 C10.1 17.7 10.85 17.25 11.5 17.65 L23.1 24.35 C23.65 24.67 24 25.25 24 25.9 V38.5 C24 39.25 23.2 39.72 22.55 39.35 L11.45 32.95 C10.6 32.45 10.1 31.55 10.1 30.58 Z"
        fill={`url(#left-${uid})`}
        stroke="rgba(255,255,255,0.42)"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />

      {/* Right facet */}
      <path
        d="M37.9 18.4 C37.9 17.7 37.15 17.25 36.5 17.65 L24.9 24.35 C24.35 24.67 24 25.25 24 25.9 V38.5 C24 39.25 24.8 39.72 25.45 39.35 L36.55 32.95 C37.4 32.45 37.9 31.55 37.9 30.58 Z"
        fill={`url(#right-${uid})`}
        stroke="rgba(255,255,255,0.5)"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />

      {/* Inner crystalline specular highlight */}
      <path
        d="M24 24.9 L24 38.4 M15.5 16.9 L23.5 12.3"
        stroke="rgba(255,255,255,0.62)"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
};
