import React from 'react';
import { ICE_BLUE_FALLBACK, hexWithAlpha } from '../utils/color';

type SliderProps = {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  accentColor?: string;
  disabled?: boolean;
};

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min = 0,
  max = 100,
  step,
  unit = '%',
  onChange,
  accentColor = ICE_BLUE_FALLBACK,
  disabled = false,
}) => {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  return (
    <div className={`py-1.5 transition-opacity duration-300 ${disabled ? 'opacity-45' : 'opacity-100'}`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[14px] leading-tight text-white/85">{label}</span>
        <span className="text-[12px] font-normal tabular-nums text-white/45">
          {Math.round(value)}
          {unit}
        </span>
      </div>

      <div className="app-no-drag relative flex h-5 items-center">
        {/* Background track */}
        <div className="relative h-[4px] w-full overflow-hidden rounded-full bg-white/15">
          {/* Active filled track */}
          <div
            className="h-full rounded-full transition-[background-color] duration-500 ease-out"
            style={{
              width: `${pct}%`,
              backgroundColor: accentColor,
              boxShadow: `0 0 10px ${hexWithAlpha(accentColor, 0.45)}`,
            }}
          />
        </div>

        {/* Round white thumb */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 h-[14px] w-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-transform duration-150 ease-out"
          style={{ left: `${pct}%` }}
        />

        {/* Native accessible range overlay */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-label={label}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`absolute inset-0 h-full w-full opacity-0 ${
            disabled ? 'cursor-not-allowed' : 'cursor-pointer'
          }`}
        />
      </div>
    </div>
  );
};
