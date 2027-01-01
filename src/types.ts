export type DocumentFormat =
  | 'EPUB'
  | 'PDF'
  | 'TXT'
  | 'MD'
  | 'HTML'
  | 'DOC'
  | 'DOCX'
  | 'RTF'
  | 'ODT'
  | 'PPT'
  | 'PPTX'
  | 'XLS'
  | 'XLSX'
  | 'CSV'
  | 'MOBI'
  | 'AZW'
  | 'AZW3'
  | 'FB2'
  | 'CBZ'
  | 'CBR'
  | 'XML'
  | 'JSON';

export type ViewMode = 'reflowable' | 'fixed' | 'table' | 'comic' | 'code';

export type ReadingThemeId = 'amoled' | 'light' | 'grey' | 'warm' | 'sepia' | 'custom';

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'red' | 'violet';

export type AnnotationStyle = 'highlight' | 'underline' | 'strikethrough' | 'margin_note';

export type AccentPaletteId =
  | 'rust'
  | 'orange'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'violet'
  | 'sage'
  | 'indigo'
  | 'amber'
  | 'plum';

export type FontFamilyId =
  | 'google-sans'
  | 'mi-sans'
  | 'nunito'
  | 'quicksand'
  | 'fredoka'
  | 'comfortaa'
  | 'literata'
  | string;

export type TextAlignment = 'left' | 'right' | 'center' | 'justify';

export type PageAnimation = 'none' | 'slide' | 'fade';

export type AppTab = 'home' | 'library' | 'reader' | 'bookmarks' | 'settings';

export type BlockType =
  | 'heading'
  | 'paragraph'
  | 'blockquote'
  | 'list_item'
  | 'code'
  | 'divider'
  | 'image';

export interface BlockNode {
  id: string;
  type: BlockType;
  level?: number;
  text: string;
  src?: string;
  alt?: string;
}

export interface DocumentChapter {
  id: string;
  title: string;
  blocks: BlockNode[];
}

export interface DocumentRecord {
  id: string;
  title: string;
  author: string;
  format: DocumentFormat;
  viewMode: ViewMode;
  sizeBytes: number;
  pageCount: number;
  currentPage: number;
  currentChapterIndex: number;
  currentBlockId?: string;
  progress: number; // 0..100
  addedAt: number;
  lastOpenedAt: number | null;
  favorite: boolean;
  collectionIds: string[];
  coverUrl?: string;
  coverTone?: string;
  description?: string;
  language?: string;
  publisher?: string;
  sourceUrl?: string;
  fileName: string;
  contentHash: string;
  deletedAt?: number | null;
  chapters: DocumentChapter[];
  rawText?: string;
  tableData?: string[][];
  hasBinaryBlob?: boolean;
  comicPages?: string[];
  isPasswordProtected?: boolean;
  readingTimeSeconds?: number;
  estimatedMinutes?: number;
  isEditable?: boolean;
  sourceKind?: 'scribd';
  embedUrl?: string;
}

export interface Annotation {
  id: string;
  documentId: string;
  documentTitle: string;
  chapterIndex: number;
  chapterTitle: string;
  blockId: string;
  page: number;
  selectedText: string;
  note: string;
  color: HighlightColor;
  style: AnnotationStyle;
  createdAt: number;
  updatedAt: number;
}

export interface Bookmark {
  id: string;
  documentId: string;
  documentTitle: string;
  chapterIndex: number;
  chapterTitle: string;
  blockId?: string;
  page: number;
  excerpt: string;
  createdAt: number;
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
}

export interface ThemePreset {
  id: string;
  name: string;
  backgroundColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
}

export interface ReaderSettings {
  themeId: ReadingThemeId;
  customBg: string;
  customText: string;
  customAccent: string;
  accentColor?: AccentPaletteId;
  fontFamily: FontFamilyId;
  fontSize: number; // 13..32
  fontWeight: 400 | 500 | 600 | 700;
  alignment: TextAlignment;
  lineHeight: number; // 1.2..2.4
  paragraphSpacing: number; // 8..40 px
  letterSpacing: number; // -0.02..0.14 em
  wordSpacing: number; // 0..0.35 em
  pageWidth: number; // 520..1080 px
  marginX: number; // 16..80 px
  firstLineIndent: boolean;
  hyphenation: boolean;
  dropCaps: boolean;
  bionicReading: boolean;
  highContrast: boolean;
  scrollMode: 'vertical' | 'paginated';
  pageAnimation: PageAnimation;
  tapZones: boolean;
  volumeKeysNavigation: boolean;
  oneHandedMode: boolean;
  keepScreenAwake: boolean;
  rulerEnabled: boolean;
  rulerHeight: number; // 28..96 px
  rulerOpacity: number; // 0.08..0.45
  rulerColor: string;
  paragraphFocus: boolean;
  brightness: number; // 0.35..1.0
  blueLightFilter: number; // 0..0.45
  autoScrollSpeed: number; // 0..100 px/sec
  ttsRate: number; // 0.6..2.0
  showElapsedTime: boolean;
  pdfFitMode: 'width' | 'page';
  pdfContinuous: boolean;
  pdfNightMode: boolean;
  pdfRotation: 0 | 90 | 180 | 270;
  orientationLock: 'auto' | 'portrait' | 'landscape';
}

export interface AppSettings {
  uiMode: 'light' | 'dark' | 'amoled' | 'auto';
  accentPalette: AccentPaletteId;
  autoNightSchedule: boolean;
  nightStartHour: number;
  nightEndHour: number;
  dailyGoalMinutes: number;
  dailyGoalPages: number;
  smartResume: boolean;
  rememberPerBook: boolean;
  defaultFormatAssociation: DocumentFormat[];
  customPresets: ThemePreset[];
}

export interface ReadingDayStat {
  date: string; // YYYY-MM-DD
  minutes: number;
  pages: number;
}

export interface ReadingStats {
  streakDays: number;
  totalMinutes: number;
  totalPages: number;
  todayMinutes: number;
  todayPages: number;
  history: ReadingDayStat[];
}

export interface CustomFontRecord {
  id: string;
  name: string;
  familyName: string;
  format: 'ttf' | 'otf';
  sizeBytes: number;
  addedAt: number;
}
