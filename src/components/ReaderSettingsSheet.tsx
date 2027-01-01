import {
  Bookmark as BookmarkIcon,
  BookmarkCheck,
  BookOpen,
  Globe,
  List,
  Pause,
  Pencil,
  Play,
  Search,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { CustomFontRecord, ReaderSettings } from '../types';
import type { ReadingThemeSpec } from '../utils/themeTokens';
import { SectionBox } from './PlayBookStepper';
import { ReaderSettingsSections } from './ReaderSettingsSections';

export interface ReaderToolActions {
  isBookmarked: boolean;
  isSpeaking: boolean;
  autoScrollOn: boolean;
  hasScribdEmbed: boolean;
  showScribdEmbed: boolean;
  onOpenChapters: () => void;
  onToggleBookmark: () => void;
  onOpenEdit: () => void;
  onOpenSearch: () => void;
  onToggleReadAloud: () => void;
  onToggleAutoScroll: () => void;
  onToggleScribdEmbed: () => void;
}

interface ReaderSettingsSheetProps {
  settings: ReaderSettings;
  theme: ReadingThemeSpec;
  customFonts: CustomFontRecord[];
  actions?: ReaderToolActions;
  onChange: (patch: Partial<ReaderSettings>) => void;
  onUploadFont: (file: File) => void;
  onClose: () => void;
}

export function ReaderSettingsSheet({
  settings,
  theme,
  customFonts,
  actions,
  onChange,
  onUploadFont,
  onClose,
}: ReaderSettingsSheetProps) {
  const sheetBg = theme.isDark ? '#0D0D10' : theme.bg;
  const borderCol = theme.isDark ? 'rgba(255,255,255,0.12)' : theme.border;
  const btnBg = theme.isDark ? '#1D1D23' : '#FFFFFF';
  const btnBorder = theme.isDark ? 'rgba(255,255,255,0.14)' : 'rgba(28,27,25,0.14)';

  const tileClass =
    'flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition-colors hover:bg-current/5 active:scale-[0.98]';

  return (
    <div
      className="rr-backdrop-in absolute inset-0 z-50 flex flex-col justify-end bg-black/35"
      role="dialog"
      aria-modal="true"
      aria-label="Reader settings"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: sheetBg,
          color: theme.text,
          borderColor: borderCol,
          ['--rr-accent' as string]: theme.accent,
        }}
        className="rr-sheet-in max-h-[82%] w-full overflow-y-auto rounded-t-[28px] border-t px-3.5 pb-6 pt-2.5 shadow-2xl"
      >
        <div className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-current opacity-30" />

        <div className="mb-3 flex items-center justify-between px-0.5">
          <h2 className="font-display text-sm font-semibold">Reading options</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reading options"
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-current/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rr-sheet-stagger space-y-3">
          {actions && (
            <>
              <SectionBox
                title="Chapters & search"
                subtitle="Jump to chapters or find text"
                icon={<List className="h-4 w-4" />}
                iconColor="#2563EB"
                iconBgLight="rgba(37,99,235,0.12)"
                iconBgDark="rgba(59,130,246,0.22)"
                theme={theme}
              >
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={actions.showScribdEmbed}
                    onClick={() => {
                      onClose();
                      actions.onOpenChapters();
                    }}
                    className={`${tileClass} disabled:opacity-40`}
                    style={{ backgroundColor: btnBg, borderColor: btnBorder, color: theme.text }}
                  >
                    <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Chapters</span>
                  </button>
                  <button
                    type="button"
                    disabled={actions.showScribdEmbed}
                    onClick={() => {
                      onClose();
                      actions.onOpenSearch();
                    }}
                    className={`${tileClass} disabled:opacity-40`}
                    style={{ backgroundColor: btnBg, borderColor: btnBorder, color: theme.text }}
                  >
                    <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Search</span>
                  </button>
                </div>
              </SectionBox>

              <SectionBox
                title="Bookmark & edit"
                subtitle="Save this page or edit text offline"
                icon={<Pencil className="h-4 w-4" />}
                iconColor="#16A34A"
                iconBgLight="rgba(22,163,74,0.12)"
                iconBgDark="rgba(34,197,94,0.22)"
                theme={theme}
              >
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={actions.onToggleBookmark}
                    className={tileClass}
                    style={{
                      backgroundColor: actions.isBookmarked ? 'rgba(22,163,74,0.12)' : btnBg,
                      borderColor: actions.isBookmarked ? '#16A34A' : btnBorder,
                      color: actions.isBookmarked ? '#15803D' : theme.text,
                    }}
                  >
                    {actions.isBookmarked ? (
                      <BookmarkCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <BookmarkIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{actions.isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={actions.showScribdEmbed}
                    onClick={() => {
                      onClose();
                      actions.onOpenEdit();
                    }}
                    className={`${tileClass} disabled:opacity-40`}
                    style={{ backgroundColor: btnBg, borderColor: btnBorder, color: theme.text }}
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Edit text</span>
                  </button>
                </div>
              </SectionBox>

              <SectionBox
                title="Read aloud & scroll"
                subtitle="Hands-free audio and smooth scroll"
                icon={<Volume2 className="h-4 w-4" />}
                iconColor="#9333EA"
                iconBgLight="rgba(147,51,234,0.12)"
                iconBgDark="rgba(168,85,247,0.22)"
                theme={theme}
              >
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={actions.showScribdEmbed}
                    onClick={actions.onToggleReadAloud}
                    className={`${tileClass} disabled:opacity-40`}
                    style={{
                      backgroundColor: actions.isSpeaking ? 'rgba(147,51,234,0.12)' : btnBg,
                      borderColor: actions.isSpeaking ? '#9333EA' : btnBorder,
                      color: actions.isSpeaking ? '#9333EA' : theme.text,
                    }}
                  >
                    {actions.isSpeaking ? (
                      <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{actions.isSpeaking ? 'Stop audio' : 'Read aloud'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={actions.showScribdEmbed}
                    onClick={() => {
                      actions.onToggleAutoScroll();
                      onClose();
                    }}
                    className={`${tileClass} disabled:opacity-40`}
                    style={{
                      backgroundColor: actions.autoScrollOn ? 'rgba(147,51,234,0.12)' : btnBg,
                      borderColor: actions.autoScrollOn ? '#9333EA' : btnBorder,
                      color: actions.autoScrollOn ? '#9333EA' : theme.text,
                    }}
                  >
                    {actions.autoScrollOn ? (
                      <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{actions.autoScrollOn ? 'Stop scroll' : 'Start scroll'}</span>
                  </button>
                </div>
              </SectionBox>

              {actions.hasScribdEmbed && (
                <SectionBox
                  title="Scribd pages"
                  subtitle="Switch between embedded pages and EPUB text"
                  icon={<Globe className="h-4 w-4" />}
                  iconColor="#EA580C"
                  iconBgLight="rgba(234,88,12,0.12)"
                  iconBgDark="rgba(249,115,22,0.22)"
                  theme={theme}
                >
                  <button
                    type="button"
                    onClick={() => {
                      actions.onToggleScribdEmbed();
                      onClose();
                    }}
                    className={`${tileClass} w-full`}
                    style={{
                      backgroundColor: actions.showScribdEmbed ? 'rgba(234,88,12,0.12)' : btnBg,
                      borderColor: '#EA580C',
                      color: theme.text,
                    }}
                  >
                    {actions.showScribdEmbed ? (
                      <>
                        <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Switch to EPUB free-flow text</span>
                      </>
                    ) : (
                      <>
                        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Read Scribd pages</span>
                      </>
                    )}
                  </button>
                </SectionBox>
              )}
            </>
          )}

          <ReaderSettingsSections
            settings={settings}
            theme={theme}
            customFonts={customFonts}
            onChange={onChange}
            onUploadFont={onUploadFont}
            compact
          />
        </div>
      </div>
    </div>
  );
}
