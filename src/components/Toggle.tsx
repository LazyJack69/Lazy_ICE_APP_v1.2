import React from 'react';
import { ICE_BLUE_FALLBACK, hexWithAlpha } from '../utils/color';

type ToggleProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  accentColor?: string;
  disabled?: boolean;
};

export const Toggle: React.FC<ToggleProps> = ({
  label,
  checked,
  onChange,
  accentColor = ICE_BLUE_FALLBACK,
  disabled = false,
}) => {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span
        className={`text-[14px] leading-tight transition-colors duration-300 ${
          disabled ? 'text-white/40' : 'text-white/85'
        }`}
      >
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`app-no-drag relative inline-flex h-[24px] w-[42px] shrink-0 items-center rounded-full border transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'
        }`}
        style={{
          backgroundColor: checked ? accentColor : 'rgba(255, 255, 255, 0.14)',
          borderColor: checked ? hexWithAlpha(accentColor, 0.65) : 'rgba(255, 255, 255, 0.12)',
          boxShadow: checked ? `0 0 14px ${hexWithAlpha(accentColor, 0.35)}` : 'none',
        }}
      >
        <span
          className={`pointer-events-none inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform duration-300 ease-out ${
            checked ? 'translate-x-[21px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </div>
  );
};
