import type { Annotation, AppSettings, Bookmark, Collection, DocumentRecord, ReadingStats } from '../types';
import { computeContentHash, estimatePageCount, makeBlockId } from '../utils/formatLogic';

const now = Date.now();
const dayMs = 24 * 60 * 60 * 1000;

function mkChapters(
  raw: { title: string; blocks: { type: 'heading' | 'paragraph' | 'blockquote'; level?: number; text: string }[] }[]
) {
  return raw.map((ch, ci) => ({
    id: `ch-${ci}`,
    title: ch.title,
    blocks: ch.blocks.map((b, bi) => ({
      ...b,
      id: makeBlockId(ci, bi),
    })),
  }));
}

const meditationsChapters = mkChapters([
  {
    title: 'Book II: On the River Gran',
    blocks: [
      { type: 'heading', level: 1, text: 'Book II: On the River Gran' },
      {
        type: 'paragraph',
        text: 'Begin the morning by saying to thyself: I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.',
      },
      {
        type: 'paragraph',
        text: 'But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him.',
      },
      {
        type: 'blockquote',
        text: 'You have power over your mind—not outside events. Realize this, and you will find strength and quiet equanimity.',
      },
      {
        type: 'paragraph',
        text: 'Every moment think steadily to do what you have in hand with perfect and simple dignity, affection, freedom, and justice. Give yourself relief from all other thoughts by performing every act as calmly as if it were your last.',
      },
      {
        type: 'paragraph',
        text: 'Do not wander any more, for neither are you likely to read your own memoirs, nor the acts of the ancient Romans, nor the selections from books which you were reserving for old age. Hasten then to the end before you, and come to your own aid.',
      },
      {
        type: 'paragraph',
        text: 'Let it be enough to attend to what is present right now. Remember how swiftly all things pass away and disappear, both the things themselves and the memory of them.',
      },
      {
        type: 'paragraph',
        text: 'Nowhere either with more quiet or more freedom from trouble does a person retire than into their own soul, particularly when they keep within themselves clear thoughts that bring immediate tranquility.',
      },
    ],
  },
  {
    title: 'Book IV: The Inner Citadel',
    blocks: [
      { type: 'heading', level: 1, text: 'Book IV: The Inner Citadel' },
      {
        type: 'paragraph',
        text: 'People seek retreats for themselves—houses in the country, seashores, and mountains. Yet it is in your power whenever you choose to retire into yourself and find stillness.',
      },
      {
        type: 'paragraph',
        text: 'Constantly renew yourself with brief, clear principles. The universe is transformation: life is opinion. Remove the judgment, and the sense of being harmed disappears.',
      },
      {
        type: 'blockquote',
        text: 'Waste no more time arguing about what a good person should be. Be one.',
      },
      {
        type: 'paragraph',
        text: 'Look within. Within is the fountain of good, and it will ever bubble up if you keep digging patiently with calm attention and humble effort.',
      },
    ],
  },
]);

const pdfReflowChapters = mkChapters([
  {
    title: 'Free-Flow PDF Reading',
    blocks: [
      { type: 'heading', level: 1, text: 'Free-Flow PDF Reading' },
      {
        type: 'paragraph',
        text: 'This sample PDF document demonstrates Rusty Md notes converting multi-column PDF pages directly into comfortable EPUB-style free-flow text tailored for Android 9×20 screens.',
      },
      {
        type: 'paragraph',
        text: 'Instead of pinching and zooming tiny fixed margins, paragraphs automatically re-wrap to match your exact font family, font size, alignment, and line spacing.',
      },
      {
        type: 'paragraph',
        text: 'Tap the right side of the screen to advance to the next page, tap the left side to go back, or tap the center to reveal the quiet Material 3 reading controls.',
      },
      {
        type: 'paragraph',
        text: 'Switch seamlessly between Horizontal paginated reading and Vertical continuous scroll. Enable the reading ruler whenever you want a gentle guide band across the current line.',
      },
    ],
  },
]);

const mobiSampleChapters = mkChapters([
  {
    title: 'Chapter 1: Reflowable MOBI & DOC',
    blocks: [
      { type: 'heading', level: 1, text: 'Chapter 1: Reflowable MOBI & DOC' },
      {
        type: 'paragraph',
        text: 'Rusty Md notes opens EPUB, PDF, MOBI, AZW, AZW3, DOC, DOCX, TXT, RTF, ODT, MD, and HTML files directly into clean free-flow text with zero clutter.',
      },
      {
        type: 'paragraph',
        text: 'Select or tap any word or paragraph to highlight it in Red, Green, Blue, Yellow, or Violet. All highlights save offline so you can revisit them anytime from the Highlights tab.',
      },
      {
        type: 'paragraph',
        text: 'Choose AMOLED pure black for effortless night reading, Warm paper for long afternoons, Grey for soft contrast, or crisp Light mode in daylight.',
      },
    ],
  },
]);

export const SEED_COLLECTIONS: Collection[] = [];

export const SEED_DOCUMENTS: DocumentRecord[] = [
  {
    id: 'doc-meditations',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    format: 'EPUB',
    viewMode: 'reflowable',
    sizeBytes: 342_800,
    pageCount: estimatePageCount(meditationsChapters, 140),
    currentPage: 1,
    currentChapterIndex: 0,
    progress: 12,
    addedAt: now - 3 * dayMs,
    lastOpenedAt: now - 60_000,
    favorite: true,
    collectionIds: [],
    fileName: 'meditations.epub',
    contentHash: computeContentHash('meditations-clean-v2'),
    deletedAt: null,
    chapters: meditationsChapters,
    estimatedMinutes: 4,
    isEditable: false,
  },
  {
    id: 'doc-pdf-guide',
    title: 'Typography & Reflow Guide',
    author: 'PDF Free-Flow Sample',
    format: 'PDF',
    viewMode: 'reflowable',
    sizeBytes: 184_200,
    pageCount: estimatePageCount(pdfReflowChapters, 140),
    currentPage: 1,
    currentChapterIndex: 0,
    progress: 0,
    addedAt: now - 2 * dayMs,
    lastOpenedAt: now - dayMs,
    favorite: false,
    collectionIds: [],
    fileName: 'typography-reflow-guide.pdf',
    contentHash: computeContentHash('pdf-reflow-clean-v2'),
    deletedAt: null,
    chapters: pdfReflowChapters,
    estimatedMinutes: 2,
    isEditable: false,
  },
  {
    id: 'doc-mobi-sample',
    title: 'Reader Quickstart',
    author: 'MOBI Free-Flow Sample',
    format: 'MOBI',
    viewMode: 'reflowable',
    sizeBytes: 96_400,
    pageCount: estimatePageCount(mobiSampleChapters, 140),
    currentPage: 1,
    currentChapterIndex: 0,
    progress: 0,
    addedAt: now - dayMs,
    lastOpenedAt: now - 2 * dayMs,
    favorite: false,
    collectionIds: [],
    fileName: 'reader-quickstart.mobi',
    contentHash: computeContentHash('mobi-clean-v2'),
    deletedAt: null,
    chapters: mobiSampleChapters,
    estimatedMinutes: 2,
    isEditable: false,
  },
];

export const SEED_ANNOTATIONS: Annotation[] = [
  {
    id: 'ann-1',
    documentId: 'doc-meditations',
    documentTitle: 'Meditations',
    chapterIndex: 0,
    chapterTitle: 'Book II: On the River Gran',
    blockId: 'ch0-b3',
    page: 1,
    selectedText: 'You have power over your mind—not outside events. Realize this, and you will find strength and quiet equanimity.',
    note: '',
    color: 'yellow',
    style: 'highlight',
    createdAt: now - dayMs,
    updatedAt: now - dayMs,
  },
];

export const SEED_BOOKMARKS: Bookmark[] = [];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  uiMode: 'light',
  accentPalette: 'rust',
  autoNightSchedule: false,
  nightStartHour: 20,
  nightEndHour: 7,
  dailyGoalMinutes: 30,
  dailyGoalPages: 25,
  smartResume: true,
  rememberPerBook: false,
  defaultFormatAssociation: ['EPUB', 'PDF', 'MOBI', 'AZW', 'AZW3', 'TXT', 'DOC', 'DOCX', 'RTF', 'ODT', 'MD', 'HTML'],
  customPresets: [],
};

export const SEED_READING_STATS: ReadingStats = {
  streakDays: 0,
  totalMinutes: 0,
  totalPages: 0,
  todayMinutes: 0,
  todayPages: 0,
  history: [],
};
