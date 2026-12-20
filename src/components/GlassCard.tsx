import React from 'react';
import { hexWithAlpha } from '../utils/color';

type GlassCardProps = {
  children: React.ReactNode;
  className?: string;
  palette?: string[];
  tintOpacity?: number;
  style?: React.CSSProperties;
};

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  palette,
  tintOpacity = 0,
  style,
}) => {
  const c0 = palette?.[0];
  const c1 = palette?.[1] ?? c0;

  const tintGradient =
    tintOpacity > 0 && c0
      ? `linear-gradient(135deg, ${hexWithAlpha(c0, tintOpacity)} 0%, ${hexWithAlpha(
          c1 ?? c0,
          tintOpacity * 0.55
        )} 60%, rgba(20, 20, 24, 0) 100%)`
      : undefined;

  return (
    <div
      className={`lazyice-glass relative overflow-hidden ${className}`}
      style={style}
    >
      {tintGradient && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out"
          style={{ backgroundImage: tintGradient }}
        />
      )}
      <div className="relative z-10 h-full w-full">{children}</div>
    </div>
  );
};
