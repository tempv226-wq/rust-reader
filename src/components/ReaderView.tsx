import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Lock,
  LockOpen,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  Annotation,
  BlockNode,
  Bookmark,
  CustomFontRecord,
  DocumentChapter,
  DocumentRecord,
  ReaderSettings,
} from '../types';
import { paginateChapters, splitBionicWord, splitTextWithHighlights } from '../utils/formatLogic';
import { cleanGlyphs, formatElapsedTimer, parseScribdUrl } from '../utils/scribdParser';
import { HIGHLIGHT_COLORS, resolveFontFamilyCss, resolveReadingTheme } from '../utils/themeTokens';
import { ReaderSettingsSheet } from './ReaderSettingsSheet';

function extractWordAtPoint(clientX: number, clientY: number, containerText: string): string {
  if (typeof document === 'undefined') return '';
  let node: Node | null = null;
  let offset = 0;
  const docWithCaret = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  if (typeof docWithCaret.caretRangeFromPoint === 'function') {
    const range = docWithCaret.caretRangeFromPoint(clientX, clientY);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  } else if (typeof docWithCaret.caretPositionFromPoint === 'function') {
    const pos = docWithCaret.caretPositionFromPoint(clientX, clientY);
    if (pos) {
      node = pos.offsetNode;
      offset = pos.offset;
    }
  }
  if (!node || node.nodeType !== Node.TEXT_NODE) return '';
  const text = node.textContent ?? '';
  if (!text) return '';
  const clamped = Math.max(0, Math.min(text.length, offset));
  let start = clamped;
  let end = clamped;
  while (start > 0 && /[\p{L}\p{N}'’-]/u.test(text[start - 1])) start--;
  while (end < text.length && /[\p{L}\p{N}'’-]/u.test(text[end])) end++;
  const candidate = cleanGlyphs(text.slice(start, end)).replace(/^['’\-]+|['’\-]+$/g, '');
  if (!candidate || candidate.length >= containerText.length * 0.98) return '';
  return candidate;
}

interface ReaderViewProps {
  doc: DocumentRecord;
  annotations: Annotation[];
  bookmarks: Bookmark[];
  settings: ReaderSettings;
  customFonts: CustomFontRecord[];
  initialChapterIndex?: number;
  initialBlockId?: string;
  controlsVisible: boolean;
  onToggleControls: () => void;
  onSetControlsVisible: (visible: boolean) => void;
  onOpenLibrary: () => void;
  onUpdateProgress: (docId: string, page: number, totalPages: number, chapterIndex: number, progress: number, blockId?: string) => void;
  onUpdateDocumentChapters: (docId: string, chapters: DocumentChapter[]) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onUploadFont: (file: File) => void;
  onAddAnnotation: (ann: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onDeleteAnnotation?: (id: string) => void;
  onToggleBookmark: (doc: DocumentRecord, chapterIndex: number, page: number, excerpt?: string) => void;
}

export function ReaderView({
  doc,
  annotations,
  bookmarks,
  settings,
  customFonts,
  initialChapterIndex,
  initialBlockId,
  controlsVisible,
  onToggleControls,
  onSetControlsVisible,
  onOpenLibrary,
  onUpdateProgress,
  onUpdateDocumentChapters,
  onUpdateSettings,
  onUploadFont,
  onAddAnnotation,
  onDeleteAnnotation,
  onToggleBookmark,
}: ReaderViewProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [lockBanner, setLockBanner] = useState<string | null>(null);
  const [jumpInput, setJumpInput] = useState(String(doc.currentPage));
  const [searchQuery, setSearchQuery] = useState('');
  const [editDraft, setEditDraft] = useState('');
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [popupPos, setPopupPos] = useState<{ left: number; top: number } | null>(null);
  const [wordDraft, setWordDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [rulerY, setRulerY] = useState(280);
  const [toast, setToast] = useState<string | null>(null);
  const [interactionTick, setInteractionTick] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoScrollOn, setAutoScrollOn] = useState(false);

  // Subtle reading-screen transition & green tap-pulse state
  const [pageDir, setPageDir] = useState<'next' | 'prev' | null>(null);
  const [pageAnimSeq, setPageAnimSeq] = useState(0);
  const [tapPulse, setTapPulse] = useState<{ side: 'prev' | 'next'; seq: number } | null>(null);
  const [tapRipple, setTapRipple] = useState<{ x: number; y: number; color: 'green' | 'neutral'; seq: number } | null>(null);
  const [holdIndicator, setHoldIndicator] = useState<{ x: number; y: number; seq: number } | null>(null);
  const [recentHighlightKey, setRecentHighlightKey] = useState<string | null>(null);

  const scribdEmbedUrl = useMemo(() => {
    if (doc.embedUrl) return doc.embedUrl;
    if (doc.sourceUrl) {
      const info = parseScribdUrl(doc.sourceUrl);
      if (info.isScribd && info.embedUrl) return info.embedUrl;
    }
    return null;
  }, [doc.embedUrl, doc.sourceUrl]);

  const docTextLength = useMemo(
    () => doc.chapters.reduce((sum, ch) => sum + ch.blocks.reduce((s, b) => s + b.text.length, 0), 0),
    [doc.chapters]
  );

  // For Scribd links with only a short notice or custom-font fallback, open the official embed viewer directly
  const [showScribdEmbed, setShowScribdEmbed] = useState<boolean>(
    () => Boolean(scribdEmbedUrl) && (doc.chapters.every((ch) => ch.blocks.some((b) => /custom page font/i.test(b.text))) || docTextLength < 220)
  );

  // Reading stopwatch timer: strictly hidden & stopped until screen is locked (no wall clock)
  const [lockStartedAt, setLockStartedAt] = useState<number | null>(null);
  const [lockedElapsedSec, setLockedElapsedSec] = useState<number>(0);

  const surfaceWrapRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const touchXRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);
  const tapPulseTimerRef = useRef<number | null>(null);
  const tapRippleTimerRef = useRef<number | null>(null);
  const recentHighlightTimerRef = useRef<number | null>(null);

  const theme = useMemo(() => resolveReadingTheme(settings), [settings]);
  const fontCss = useMemo(
    () => resolveFontFamilyCss(settings.fontFamily, customFonts),
    [settings.fontFamily, customFonts]
  );

  // Tick elapsed reading timer once per second ONLY while locked
  useEffect(() => {
    if (!isLocked || lockStartedAt === null) {
      setLockedElapsedSec(0);
      return;
    }
    setLockedElapsedSec(Math.max(0, Math.floor((Date.now() - lockStartedAt) / 1000)));
    const id = window.setInterval(() => {
      setLockedElapsedSec(Math.max(0, Math.floor((Date.now() - lockStartedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isLocked, lockStartedAt]);

  // Cleanup pending timers on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
      if (tapPulseTimerRef.current !== null) window.clearTimeout(tapPulseTimerRef.current);
      if (tapRippleTimerRef.current !== null) window.clearTimeout(tapRippleTimerRef.current);
      if (recentHighlightTimerRef.current !== null) window.clearTimeout(recentHighlightTimerRef.current);
    };
  }, []);

  // Stop speech when switching book or unmounting
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [doc.id]);

  // Reflow ALL document chapters into real free-flow pages scaled by fontSize & lineHeight
  const pages = useMemo(
    () => paginateChapters(doc.chapters, settings.fontSize, settings.lineHeight),
    [doc.chapters, settings.fontSize, settings.lineHeight]
  );

  const totalPages = pages.length;

  const [pageIdx, setPageIdx] = useState(() => {
    if (initialBlockId) {
      const hit = pages.findIndex((p) => p.blocks.some((b) => b.id === initialBlockId));
      if (hit >= 0) return hit;
    }
    if (initialChapterIndex !== undefined) {
      const hit = pages.findIndex((p) => p.chapterIndex === initialChapterIndex);
      if (hit >= 0) return hit;
    }
    return Math.min(Math.max(0, (doc.currentPage || 1) - 1), Math.max(0, totalPages - 1));
  });

  useEffect(() => {
    if (initialBlockId) {
      const hit = pages.findIndex((p) => p.blocks.some((b) => b.id === initialBlockId));
      if (hit >= 0) {
        setPageIdx(hit);
        return;
      }
    }
    if (initialChapterIndex !== undefined) {
      const hit = pages.findIndex((p) => p.chapterIndex === initialChapterIndex);
      if (hit >= 0) {
        setPageIdx(hit);
        return;
      }
    }
    setPageIdx(
      Math.min(Math.max(0, (doc.currentPage || 1) - 1), Math.max(0, pages.length - 1))
    );
    setActiveBlockId(null);
    setPopupPos(null);
    setShowEdit(false);
    setPageDir(null);
    setShowScribdEmbed(
      Boolean(scribdEmbedUrl) &&
        (doc.chapters.some((ch) => ch.blocks.some((b) => /custom page font/i.test(b.text))) ||
          docTextLength < 220)
    );
  }, [doc.id, initialBlockId, initialChapterIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const safePageIdx = Math.min(Math.max(0, pageIdx), Math.max(0, totalPages - 1));
  const currentSlice = pages[safePageIdx] ?? pages[0];
  const currentPageNum = safePageIdx + 1;
  const progressPct = Math.round((currentPageNum / Math.max(1, totalPages)) * 100);

  const visibleBlocks =
    settings.scrollMode === 'paginated'
      ? currentSlice?.blocks ?? []
      : doc.chapters.flatMap((ch) => ch.blocks);

  const docAnnotations = useMemo(
    () => annotations.filter((a) => a.documentId === doc.id),
    [annotations, doc.id]
  );

  const isBookmarked = useMemo(
    () => bookmarks.some((b) => b.documentId === doc.id && b.page === currentPageNum),
    [bookmarks, doc.id, currentPageNum]
  );

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: { pageIdx: number; pageNum: number; snippet: string }[] = [];
    for (let i = 0; i < pages.length; i++) {
      for (const b of pages[i].blocks) {
        const text = cleanGlyphs(b.text);
        const pos = text.toLowerCase().indexOf(q);
        if (pos >= 0) {
          const start = Math.max(0, pos - 24);
          const end = Math.min(text.length, pos + q.length + 46);
          results.push({
            pageIdx: i,
            pageNum: i + 1,
            snippet: `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`,
          });
          if (results.length >= 25) return results;
          break;
        }
      }
    }
    return results;
  }, [pages, searchQuery]);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 1800);
  }, []);

  const showGreenLockPopup = useCallback((msg: string) => {
    setLockBanner(msg);
    window.setTimeout(() => setLockBanner((p) => (p === msg ? null : p)), 3000);
  }, []);

  const bumpInteraction = useCallback(() => {
    setInteractionTick((n) => n + 1);
  }, []);

  const triggerTapPulse = useCallback((side: 'prev' | 'next') => {
    setTapPulse({ side, seq: Date.now() });
    if (tapPulseTimerRef.current !== null) window.clearTimeout(tapPulseTimerRef.current);
    tapPulseTimerRef.current = window.setTimeout(() => {
      setTapPulse(null);
    }, 480);
  }, []);

  const triggerTapRipple = useCallback((clientX: number, clientY: number, color: 'green' | 'neutral') => {
    const rect = surfaceWrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setTapRipple({
      x: clientX - rect.left,
      y: clientY - rect.top,
      color,
      seq: Date.now(),
    });
    if (tapRippleTimerRef.current !== null) window.clearTimeout(tapRippleTimerRef.current);
    tapRippleTimerRef.current = window.setTimeout(() => {
      setTapRipple(null);
    }, 480);
  }, []);

  const goToPage = useCallback(
    (nextIdx: number, showGreenTap?: 'prev' | 'next') => {
      const clamped = Math.max(0, Math.min(totalPages - 1, nextIdx));
      if (clamped !== safePageIdx) {
        const dir: 'next' | 'prev' = clamped > safePageIdx ? 'next' : 'prev';
        setPageDir(dir);
        setPageAnimSeq((n) => n + 1);
        if (showGreenTap) triggerTapPulse(showGreenTap);
      } else if (showGreenTap) {
        // Gentle green feedback even at first/last page edge
        triggerTapPulse(showGreenTap);
      }
      setPageIdx(clamped);
      setActiveBlockId(null);
      setPopupPos(null);
      const slice = pages[clamped];
      const pNum = clamped + 1;
      const pct = Math.round((pNum / Math.max(1, totalPages)) * 100);
      onUpdateProgress(doc.id, pNum, totalPages, slice?.chapterIndex ?? 0, pct, slice?.blocks[0]?.id);
      areaRef.current?.scrollTo({ top: 0 });
    },
    [doc.id, onUpdateProgress, pages, safePageIdx, totalPages, triggerTapPulse]
  );

  // Auto-hide all overlay controls after 5 seconds (paused when a modal/sheet/highlight bar or Scribd iframe is open)
  useEffect(() => {
    if (!controlsVisible || isLocked || showScribdEmbed) return;
    if (showSettings || showToc || showJump || showSearch || showEdit || activeBlockId !== null) return;
    const timer = window.setTimeout(() => {
      onSetControlsVisible(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [controlsVisible, isLocked, showScribdEmbed, showSettings, showToc, showJump, showSearch, showEdit, activeBlockId, interactionTick, onSetControlsVisible]);

  // Smooth Auto-Scroll (scrolls continuously in vertical mode, advances pages gently in horizontal mode)
  useEffect(() => {
    if (!autoScrollOn) return;
    if (settings.scrollMode === 'vertical') {
      const id = window.setInterval(() => {
        const el = areaRef.current;
        if (!el) return;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setAutoScrollOn(false);
        } else {
          el.scrollTop += 1;
        }
      }, 40);
      return () => window.clearInterval(id);
    }
    const id = window.setInterval(() => {
      if (safePageIdx < totalPages - 1) {
        goToPage(safePageIdx + 1);
      } else {
        setAutoScrollOn(false);
      }
    }, 12_000);
    return () => window.clearInterval(id);
  }, [autoScrollOn, goToPage, safePageIdx, settings.scrollMode, totalPages]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      bumpInteraction();
      if (e.key === 'ArrowRight') goToPage(safePageIdx + 1);
      else if (e.key === 'ArrowLeft') goToPage(safePageIdx - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bumpInteraction, goToPage, safePageIdx]);

  const handleLockControls = () => {
    window.getSelection()?.removeAllRanges();
    setIsLocked(true);
    setLockStartedAt(Date.now());
    setLockedElapsedSec(0);
    setShowSettings(false);
    setShowToc(false);
    setShowJump(false);
    setShowSearch(false);
    setShowEdit(false);
    setActiveBlockId(null);
    setPopupPos(null);
    onSetControlsVisible(false);
    showGreenLockPopup('Screen locked · Tap lock to unlock');
  };

  const handleUnlockAndShow = useCallback(() => {
    window.getSelection()?.removeAllRanges();
    setIsLocked(false);
    setLockStartedAt(null);
    setLockedElapsedSec(0);
    onSetControlsVisible(true);
    bumpInteraction();
    flash('Controls unlocked');
  }, [bumpInteraction, flash, onSetControlsVisible]);

  const handleDoubleTapSurface = useCallback(() => {
    lastTapRef.current = 0;
    window.getSelection()?.removeAllRanges();
    if (isLocked) {
      // Only tapping the lock/unlock button releases the lock
      return;
    }
    onSetControlsVisible(true);
    bumpInteraction();
  }, [bumpInteraction, isLocked, onSetControlsVisible]);

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, [data-highlight-bar]')) return;

    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    if (activeBlockId !== null) {
      setActiveBlockId(null);
      setPopupPos(null);
      return;
    }

    const now = Date.now();
    const isDoubleTap = now - lastTapRef.current < 360;
    lastTapRef.current = now;

    if (isDoubleTap) {
      handleDoubleTapSurface();
      return;
    }

    const activeSelection = window.getSelection()?.toString().trim() ?? '';
    if (activeSelection.length > 0) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);

    bumpInteraction();
    if (settings.scrollMode === 'paginated') {
      if (relX > 0.66) {
        triggerTapRipple(e.clientX, e.clientY, 'green');
        goToPage(safePageIdx + 1, 'next');
        return;
      }
      if (relX < 0.34) {
        triggerTapRipple(e.clientX, e.clientY, 'green');
        goToPage(safePageIdx - 1, 'prev');
        return;
      }
    }

    // Subtle neutral ripple for center tap
    triggerTapRipple(e.clientX, e.clientY, 'neutral');

    // When locked, single center tap keeps controls hidden!
    if (isLocked) {
      return;
    }
    onToggleControls();
  };

  // Close highlight popup on Escape
  useEffect(() => {
    if (!activeBlockId) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveBlockId(null);
        setPopupPos(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [activeBlockId]);

  const toggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      flash('Read aloud unavailable in this browser');
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const text = visibleBlocks.map((b) => cleanGlyphs(b.text)).filter(Boolean).join('. ');
    if (!text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = settings.ttsRate || 1.0;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const openEditor = () => {
    const content = visibleBlocks.map((b) => cleanGlyphs(b.text)).join('\n\n');
    setEditDraft(content);
    setShowEdit(true);
  };

  const saveEditedText = (e: React.FormEvent) => {
    e.preventDefault();
    const chIdx = currentSlice?.chapterIndex ?? 0;
    const ch = doc.chapters[chIdx];
    if (!ch) return;
    const newLines = editDraft
      .split(/\n{2,}/)
      .map((s) => cleanGlyphs(s))
      .filter(Boolean);
    if (newLines.length === 0) return;

    const editingIds = new Set(visibleBlocks.map((b) => b.id));
    const replacementBlocks: BlockNode[] = newLines.map((text, idx) => ({
      id: visibleBlocks[idx]?.id ?? `edit-${Date.now()}-${idx}`,
      type: visibleBlocks[idx]?.type === 'heading' ? 'heading' : 'paragraph',
      text,
    }));

    const nextChapters = doc.chapters.map((chapter, ci) => {
      if (ci !== chIdx) return chapter;
      const firstPos = chapter.blocks.findIndex((b) => editingIds.has(b.id));
      if (firstPos < 0) return chapter;
      const before = chapter.blocks.slice(0, firstPos);
      const after = chapter.blocks.slice(firstPos).filter((b) => !editingIds.has(b.id));
      return {
        ...chapter,
        blocks: [...before, ...replacementBlocks, ...after],
      };
    });

    onUpdateDocumentChapters(doc.id, nextChapters);
    setShowEdit(false);
    flash('Text saved');
  };

  const applyGreenWordHighlight = (block: BlockNode) => {
    const liveSel = window.getSelection()?.toString().trim() ?? '';
    const candidate = cleanGlyphs(liveSel || wordDraft);
    const fullClean = cleanGlyphs(block.text);

    if (!candidate) {
      flash('Select word(s) to highlight');
      return;
    }
    if (candidate.length >= fullClean.length * 0.98) {
      flash('Select specific words only');
      return;
    }
    if (!fullClean.toLowerCase().includes(candidate.toLowerCase())) {
      flash('Words not found in this paragraph');
      return;
    }

    onAddAnnotation({
      documentId: doc.id,
      documentTitle: doc.title,
      chapterIndex: currentSlice?.chapterIndex ?? 0,
      chapterTitle: currentSlice?.chapterTitle ?? doc.title,
      blockId: block.id,
      page: currentPageNum,
      selectedText: candidate,
      note: noteDraft.trim(),
      color: 'green',
      style: 'highlight',
    });
    setWordDraft('');
    setNoteDraft('');
    setActiveBlockId(null);
    setPopupPos(null);
    setRecentHighlightKey(`${block.id}:${candidate.toLowerCase()}`);
    if (recentHighlightTimerRef.current !== null) window.clearTimeout(recentHighlightTimerRef.current);
    recentHighlightTimerRef.current = window.setTimeout(() => setRecentHighlightKey(null), 1000);
    window.getSelection()?.removeAllRanges();
    flash('Highlighted in green');
  };

  const renderWords = (text: string, keyPrefix: string) => {
    if (!settings.bionicReading) return text;
    return text.split(/(\s+)/).map((tok, i) => {
      if (/^\s+$/.test(tok)) return tok;
      const { prefix, rest } = splitBionicWord(tok);
      return (
        <React.Fragment key={`${keyPrefix}-${i}`}>
          <strong className="font-semibold">{prefix}</strong>
          {rest}
        </React.Fragment>
      );
    });
  };

  const renderText = (rawText: string, blockId: string) => {
    const text = cleanGlyphs(rawText);
    const phrases = docAnnotations
      .filter((a) => a.blockId === blockId)
      .map((a) => cleanGlyphs(a.selectedText))
      .filter(Boolean);

    if (phrases.length === 0) {
      return renderWords(text, blockId);
    }

    const segments = splitTextWithHighlights(text, phrases);
    const greenBg = theme.isDark ? HIGHLIGHT_COLORS.green.bgDark : HIGHLIGHT_COLORS.green.bgLight;

    return segments.map((seg, i) => {
      if (!seg.highlighted) {
        return <React.Fragment key={`${blockId}-s${i}`}>{renderWords(seg.text, `${blockId}-s${i}`)}</React.Fragment>;
      }
      const isFresh =
        recentHighlightKey !== null &&
        recentHighlightKey.startsWith(`${blockId}:`) &&
        seg.text.toLowerCase().includes(recentHighlightKey.slice(blockId.length + 1));
      return (
        <mark
          key={`${blockId}-m${i}`}
          className={`${isFresh ? 'rr-mark-flash' : 'rr-mark-fade'} rounded-[3px] px-[2px]`}
          style={{
            backgroundColor: greenBg,
            color: theme.text,
          }}
        >
          {renderWords(seg.text, `${blockId}-m${i}`)}
        </mark>
      );
    });
  };

  const activeBlock = useMemo(
    () => (activeBlockId ? visibleBlocks.find((b) => b.id === activeBlockId) ?? null : null),
    [activeBlockId, visibleBlocks]
  );

  const renderFloatingHighlightPopup = (block: BlockNode) => {
    const existing = docAnnotations.filter((a) => a.blockId === block.id);
    const wrapW = surfaceWrapRef.current?.clientWidth ?? 360;
    const popW = Math.min(276, Math.max(220, wrapW - 24));
    const leftPx = popupPos
      ? Math.max(12, Math.min(wrapW - popW - 12, popupPos.left - popW / 2))
      : Math.round((wrapW - popW) / 2);
    const topPx = popupPos ? popupPos.top : 120;

    return (
      <div
        data-highlight-bar
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="rr-popup-glow absolute z-40 rounded-2xl border p-2 backdrop-blur-md"
        style={{
          left: `${leftPx}px`,
          top: `${topPx}px`,
          width: `${popW}px`,
          backgroundColor: theme.isDark ? 'rgba(24,24,29,0.96)' : 'rgba(255,255,255,0.97)',
          borderColor: 'rgba(22,163,74,0.38)',
          color: theme.text,
        }}
      >
        <div className="flex items-center gap-1.5">
          <span
            className="h-3 w-3 shrink-0 rounded-full border border-black/15"
            style={{ backgroundColor: HIGHLIGHT_COLORS.green.swatch }}
            aria-hidden="true"
          />
          <input
            type="text"
            value={wordDraft}
            onChange={(e) => setWordDraft(e.target.value)}
            placeholder="Word to highlight…"
            aria-label="Words to highlight in green"
            autoFocus
            className="h-7 min-w-0 flex-1 rounded-lg border bg-transparent px-2 text-xs focus:outline-none"
            style={{ borderColor: theme.border, color: theme.text }}
          />
          <button
            type="button"
            onClick={() => applyGreenWordHighlight(block)}
            aria-label="Highlight words in green"
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[10px] font-semibold text-white transition-transform active:scale-95"
            style={{ backgroundColor: '#16A34A' }}
          >
            <Highlighter className="h-3 w-3" aria-hidden="true" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveBlockId(null);
              setPopupPos(null);
              setWordDraft('');
            }}
            aria-label="Close highlight bar"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-70 hover:bg-current/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-1.5 flex items-center gap-1.5">
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Note (optional)"
            aria-label="Add highlight note"
            className="h-6 flex-1 rounded-lg border bg-transparent px-2 text-[10px] focus:outline-none"
            style={{ borderColor: theme.border, color: theme.text }}
          />
          {existing.length > 0 && onDeleteAnnotation && (
            <button
              type="button"
              onClick={() => {
                existing.forEach((item) => onDeleteAnnotation(item.id));
                flash('Highlights cleared');
              }}
              className="h-6 shrink-0 rounded-lg border px-2 text-[10px] font-medium transition-colors hover:bg-current/5"
              style={{ borderColor: theme.border, color: theme.muted }}
            >
              Clear
            </button>
          )}
        </div>
      </div>
    );
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
    setHoldIndicator(null);
  };

  const startLongPress = (block: BlockNode, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelLongPress();
    const startX = e.clientX;
    const startY = e.clientY;
    longPressStartRef.current = { x: startX, y: startY };

    const wrapRectStart = surfaceWrapRef.current?.getBoundingClientRect();
    if (wrapRectStart) {
      setHoldIndicator({
        x: startX - wrapRectStart.left,
        y: startY - wrapRectStart.top,
        seq: Date.now(),
      });
    }

    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      setHoldIndicator(null);
      suppressNextClickRef.current = true;
      const sel = window.getSelection()?.toString().trim() ?? '';
      const word = sel.length > 0 ? cleanGlyphs(sel) : extractWordAtPoint(startX, startY, cleanGlyphs(block.text));
      const wrapRect = surfaceWrapRef.current?.getBoundingClientRect();
      if (wrapRect) {
        const relY = startY - wrapRect.top;
        const popH = 86;
        const top = relY > popH + 22 ? relY - popH - 12 : Math.min(wrapRect.height - popH - 12, relY + 18);
        setPopupPos({
          left: startX - wrapRect.left,
          top: Math.max(10, top),
        });
      } else {
        setPopupPos(null);
      }
      setFocusedBlockId(block.id);
      setWordDraft(word);
      setNoteDraft('');
      setActiveBlockId(block.id);
      bumpInteraction();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(18);
      }
    }, 450);
  };

  const moveLongPress = (e: React.PointerEvent) => {
    const start = longPressStartRef.current;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      cancelLongPress();
    }
  };

  const renderBlock = (block: BlockNode, idx: number) => {
    const isDimmed = settings.paragraphFocus && focusedBlockId !== null && focusedBlockId !== block.id;
    const staggerStyle =
      settings.scrollMode === 'paginated' && idx < 6
        ? { animationDelay: `${Math.min(idx, 5) * 42}ms` }
        : undefined;
    const blockAnimClass = settings.scrollMode === 'paginated' ? 'rr-block-in' : '';

    const commonProps = {
      id: `block-${block.id}`,
      onMouseEnter: () => setFocusedBlockId(block.id),
      onPointerDown: (e: React.PointerEvent) => startLongPress(block, e),
      onPointerMove: moveLongPress,
      onPointerUp: cancelLongPress,
      onPointerCancel: cancelLongPress,
      onPointerLeave: cancelLongPress,
      onContextMenu: (e: React.MouseEvent) => {
        if (suppressNextClickRef.current || activeBlockId === block.id) {
          e.preventDefault();
        }
      },
    };

    if (block.type === 'heading') {
      return (
        <h2
          key={block.id}
          {...commonProps}
          className={`${blockAnimClass} mb-4 break-words font-display font-semibold leading-snug transition-[opacity,font-size,letter-spacing] duration-200 ${isDimmed ? 'opacity-30' : ''}`}
          style={{
            ...staggerStyle,
            fontSize: `${Math.round(settings.fontSize * 1.32)}px`,
            textAlign: settings.alignment,
            overflowWrap: 'anywhere',
          }}
        >
          {renderText(block.text, block.id)}
        </h2>
      );
    }

    if (block.type === 'blockquote') {
      return (
        <div
          key={block.id}
          className={`${blockAnimClass} mb-4 transition-opacity duration-200 ${isDimmed ? 'opacity-30' : ''}`}
          style={staggerStyle}
        >
          <blockquote
            {...commonProps}
            className="break-words rounded-xl px-3.5 py-2.5 italic transition-[background-color,border-color,line-height,letter-spacing] duration-200"
            style={{
              backgroundColor: theme.surface,
              border: `1px solid ${theme.border}`,
              lineHeight: settings.lineHeight,
              letterSpacing: `${settings.letterSpacing}em`,
              textAlign: settings.alignment,
              overflowWrap: 'anywhere',
            }}
          >
            {renderText(block.text, block.id)}
          </blockquote>
        </div>
      );
    }

    const firstParagraphId = visibleBlocks.find((b) => b.type === 'paragraph')?.id;
    const useDropCap = settings.dropCaps && block.id === firstParagraphId && safePageIdx === 0;

    return (
      <div
        key={block.id}
        className={`${blockAnimClass} mb-4 transition-opacity duration-200 ${isDimmed ? 'opacity-30' : ''}`}
        style={staggerStyle}
      >
        <p
          {...commonProps}
          className={useDropCap ? 'rr-dropcap break-words transition-[line-height,letter-spacing] duration-200' : 'break-words transition-[line-height,letter-spacing] duration-200'}
          style={{
            lineHeight: settings.lineHeight,
            letterSpacing: `${settings.letterSpacing}em`,
            textIndent: settings.firstLineIndent && !useDropCap ? '1.5em' : undefined,
            textAlign: settings.alignment,
            hyphens: settings.alignment === 'justify' ? 'auto' : 'none',
            fontWeight: settings.fontWeight,
            overflowWrap: 'anywhere',
          }}
        >
          {renderText(block.text, block.id)}
        </p>
      </div>
    );
  };

  const timerText = formatElapsedTimer(lockedElapsedSec);

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        ['--rr-accent' as string]: theme.accent,
        ['--rr-surface' as string]: theme.surface,
        ['--rr-border-strong' as string]: theme.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(28,27,25,0.2)',
      }}
      onPointerDown={bumpInteraction}
      onPointerMove={(e) => {
        if (!settings.rulerEnabled) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const rawY = e.clientY - rect.top - settings.rulerHeight / 2;
        const maxY = Math.max(44, rect.height - settings.rulerHeight - 36);
        setRulerY(Math.max(44, Math.min(maxY, rawY)));
      }}
    >
      {/* Dimmer & warm blue-light overlays */}
      {settings.brightness < 0.99 && (
        <div
          className="pointer-events-none absolute inset-0 z-40 bg-black transition-opacity duration-300"
          style={{ opacity: Math.min(0.6, 1 - settings.brightness) }}
          aria-hidden="true"
        />
      )}
      {settings.blueLightFilter > 0 && (
        <div
          className="pointer-events-none absolute inset-0 z-40 bg-[#FF9A2E] mix-blend-multiply transition-opacity duration-300"
          style={{ opacity: settings.blueLightFilter }}
          aria-hidden="true"
        />
      )}

      {/* Horizontal Reading Ruler */}
      {settings.rulerEnabled && (
        <div
          className="rr-ruler-anim pointer-events-none absolute left-0 right-0 z-20 border-y"
          style={{
            top: `${rulerY}px`,
            height: `${settings.rulerHeight}px`,
            backgroundColor: theme.accent,
            opacity: settings.rulerOpacity,
            borderColor: theme.accent,
          }}
          aria-hidden="true"
        />
      )}

      {/* Unlocked: Top progress bar with page numbers & percentage */}
      {!isLocked && (
        <header
          className="rr-header-in z-30 shrink-0 border-b px-2.5 py-1.5 transition-colors duration-200"
          style={{
            borderColor: theme.border,
            backgroundColor: theme.bg,
          }}
        >
          <div className="flex items-center gap-2">
            {!showScribdEmbed ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setJumpInput(String(currentPageNum));
                    setShowJump(true);
                  }}
                  aria-label="Jump to page"
                  className="shrink-0 text-[11px] font-medium tabular-nums transition-transform active:scale-95"
                  style={{ color: theme.muted }}
                >
                  <span key={currentPageNum} className="rr-num-pop">{currentPageNum}</span> / {totalPages}
                </button>

                <button
                  type="button"
                  aria-label="Reading progress bar"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                    goToPage(Math.round(ratio * (totalPages - 1)));
                  }}
                  className="relative flex h-4 flex-1 items-center"
                >
                  <span
                    className="box-content block h-[3px] w-full overflow-hidden rounded-full border"
                    style={{
                      borderColor: theme.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(28,27,25,0.16)',
                      backgroundColor: 'transparent',
                    }}
                  >
                    <span
                      className="rr-progress-shimmer relative block h-full overflow-hidden rounded-full transition-[width] duration-300 ease-out"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: theme.accent,
                      }}
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-sm transition-[left,transform] duration-300 ease-out"
                    style={{
                      left: `${progressPct}%`,
                      backgroundColor: theme.accent,
                    }}
                  />
                </button>

                <span key={`pct-${progressPct}`} className="rr-num-pop shrink-0 text-[11px] tabular-nums" style={{ color: theme.muted }}>
                  {progressPct}%
                </span>
              </>
            ) : (
              <p className="min-w-0 flex-1 truncate px-1 text-center font-display text-[11px] font-semibold" style={{ color: theme.text }}>
                {cleanGlyphs(doc.title)}
              </p>
            )}
          </div>
        </header>
      )}

      {/* Locked: Minimal top row with ONLY small green circular timer and circular unlock button */}
      {isLocked && (
        <header className="rr-header-in z-30 flex shrink-0 items-center justify-between px-3.5 pt-2.5 pb-1">
          <div
            role="timer"
            aria-live="off"
            aria-label={timerText}
            className="rr-timer-in flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-[10px] font-bold tabular-nums text-white shadow-sm"
          >
            <span key={lockedElapsedSec} className="rr-tick-pop">{timerText}</span>
          </div>

          <button
            type="button"
            onClick={handleUnlockAndShow}
            aria-label="Unlock screen"
            title="Unlock"
            className="rr-pop-in flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#16A34A]/50 bg-[#16A34A]/12 text-[#16A34A] shadow-sm transition-transform active:scale-90"
          >
            <LockOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
      )}

      {/* Main Free-Flow Reading Surface (or Official Public Scribd Embed Viewer) */}
      <div ref={surfaceWrapRef} className="relative min-h-0 flex-1 overflow-hidden">
        {showScribdEmbed && scribdEmbedUrl ? (
          <iframe
            src={scribdEmbedUrl}
            title={cleanGlyphs(doc.title)}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            referrerPolicy="no-referrer"
            className="h-full w-full border-0 bg-white"
          />
        ) : (
          <div
            ref={areaRef}
            onClick={handleSurfaceClick}
            onDoubleClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.closest('button, input, textarea, [data-highlight-bar]')) return;
              handleDoubleTapSurface();
            }}
            onTouchStart={(e) => {
              touchXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (settings.scrollMode !== 'paginated') return;
              const start = touchXRef.current;
              const end = e.changedTouches[0]?.clientX;
              if (start === null || end === undefined) return;
              const dx = end - start;
              if (Math.abs(dx) > 55) {
                cancelLongPress();
                if (dx < 0) goToPage(safePageIdx + 1, 'next');
                else goToPage(safePageIdx - 1, 'prev');
              }
            }}
            onScroll={(e) => {
              cancelLongPress();
              if (settings.scrollMode !== 'vertical') return;
              const el = e.currentTarget;
              const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
              const ratio = Math.min(1, Math.max(0, el.scrollTop / maxScroll));
              const pNum = Math.max(1, Math.min(totalPages, Math.round(ratio * (totalPages - 1)) + 1));
              if (pNum !== currentPageNum) {
                setPageIdx(pNum - 1);
                onUpdateProgress(doc.id, pNum, totalPages, pages[pNum - 1]?.chapterIndex ?? 0, Math.round(ratio * 100));
              }
            }}
            className="h-full overflow-y-auto px-6 py-5"
            style={{
              fontFamily: fontCss,
              fontSize: `${settings.fontSize}px`,
            }}
          >
            <div
              key={settings.scrollMode === 'paginated' ? `${doc.id}-p${currentPageNum}-${pageAnimSeq}` : `${doc.id}-scroll`}
              className={`min-h-full ${
                settings.scrollMode === 'paginated' && pageAnimSeq > 0
                  ? pageDir === 'prev'
                    ? 'rr-page-prev'
                    : 'rr-page-next'
                  : ''
              }`}
            >
              {visibleBlocks.map((b, idx) => renderBlock(b, idx))}
            </div>
          </div>
        )}

        {/* Exact-coordinate tap ripple ring */}
        {tapRipple && !showScribdEmbed && (
          <span
            key={`ripple-${tapRipple.seq}`}
            aria-hidden="true"
            className="rr-ripple-ring pointer-events-none absolute z-30 h-14 w-14 rounded-full"
            style={{
              left: `${tapRipple.x}px`,
              top: `${tapRipple.y}px`,
              backgroundColor:
                tapRipple.color === 'green' ? 'rgba(22, 163, 74, 0.24)' : 'rgba(120, 116, 110, 0.14)',
              border:
                tapRipple.color === 'green' ? '1.5px solid rgba(22, 163, 74, 0.5)' : '1px solid rgba(120, 116, 110, 0.24)',
            }}
          />
        )}

        {/* Long-press circular green hold progress ring */}
        {holdIndicator && !showScribdEmbed && (
          <span
            key={`hold-${holdIndicator.seq}`}
            aria-hidden="true"
            className="rr-hold-wrap pointer-events-none absolute z-30 flex h-12 w-12 items-center justify-center"
            style={{ left: `${holdIndicator.x}px`, top: `${holdIndicator.y}px` }}
          >
            <svg viewBox="0 0 40 40" className="h-12 w-12 -rotate-90">
              <circle cx="20" cy="20" r="16" fill="rgba(22,163,74,0.10)" stroke="rgba(22,163,74,0.22)" strokeWidth="2.5" />
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="#16A34A"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="rr-hold-arc"
              />
            </svg>
          </span>
        )}

        {/* Subtle animated pill when Read aloud or Auto-scroll is active */}
        {(isSpeaking || autoScrollOn) && !showScribdEmbed && (
          <div
            aria-live="polite"
            className="rr-pop-in pointer-events-none absolute right-3 top-2.5 z-30 flex items-center gap-1.5 rounded-full border border-[#16A34A]/40 bg-[#16A34A]/10 px-2.5 py-1 text-[10px] font-semibold text-[#15803D] backdrop-blur-sm"
          >
            {isSpeaking ? (
              <>
                <span className="flex h-2.5 items-end gap-[2px]" aria-hidden="true">
                  <span className="rr-wave-bar h-2.5 w-[2px] rounded-full bg-[#16A34A]" />
                  <span className="rr-wave-bar h-2.5 w-[2px] rounded-full bg-[#16A34A]" style={{ animationDelay: '180ms' }} />
                  <span className="rr-wave-bar h-2.5 w-[2px] rounded-full bg-[#16A34A]" style={{ animationDelay: '340ms' }} />
                </span>
                <span>Reading</span>
              </>
            ) : (
              <>
                <span className="rr-timer-dot h-1.5 w-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
                <span>Scrolling</span>
              </>
            )}
          </div>
        )}

        {/* Green prev/next tap feedback glow & small sliding chevron */}
        {tapPulse && !showScribdEmbed && (
          <div
            key={`pulse-${tapPulse.seq}`}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 z-30 w-24 ${
              tapPulse.side === 'prev' ? 'rr-tap-glow-left left-0' : 'rr-tap-glow-right right-0'
            }`}
          >
            <span
              className={`absolute top-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-md ${
                tapPulse.side === 'prev' ? 'rr-tap-chevron-left left-3' : 'rr-tap-chevron-right right-3'
              }`}
            >
              {tapPulse.side === 'prev' ? (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </div>
        )}

        {/* Small floating green word-highlight popup (shown ONLY on long press) */}
        {activeBlock && !showScribdEmbed && renderFloatingHighlightPopup(activeBlock)}
      </div>

      {/* Locked: Bottom progress bar ONLY — no page numbers, no percentage */}
      {isLocked && !showScribdEmbed && (
        <div
          className="rr-bar-in z-30 shrink-0 px-5 py-3"
          style={{ backgroundColor: theme.bg }}
        >
          <button
            type="button"
            aria-label="Reading progress bar"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
              goToPage(Math.round(ratio * (totalPages - 1)));
            }}
            className="relative flex h-4 w-full items-center"
          >
            <span
              className="box-content block h-[3px] w-full overflow-hidden rounded-full border"
              style={{
                borderColor: theme.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(28,27,25,0.16)',
                backgroundColor: 'transparent',
              }}
            >
              <span
                className="rr-progress-shimmer relative block h-full overflow-hidden rounded-full transition-[width] duration-300 ease-out"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: '#16A34A',
                }}
              />
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-sm transition-[left,transform] duration-300 ease-out"
              style={{
                left: `${progressPct}%`,
                backgroundColor: '#16A34A',
              }}
            />
          </button>
        </div>
      )}

      {/* Bottom Boxed Action Buttons ONLY: Back | Settings | Lock */}
      {(controlsVisible || showScribdEmbed) && !isLocked && (
        <div
          className="rr-bar-in flex shrink-0 items-center justify-center gap-3 border-t px-4 py-2"
          style={{
            borderColor: theme.border,
            backgroundColor: theme.isDark ? 'rgba(13,13,16,0.96)' : theme.bg,
          }}
        >
          {(() => {
            const boxBase =
              'rr-bar-btn-in flex h-10 w-12 items-center justify-center rounded-xl border transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-current/10 hover:shadow-sm active:scale-90';
            const boxBorder = theme.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(28,27,25,0.15)';
            const boxBg = theme.isDark ? 'rgba(255,255,255,0.04)' : theme.surface;

            return (
              <>
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  aria-label="Open library"
                  title="Back to library"
                  className={boxBase}
                  style={{ borderColor: boxBorder, backgroundColor: boxBg, color: theme.text, animationDelay: '0ms' }}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  aria-label="Reading options"
                  title="Settings & tools"
                  className={boxBase}
                  style={{ borderColor: boxBorder, backgroundColor: boxBg, color: theme.text, animationDelay: '45ms' }}
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleLockControls}
                  aria-label="Lock screen controls"
                  title="Lock controls"
                  className={boxBase}
                  style={{ borderColor: boxBorder, backgroundColor: boxBg, color: theme.text, animationDelay: '90ms' }}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            );
          })()}
        </div>
      )}

      {/* Green rounded 3-second lock popup */}
      {lockBanner && (
        <div
          role="status"
          className="rr-banner-in pointer-events-none absolute bottom-12 left-1/2 z-50 flex w-[88%] max-w-[300px] items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-4 py-2.5 text-center text-xs font-semibold text-white shadow-xl"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{lockBanner}</span>
        </div>
      )}

      {/* Chapters sheet */}
      {showToc && (
        <div
          className="rr-backdrop-in absolute inset-0 z-50 flex flex-col justify-end bg-black/35"
          role="dialog"
          aria-modal="true"
          aria-label="Chapters"
          onClick={() => setShowToc(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: theme.isDark ? '#151518' : theme.bg, color: theme.text, borderColor: theme.border }}
            className="rr-sheet-in max-h-[60%] overflow-y-auto rounded-t-[28px] border-t p-4"
          >
            <div className="flex items-center justify-between pb-2">
              <h2 className="font-display text-sm font-semibold">Chapters</h2>
              <button type="button" onClick={() => setShowToc(false)} aria-label="Close chapters" className="flex h-8 w-8 items-center justify-center rounded-full">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              {doc.chapters.map((ch, idx) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    const hit = pages.findIndex((p) => p.chapterIndex === idx);
                    if (hit >= 0) goToPage(hit);
                    setShowToc(false);
                  }}
                  className="rr-list-item-in block w-full border-t py-3 text-left text-sm transition-colors first:border-t-0 hover:bg-current/5 active:scale-[0.99]"
                  style={{
                    animationDelay: `${Math.min(idx, 10) * 28}ms`,
                    borderColor: theme.border,
                    color: currentSlice?.chapterIndex === idx ? theme.accent : theme.text,
                    fontWeight: currentSlice?.chapterIndex === idx ? 600 : 400,
                  }}
                >
                  {cleanGlyphs(ch.title)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* In-book Search sheet */}
      {showSearch && (
        <div
          className="rr-backdrop-in absolute inset-0 z-50 flex flex-col justify-end bg-black/35"
          role="dialog"
          aria-modal="true"
          aria-label="Search in book"
          onClick={() => setShowSearch(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: theme.isDark ? '#151518' : theme.bg, color: theme.text, borderColor: theme.border }}
            className="rr-sheet-in flex max-h-[68%] flex-col rounded-t-[28px] border-t p-4"
          >
            <div className="flex items-center justify-between pb-2.5">
              <h2 className="font-display text-sm font-semibold">Search in book</h2>
              <button type="button" onClick={() => setShowSearch(false)} aria-label="Close search" className="flex h-8 w-8 items-center justify-center rounded-full">
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find word or phrase…"
              autoFocus
              aria-label="Search query"
              className="h-10 w-full rounded-xl border bg-transparent px-3 text-xs focus:outline-none"
              style={{ borderColor: theme.border }}
            />
            <div className="mt-3 flex-1 overflow-y-auto">
              {searchQuery.trim().length < 2 ? (
                <p className="py-4 text-center text-xs opacity-60">Type at least 2 characters to search.</p>
              ) : searchHits.length === 0 ? (
                <p className="py-4 text-center text-xs opacity-60">No matches found.</p>
              ) : (
                searchHits.map((hit, idx) => (
                  <button
                    key={`${hit.pageIdx}-${idx}`}
                    type="button"
                    onClick={() => {
                      goToPage(hit.pageIdx);
                      setShowSearch(false);
                    }}
                    className="rr-list-item-in block w-full border-t py-2.5 text-left transition-colors first:border-t-0 hover:bg-current/5"
                    style={{ borderColor: theme.border, animationDelay: `${Math.min(idx, 8) * 28}ms` }}
                  >
                    <p className="text-[10px] font-semibold" style={{ color: theme.accent }}>
                      Page {hit.pageNum}
                    </p>
                    <p className="mt-0.5 text-xs opacity-85">{hit.snippet}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Current Page Text sheet */}
      {showEdit && (
        <div
          className="rr-backdrop-in absolute inset-0 z-50 flex flex-col justify-end bg-black/40"
          role="dialog"
          aria-modal="true"
          aria-label="Edit page text"
          onClick={() => setShowEdit(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveEditedText}
            style={{ backgroundColor: theme.isDark ? '#151518' : theme.bg, color: theme.text, borderColor: theme.border }}
            className="rr-sheet-in flex max-h-[78%] flex-col rounded-t-[28px] border-t p-4"
          >
            <div className="flex items-center justify-between pb-2">
              <h2 className="font-display text-sm font-semibold">Edit page {currentPageNum} text</h2>
              <button type="button" onClick={() => setShowEdit(false)} aria-label="Close editor" className="flex h-8 w-8 items-center justify-center rounded-full">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-2 text-[10px]" style={{ color: theme.muted }}>
              Separate paragraphs with a blank line. Changes save offline to this book.
            </p>
            <textarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              rows={10}
              aria-label="Editable page text"
              className="w-full flex-1 rounded-xl border bg-transparent p-3 text-xs leading-relaxed focus:outline-none"
              style={{ borderColor: theme.border, color: theme.text }}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setShowEdit(false)} className="rounded-xl px-3.5 py-2 text-xs opacity-70">
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: theme.accent, color: theme.isDark ? '#141416' : '#FFFFFF' }}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save changes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Jump to page dialog */}
      {showJump && (
        <div
          className="rr-backdrop-in absolute inset-0 z-50 flex items-center justify-center bg-black/40 p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Jump to page"
          onClick={() => setShowJump(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const target = Math.max(1, Math.min(totalPages, Number(jumpInput) || 1));
              goToPage(target - 1);
              setShowJump(false);
            }}
            style={{ backgroundColor: theme.isDark ? '#151518' : theme.bg, color: theme.text, borderColor: theme.border }}
            className="rr-pop-in w-full max-w-[260px] rounded-2xl border p-4 shadow-xl"
          >
            <p className="font-display text-sm font-semibold">Go to page</p>
            <input
              type="number"
              min={1}
              max={totalPages}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              autoFocus
              aria-label="Page number"
              className="mt-2.5 h-10 w-full rounded-xl border bg-transparent px-3 text-sm tabular-nums focus:outline-none"
              style={{ borderColor: theme.border }}
            />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setShowJump(false)} className="px-3 py-1.5 text-xs opacity-70">
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl px-4 py-1.5 text-xs font-medium"
                style={{ backgroundColor: theme.accent, color: theme.isDark ? '#141416' : '#FFFFFF' }}
              >
                Go
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reader Customization Sheet */}
      {showSettings && (
        <ReaderSettingsSheet
          settings={settings}
          theme={theme}
          customFonts={customFonts}
          actions={{
            isBookmarked,
            isSpeaking,
            autoScrollOn,
            hasScribdEmbed: Boolean(scribdEmbedUrl),
            showScribdEmbed,
            onOpenChapters: () => setShowToc(true),
            onToggleBookmark: () =>
              onToggleBookmark(
                doc,
                currentSlice?.chapterIndex ?? 0,
                currentPageNum,
                currentSlice?.blocks.find((b) => b.type === 'paragraph')?.text.slice(0, 80)
              ),
            onOpenEdit: openEditor,
            onOpenSearch: () => setShowSearch(true),
            onToggleReadAloud: toggleReadAloud,
            onToggleAutoScroll: () => setAutoScrollOn((v) => !v),
            onToggleScribdEmbed: () => setShowScribdEmbed((v) => !v),
          }}
          onChange={onUpdateSettings}
          onUploadFont={onUploadFont}
          onClose={() => setShowSettings(false)}
        />
      )}

      {toast && !showSettings && (
        <div
          role="status"
          className="rr-banner-in pointer-events-none absolute bottom-20 left-1/2 z-40 rounded-full bg-[#1C1B19] px-3.5 py-1.5 text-[11px] font-medium text-white shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
