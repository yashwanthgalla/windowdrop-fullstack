import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
  disabledTooltip?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({ options, value, onChange, className = '' }: SegmentedControlProps<T>) {
  return (
    <fieldset aria-label="Transfer action" className={`inline-flex gap-1 p-1 rounded-[14px] bg-black/[0.05] dark:bg-white/[0.07] ${className}`}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value}
          disabled={option.disabled} title={option.disabled ? option.disabledTooltip : undefined}
          onClick={() => onChange(option.value)}
          className={`inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-[10px] text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            option.value === value
              ? 'bg-white dark:bg-[#29354D] text-[#4858C9] dark:text-[#F1F4FA] shadow-sm'
              : 'text-[#526079] dark:text-[#A4B0C8] hover:text-[#182238] dark:hover:text-[#F1F4FA]'
          }`}>
          <span className="flex" aria-hidden="true">{option.icon}</span>{option.label}
        </button>
      ))}
    </fieldset>
  );
}
