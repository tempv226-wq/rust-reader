import { useState } from 'react';
import {
  FileUp,
  FolderOpen,
  Highlighter,
  Link2,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import type { CustomFontRecord, ReaderSettings } from '../types';
import type { ReadingThemeSpec } from '../utils/themeTokens';
import { SectionBox } from './PlayBookStepper';
import { ReaderSettingsSections } from './ReaderSettingsSections';
import { usePWAInstall } from '../utils/usePWAInstall';

interface SettingsViewProps {
  theme: ReadingThemeSpec;
  settings: ReaderSettings;
  customFonts: CustomFontRecord[];
  highlightsCount: number;
  bookmarksCount: number;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onResetSettings: () => void;
  onUploadFont: (file: File) => void;
  onOpenImport: (tab: 'file' | 'url') => void;
  onOpenHighlights: () => void;
}

export function SettingsView({
  theme,
  settings,
  customFonts,
  highlightsCount,
  bookmarksCount,
  onUpdateSettings,
  onResetSettings,
  onUploadFont,
  onOpenImport,
  onOpenHighlights,
}: SettingsViewProps) {
  const [resetNotice, setResetNotice] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const inputBg = theme.isDark ? '#1D1D23' : '#FFFFFF';
  const borderCol = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,27,25,0.12)';

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      {/* Sticky header */}
      <header
        className="shrink-0 border-b px-4 pb-3 pt-4"
        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
      >
        <h1 className="font-display text-lg font-semibold leading-tight">Settings</h1>
        <p className="mt-0.5 text-[11px]" style={{ color: theme.muted }}>
          Reading controls, themes &amp; display
        </p>
      </header>

      {/* Scrollable colored section boxes */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-3.5 py-3.5">
        {/* 1. All Reader Settings (colored section boxes + Google Play Books steppers) */}
        <ReaderSettingsSections
          settings={settings}
          theme={theme}
          customFonts={customFonts}
          onChange={onUpdateSettings}
          onUploadFont={onUploadFont}
        />

        {/* 2. Tools & Shortcuts */}
        <SectionBox
          title="Library & saved notes"
          subtitle="Import files, links & highlights"
          icon={<FolderOpen className="h-4 w-4" />}
          iconColor={theme.isDark ? '#86EFAC' : '#15803D'}
          iconBgLight="#DCFCE7"
          iconBgDark="rgba(22,163,74,0.2)"
          theme={theme}
        >
          <div className="rounded-xl border" style={{ borderColor: borderCol, backgroundColor: inputBg }}>
            <button
              type="button"
              onClick={onOpenHighlights}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Highlighter className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                <span>Highlights &amp; bookmarks</span>
              </span>
              <span className="text-[10px] tabular-nums" style={{ color: theme.muted }}>
                {highlightsCount} · {bookmarksCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenImport('file')}
              className="flex w-full items-center justify-between border-t px-3 py-2.5 text-left text-xs"
              style={{ borderColor: borderCol }}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <FileUp className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />
                <span>Import from device</span>
              </span>
              <span className="text-[10px]" style={{ color: theme.muted }}>
                PDF, MOBI, EPUB…
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenImport('url')}
              className="flex w-full items-center justify-between border-t px-3 py-2.5 text-left text-xs"
              style={{ borderColor: borderCol }}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Link2 className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>Open document link</span>
              </span>
              <span className="text-[10px]" style={{ color: theme.muted }}>
                https://
              </span>
            </button>
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => {
                  if (isInstallable) void install();
                  else setShowIOSGuide((v) => !v);
                }}
                className="flex w-full items-center justify-between border-t px-3 py-2.5 text-left text-xs"
                style={{ borderColor: borderCol }}
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <Smartphone className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  <span>{isIOS ? 'Add to Home Screen' : 'Install Android app'}</span>
                </span>
                <span className="text-[10px] font-semibold" style={{ color: theme.accent }}>
                  Install
                </span>
              </button>
            )}
            {showIOSGuide && isIOS && !isInstalled && (
              <p
                className="border-t px-3 py-2 text-[10px] leading-relaxed"
                style={{ borderColor: borderCol, color: theme.muted }}
              >
                Tap Safari&apos;s Share button, then choose &ldquo;Add to Home Screen&rdquo;.
              </p>
            )}
          </div>
        </SectionBox>

        {/* 3. Reset to defaults */}
        <SectionBox
          title="Default settings"
          subtitle="Current reading setup is saved as default"
          icon={<RotateCcw className="h-4 w-4" />}
          iconColor={theme.accent}
          iconBgLight={theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}
          iconBgDark="rgba(255,255,255,0.08)"
          theme={theme}
        >
          <button
            type="button"
            onClick={() => {
              onResetSettings();
              setResetNotice(true);
              window.setTimeout(() => setResetNotice(false), 2200);
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-transform active:scale-95"
            style={{
              backgroundColor: inputBg,
              borderColor: theme.accent,
              color: theme.accent,
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{resetNotice ? 'Default settings restored' : 'Reset to default'}</span>
          </button>
        </SectionBox>
      </div>
    </div>
  );
}
