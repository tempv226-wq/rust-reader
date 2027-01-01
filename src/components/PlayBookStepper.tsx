import type { ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { ReadingThemeSpec } from '../utils/themeTokens';

interface SectionBoxProps {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  iconColor: string;
  iconBgLight: string;
  iconBgDark: string;
  theme: ReadingThemeSpec;
  children: ReactNode;
  rightSlot?: ReactNode;
}

export function SectionBox({
  title,
  subtitle,
  icon,
  iconColor,
  iconBgLight,
  iconBgDark,
  theme,
  children,
  rightSlot,
}: SectionBoxProps) {
  const cardBg = theme.isDark ? '#141418' : theme.surface;
  const borderCol = theme.isDark ? 'rgba(255,255,255,0.1)' : 'rgba(28,27,25,0.1)';

  return (
    <section
      className="rounded-2xl border p-3.5"
      style={{
        backgroundColor: cardBg,
        borderColor: borderCol,
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: theme.isDark ? iconBgDark : iconBgLight,
              color: iconColor,
            }}
            aria-hidden="true"
          >
            {icon}
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-display text-[13px] font-semibold leading-tight">{title}</h3>
            {subtitle && (
              <p className="truncate text-[10px] leading-tight" style={{ color: theme.muted }}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {rightSlot}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

interface PlayBookStepperProps {
  label: string;
  valueDisplay: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  theme: ReadingThemeSpec;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  decreaseLabel?: string;
  increaseLabel?: string;
}

/**
 * Google Play Books-style outlined rectangular `-` / value / `+` stepper.
 */
export function PlayBookStepper({
  label,
  valueDisplay,
  value,
  min,
  max,
  step,
  onChange,
  theme,
  leftIcon,
  rightIcon,
  decreaseLabel,
  increaseLabel,
}: PlayBookStepperProps) {
  const epsilon = step / 10;
  const canDecrease = value - step >= min - epsilon;
  const canIncrease = value + step <= max + epsilon;

  const btnBg = theme.isDark ? '#1D1D23' : '#FFFFFF';
  const btnBorder = theme.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(28,27,25,0.16)';

  const clampStep = (raw: number) => {
    const decimals = String(step).includes('.') ? String(step).split('.')[1].length : 0;
    const clamped = Math.max(min, Math.min(max, raw));
    return Number(clamped.toFixed(decimals));
  };

  return (
    <div>
      <p className="mb-1.5 text-[11px] font-medium" style={{ color: theme.muted }}>
        {label}
      </p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
        <button
          type="button"
          disabled={!canDecrease}
          aria-label={decreaseLabel ?? `Decrease ${label.toLowerCase()}`}
          onClick={() => onChange(clampStep(value - step))}
          className="flex h-10 items-center justify-center rounded-xl border transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35"
          style={{
            backgroundColor: btnBg,
            borderColor: btnBorder,
            color: theme.text,
          }}
        >
          {leftIcon ?? <Minus className="h-4 w-4" aria-hidden="true" />}
        </button>

        <span
          className="min-w-[54px] text-center text-xs font-semibold tabular-nums"
          style={{ color: theme.text }}
        >
          {valueDisplay}
        </span>

        <button
          type="button"
          disabled={!canIncrease}
          aria-label={increaseLabel ?? `Increase ${label.toLowerCase()}`}
          onClick={() => onChange(clampStep(value + step))}
          className="flex h-10 items-center justify-center rounded-xl border transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-35"
          style={{
            backgroundColor: btnBg,
            borderColor: btnBorder,
            color: theme.text,
          }}
        >
          {rightIcon ?? <Plus className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
