import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BookOpen,
  Check,
  Eye,
  Palette,
  Ruler,
  ScrollText,
  Sparkles,
  Sun,
  Type,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  CustomFontRecord,
  ReaderSettings,
  ReadingThemeId,
  TextAlignment,
} from '../types';
import {
  ACCENT_PALETTES,
  BUILTIN_FONTS,
  BUILTIN_READING_THEMES,
  resolveAccentSoft,
  USER_ACCENT_OPTIONS,
  type ReadingThemeSpec,
} from '../utils/themeTokens';
import { PlayBookStepper, SectionBox } from './PlayBookStepper';

interface ReaderSettingsSectionsProps {
  settings: ReaderSettings;
  theme: ReadingThemeSpec;
  customFonts: CustomFontRecord[];
  onChange: (patch: Partial<ReaderSettings>) => void;
  onUploadFont: (file: File) => void;
  compact?: boolean;
}

const CORE_THEMES: Exclude<ReadingThemeId, 'custom'>[] = ['amoled', 'light', 'grey', 'warm', 'sepia'];

export function ReaderSettingsSections({
  settings,
  theme,
  customFonts,
  onChange,
  onUploadFont,
  compact = false,
}: ReaderSettingsSectionsProps) {
  const inputBg = theme.isDark ? '#1D1D23' : '#FFFFFF';
  const borderCol = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,27,25,0.14)';
  const activeBg = resolveAccentSoft(settings, theme.isDark);
  const activeBorder = theme.accent;
  const activeText = theme.accent;
  const currentAccent = settings.accentColor && ACCENT_PALETTES[settings.accentColor] ? settings.accentColor : 'rust';

  const lineCompactIcon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M11 7h9M11 12h9M11 17h9" />
      <path d="M6 3v5m0 0-2-2m2 2 2-2M6 21v-5m0 0-2 2m2-2 2 2" />
    </svg>
  );

  const lineWideIcon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M11 6h9M11 12h9M11 18h9" />
      <path d="M6 5v14m0-14-2 2m2-2 2 2m-2 12-2-2m2 2 2-2" />
    </svg>
  );

  const charTightIcon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M9 5v8M12 5v8M15 5v8" />
      <path d="M4 18h5m0 0-2-2m2 2-2 2M20 18h-5m0 0 2-2m-2 2 2 2" />
    </svg>
  );

  const charWideIcon = (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M8 5v8M12 5v8M16 5v8" />
      <path d="M5 18h14m-14 0 2-2m-2 2 2 2m12-2-2-2m2 2-2 2" />
    </svg>
  );

  return (
    <div className={compact ? 'space-y-3' : 'space-y-3.5'}>
      {/* 1. Theme */}
      <SectionBox
        title="Theme"
        subtitle="Reading paper & contrast"
        icon={<Palette className="h-4 w-4" />}
        iconColor={theme.isDark ? '#FDBA74' : '#C2410C'}
        iconBgLight="#FFEDD5"
        iconBgDark="rgba(234,88,12,0.18)"
        theme={theme}
      >
        <div className="grid grid-cols-5 gap-1.5">
          {CORE_THEMES.map((id) => {
            const t = BUILTIN_READING_THEMES[id];
            const active = settings.themeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ themeId: id })}
                className="flex flex-col items-center justify-center rounded-xl border py-2 text-[10px] font-medium transition-all"
                style={{
                  backgroundColor: t.bg,
                  color: t.text,
                  borderColor: active ? activeBorder : borderCol,
                  boxShadow: active ? `0 0 0 1px ${activeBorder}` : 'none',
                }}
              >
                <span className="font-display text-xs font-semibold">Aa</span>
                <span className="mt-0.5">{id === 'amoled' ? 'AMOLED' : t.name}</span>
              </button>
            );
          })}
        </div>
      </SectionBox>

      {/* 1b. Accent color */}
      <SectionBox
        title="Accent color"
        subtitle="Buttons, active icons & progress bar"
        icon={<Sparkles className="h-4 w-4" />}
        iconColor={theme.accent}
        iconBgLight={activeBg}
        iconBgDark={activeBg}
        theme={theme}
      >
        <div className="grid grid-cols-3 gap-2">
          {USER_ACCENT_OPTIONS.map((id) => {
            const pal = ACCENT_PALETTES[id];
            const swatch = theme.isDark ? pal.dark : pal.light;
            const active = currentAccent === id;
            return (
              <button
                key={id}
                type="button"
                aria-label={`${pal.label} accent color`}
                aria-pressed={active}
                onClick={() => onChange({ accentColor: id, customAccent: pal.light })}
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-[11px] font-medium transition-all active:scale-95"
                style={{
                  backgroundColor: active ? (theme.isDark ? pal.softDark : pal.softLight) : inputBg,
                  borderColor: active ? swatch : borderCol,
                  color: active ? swatch : theme.text,
                  boxShadow: active ? `0 0 0 1px ${swatch}` : 'none',
                }}
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full shadow-sm"
                  style={{ backgroundColor: swatch }}
                >
                  {active && <Check className="h-3.5 w-3.5 text-white" strokeWidth={2.5} aria-hidden="true" />}
                </span>
                <span>{pal.label}</span>
              </button>
            );
          })}
        </div>
      </SectionBox>

      {/* 2. Typography — Google Play Books style steppers */}
      <SectionBox
        title="Typography"
        subtitle="Font, size & spacing"
        icon={<Type className="h-4 w-4" />}
        iconColor={theme.isDark ? '#A5B4FC' : '#4338CA'}
        iconBgLight="#E0E7FF"
        iconBgDark="rgba(79,70,229,0.2)"
        theme={theme}
        rightSlot={
          <label
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium"
            style={{
              borderColor: borderCol,
              backgroundColor: inputBg,
              color: activeText,
            }}
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>TTF/OTF</span>
            <input
              type="file"
              accept=".ttf,.otf"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadFont(f);
                e.target.value = '';
              }}
            />
          </label>
        }
      >
        <select
          aria-label="Font family"
          value={
            BUILTIN_FONTS.some((f) => f.id === settings.fontFamily) ||
            customFonts.some((f) => f.familyName === settings.fontFamily)
              ? settings.fontFamily
              : 'google-sans'
          }
          onChange={(e) => onChange({ fontFamily: e.target.value })}
          className="h-10 w-full rounded-xl border px-3 text-xs font-medium focus:outline-none"
          style={{ backgroundColor: inputBg, borderColor: borderCol, color: theme.text }}
        >
          {BUILTIN_FONTS.map((f) => (
            <option key={f.id} value={f.id} style={{ fontFamily: f.cssFamily }}>
              {f.label}
            </option>
          ))}
          {customFonts.map((f) => (
            <option key={f.id} value={f.familyName}>
              {f.name}
            </option>
          ))}
        </select>

        <PlayBookStepper
          label="Font size"
          valueDisplay={`${settings.fontSize}px`}
          value={settings.fontSize}
          min={13}
          max={30}
          step={1}
          onChange={(fontSize) => onChange({ fontSize })}
          theme={theme}
          leftIcon={<span className="font-display text-xs font-semibold">T</span>}
          rightIcon={<span className="font-display text-lg font-semibold">T</span>}
        />

        <PlayBookStepper
          label="Line height"
          valueDisplay={settings.lineHeight.toFixed(2)}
          value={settings.lineHeight}
          min={1.2}
          max={2.4}
          step={0.05}
          onChange={(lineHeight) => onChange({ lineHeight })}
          theme={theme}
          leftIcon={lineCompactIcon}
          rightIcon={lineWideIcon}
        />

        <PlayBookStepper
          label="Character spacing"
          valueDisplay={settings.letterSpacing.toFixed(2)}
          value={settings.letterSpacing}
          min={-0.02}
          max={0.14}
          step={0.01}
          onChange={(letterSpacing) => onChange({ letterSpacing })}
          theme={theme}
          leftIcon={charTightIcon}
          rightIcon={charWideIcon}
        />

        <div>
          <p className="mb-1.5 text-[11px] font-medium" style={{ color: theme.muted }}>
            Alignment
          </p>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                ['left', AlignLeft, 'Align left'],
                ['center', AlignCenter, 'Align center'],
                ['right', AlignRight, 'Align right'],
                ['justify', AlignJustify, 'Justify'],
              ] as [TextAlignment, typeof AlignLeft, string][]
            ).map(([val, Icon, label]) => {
              const active = settings.alignment === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-label={label}
                  onClick={() => onChange({ alignment: val })}
                  className="flex h-10 items-center justify-center rounded-xl border transition-colors"
                  style={{
                    backgroundColor: active ? activeBg : inputBg,
                    borderColor: active ? activeBorder : borderCol,
                    color: active ? activeText : theme.text,
                  }}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-medium" style={{ color: theme.muted }}>
            Font weight
          </p>
          <div className="grid grid-cols-4 gap-2">
            {([400, 500, 600, 700] as const).map((w) => {
              const active = settings.fontWeight === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => onChange({ fontWeight: w })}
                  className="h-9 rounded-xl border text-[11px] tabular-nums transition-colors"
                  style={{
                    fontWeight: w,
                    backgroundColor: active ? activeBg : inputBg,
                    borderColor: active ? activeBorder : borderCol,
                    color: active ? activeText : theme.text,
                  }}
                >
                  {w}
                </button>
              );
            })}
          </div>
        </div>
      </SectionBox>

      {/* 3. Page layout */}
      <SectionBox
        title="Page layout"
        subtitle="Turn direction & flow"
        icon={<BookOpen className="h-4 w-4" />}
        iconColor={theme.isDark ? '#5EEAD4' : '#0F766E'}
        iconBgLight="#CCFBF1"
        iconBgDark="rgba(13,148,136,0.2)"
        theme={theme}
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChange({ scrollMode: 'paginated' })}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-medium transition-colors"
            style={{
              backgroundColor: settings.scrollMode === 'paginated' ? activeBg : inputBg,
              borderColor: settings.scrollMode === 'paginated' ? activeBorder : borderCol,
              color: settings.scrollMode === 'paginated' ? activeText : theme.text,
            }}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Horizontal</span>
          </button>
          <button
            type="button"
            onClick={() => onChange({ scrollMode: 'vertical' })}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-medium transition-colors"
            style={{
              backgroundColor: settings.scrollMode === 'vertical' ? activeBg : inputBg,
              borderColor: settings.scrollMode === 'vertical' ? activeBorder : borderCol,
              color: settings.scrollMode === 'vertical' ? activeText : theme.text,
            }}
          >
            <ScrollText className="h-4 w-4" aria-hidden="true" />
            <span>Vertical</span>
          </button>
        </div>

        <div className="rounded-xl border px-3" style={{ borderColor: borderCol, backgroundColor: inputBg }}>
          <label className="flex cursor-pointer items-center justify-between py-2.5 text-xs">
            <span className="font-medium">First-line indent</span>
            <input
              type="checkbox"
              checked={settings.firstLineIndent}
              onChange={(e) => onChange({ firstLineIndent: e.target.checked })}
              className="h-4 w-4 accent-[var(--rr-accent)]"
            />
          </label>
          <label
            className="flex cursor-pointer items-center justify-between border-t py-2.5 text-xs"
            style={{ borderColor: borderCol }}
          >
            <span className="font-medium">Drop caps</span>
            <input
              type="checkbox"
              checked={settings.dropCaps}
              onChange={(e) => onChange({ dropCaps: e.target.checked })}
              className="h-4 w-4 accent-[var(--rr-accent)]"
            />
          </label>
        </div>
      </SectionBox>

      {/* 4. Reading ruler & focus */}
      <SectionBox
        title="Reading ruler & focus"
        subtitle="Track lines without strain"
        icon={<Ruler className="h-4 w-4" />}
        iconColor={theme.isDark ? '#C4B5FD' : '#6D28D9'}
        iconBgLight="#EDE9FE"
        iconBgDark="rgba(124,58,237,0.2)"
        theme={theme}
      >
        <div className="rounded-xl border px-3" style={{ borderColor: borderCol, backgroundColor: inputBg }}>
          <label className="flex cursor-pointer items-center justify-between py-2.5 text-xs">
            <span className="font-medium">Reading ruler</span>
            <input
              type="checkbox"
              checked={settings.rulerEnabled}
              onChange={(e) => onChange({ rulerEnabled: e.target.checked })}
              className="h-4 w-4 accent-[var(--rr-accent)]"
            />
          </label>
          <label
            className="flex cursor-pointer items-center justify-between border-t py-2.5 text-xs"
            style={{ borderColor: borderCol }}
          >
            <span className="font-medium">Bionic reading</span>
            <input
              type="checkbox"
              checked={settings.bionicReading}
              onChange={(e) => onChange({ bionicReading: e.target.checked })}
              className="h-4 w-4 accent-[var(--rr-accent)]"
            />
          </label>
          <label
            className="flex cursor-pointer items-center justify-between border-t py-2.5 text-xs"
            style={{ borderColor: borderCol }}
          >
            <span className="font-medium">Focus paragraph</span>
            <input
              type="checkbox"
              checked={settings.paragraphFocus}
              onChange={(e) => onChange({ paragraphFocus: e.target.checked })}
              className="h-4 w-4 accent-[var(--rr-accent)]"
            />
          </label>
        </div>

        <PlayBookStepper
          label="Ruler height"
          valueDisplay={`${settings.rulerHeight}px`}
          value={settings.rulerHeight}
          min={24}
          max={96}
          step={4}
          onChange={(rulerHeight) => onChange({ rulerHeight })}
          theme={theme}
        />

        <PlayBookStepper
          label="Ruler opacity"
          valueDisplay={`${Math.round(settings.rulerOpacity * 100)}%`}
          value={Math.round(settings.rulerOpacity * 100)}
          min={5}
          max={50}
          step={5}
          onChange={(pct) => onChange({ rulerOpacity: pct / 100 })}
          theme={theme}
        />
      </SectionBox>

      {/* 5. Display & eye comfort */}
      <SectionBox
        title="Display & eye comfort"
        subtitle="Dimming & warm blue-light filter"
        icon={theme.isDark ? <Eye className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        iconColor={theme.isDark ? '#FDBA74' : '#B45309'}
        iconBgLight="#FEF3C7"
        iconBgDark="rgba(217,119,6,0.2)"
        theme={theme}
      >
        <PlayBookStepper
          label="Brightness"
          valueDisplay={`${Math.round(settings.brightness * 100)}%`}
          value={Math.round(settings.brightness * 100)}
          min={40}
          max={100}
          step={5}
          onChange={(pct) => onChange({ brightness: pct / 100 })}
          theme={theme}
        />

        <PlayBookStepper
          label="Warm filter"
          valueDisplay={`${Math.round(settings.blueLightFilter * 100)}%`}
          value={Math.round(settings.blueLightFilter * 100)}
          min={0}
          max={45}
          step={5}
          onChange={(pct) => onChange({ blueLightFilter: pct / 100 })}
          theme={theme}
        />
      </SectionBox>

      {/* 6. Read aloud speed */}
      <SectionBox
        title="Read aloud & voice"
        subtitle="Speech speed for hands-free listening"
        icon={<Volume2 className="h-4 w-4" />}
        iconColor={theme.isDark ? '#86EFAC' : '#15803D'}
        iconBgLight="#DCFCE7"
        iconBgDark="rgba(22,163,74,0.2)"
        theme={theme}
      >
        <PlayBookStepper
          label="Voice speed"
          valueDisplay={`${(settings.ttsRate || 1).toFixed(1)}×`}
          value={Math.round((settings.ttsRate || 1) * 10)}
          min={6}
          max={20}
          step={1}
          onChange={(val) => onChange({ ttsRate: val / 10 })}
          theme={theme}
        />
      </SectionBox>
    </div>
  );
}
