import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectFormat,
  getViewModeForFormat,
  parseMarkdownToChapters,
  parsePlainTextToChapters,
  parseCsvToTable,
  extractTextFromRtf,
  stripHtmlToText,
  splitBionicWord,
  findDuplicateDocuments,
  exportAnnotationsToMarkdown,
  exportAnnotationsToTxt,
  validateDocumentUrl,
  searchAcrossDocuments,
  replaceTextInChapters,
  formatFileSize,
  paginateChapters,
  splitTextWithHighlights,
} from './formatLogic';
import type { Annotation, DocumentRecord } from '../types';

test('detectFormat and view mode distinguish reflowable vs fixed-layout formats', () => {
  assert.equal(detectFormat('novel.epub'), 'EPUB');
  assert.equal(detectFormat('paper.pdf?download=1'), 'PDF');
  assert.equal(detectFormat('notes.markdown'), 'MD');
  assert.equal(detectFormat('comic.cbz'), 'CBZ');
  assert.equal(detectFormat('archive.azw3'), 'AZW3');
  assert.equal(detectFormat('unknown', 'application/json'), 'JSON');

  assert.equal(getViewModeForFormat('EPUB'), 'reflowable');
  assert.equal(getViewModeForFormat('TXT'), 'reflowable');
  assert.equal(getViewModeForFormat('HTML'), 'reflowable');
  assert.equal(getViewModeForFormat('PDF'), 'reflowable');
  assert.equal(getViewModeForFormat('MOBI'), 'reflowable');
  assert.equal(getViewModeForFormat('CSV'), 'reflowable');
  assert.equal(getViewModeForFormat('CBZ'), 'comic');
  assert.equal(getViewModeForFormat('JSON'), 'reflowable');
});

test('parseMarkdownToChapters splits chapters and preserves block types', () => {
  const md = `# One\n\nFirst paragraph.\n\n> A quote\n\n- Bullet\n\n## Two\n\n\`\`\`\nfn main() {}\n\`\`\`\n`;
  const chapters = parseMarkdownToChapters(md);
  assert.equal(chapters.length, 2);
  assert.equal(chapters[0].title, 'One');
  assert.equal(chapters[0].blocks[2].type, 'blockquote');
  assert.equal(chapters[0].blocks[3].type, 'list_item');
  assert.equal(chapters[1].title, 'Two');
  assert.equal(chapters[1].blocks[1].type, 'code');
});

test('parsePlainTextToChapters detects chapter headings automatically', () => {
  const txt = `Chapter 1: Dawn\n\nThe sun rose over stone walls.\n\nChapter 2: Noon\n\nShadows shortened in the court.`;
  const chapters = parsePlainTextToChapters(txt, 'Fallback');
  assert.equal(chapters.length, 2);
  assert.equal(chapters[0].title, 'Chapter 1: Dawn');
  assert.equal(chapters[1].title, 'Chapter 2: Noon');
});

test('parseCsvToTable handles quoted cells with commas and escaped quotes', () => {
  const table = parseCsvToTable('Title,Author,Note\n"Meditations","Aurelius","Stoic, ""classic"""\n');
  assert.equal(table.length, 2);
  assert.equal(table[1][2], 'Stoic, "classic"');
});

test('extractTextFromRtf and stripHtmlToText clean markup safely', () => {
  assert.equal(extractTextFromRtf('{\\rtf1\\ansi Hello \\b world\\b0\\par Second line}'), 'Hello world\n\nSecond line');
  assert.equal(stripHtmlToText('<script>alert(1)</script><p>Safe &amp; <b>clean</b></p>'), 'Safe & clean');
});

test('splitBionicWord emphasizes leading letters accurately', () => {
  assert.deepEqual(splitBionicWord('a'), { prefix: 'a', rest: '' });
  assert.deepEqual(splitBionicWord('the'), { prefix: 't', rest: 'he' });
  assert.deepEqual(splitBionicWord('reading'), { prefix: 'rea', rest: 'ding' });
  assert.deepEqual(splitBionicWord('"focus"'), { prefix: '"fo', rest: 'cus"' });
});

test('validateDocumentUrl rejects non-http and private network links', () => {
  assert.equal(validateDocumentUrl('javascript:alert(1)').valid, false);
  assert.equal(validateDocumentUrl('http://localhost:3000/secret').valid, false);
  assert.equal(validateDocumentUrl('http://192.168.1.5/doc.txt').valid, false);
  assert.equal(validateDocumentUrl('https://169.254.169.254/latest').valid, false);
  const ok = validateDocumentUrl('https://example.org/book.epub');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'https://example.org/book.epub');
});

test('findDuplicateDocuments, searchAcrossDocuments, and replaceTextInChapters work accurately', () => {
  const baseDoc = (id: string, hash: string, text: string): DocumentRecord => ({
    id,
    title: `Book ${id}`,
    author: 'Author',
    format: 'TXT',
    viewMode: 'reflowable',
    sizeBytes: 1024,
    pageCount: 2,
    currentPage: 1,
    currentChapterIndex: 0,
    progress: 50,
    addedAt: 1,
    lastOpenedAt: 1,
    favorite: false,
    collectionIds: [],
    fileName: `${id}.txt`,
    contentHash: hash,
    chapters: [{ id: 'ch-0', title: 'Opening', blocks: [{ id: 'ch0-b0', type: 'paragraph', text }] }],
  });

  const d1 = baseDoc('1', 'abc12345', 'Memory safety in Rust eliminates data races.');
  const d2 = baseDoc('2', 'abc12345', 'Memory safety in Rust eliminates data races.');
  const dupes = findDuplicateDocuments([d1, d2]);
  assert.equal(dupes.length, 1);
  assert.equal(dupes[0].length, 2);

  const hits = searchAcrossDocuments([d1], 'data races');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].documentId, '1');

  const replaced = replaceTextInChapters(d1.chapters, 'Rust', 'Rust 2024');
  assert.equal(replaced.replacements, 1);
  assert.match(replaced.chapters[0].blocks[0].text, /Rust 2024/);
});

test('annotation exporters format TXT and Markdown cleanly', () => {
  const anns: Annotation[] = [
    {
      id: 'a1',
      documentId: 'd1',
      documentTitle: 'Meditations',
      chapterIndex: 0,
      chapterTitle: 'Book II',
      blockId: 'ch0-b0',
      page: 4,
      selectedText: 'Waste no more time arguing.',
      note: 'Key reminder',
      color: 'yellow',
      style: 'highlight',
      createdAt: 1,
      updatedAt: 1,
    },
  ];
  assert.match(exportAnnotationsToTxt(anns, 'Meditations'), /Key reminder/);
  assert.match(exportAnnotationsToMarkdown(anns, 'Meditations'), /> Waste no more time arguing\./);
  assert.equal(formatFileSize(2048), '2.0 KB');
});

test('paginateChapters reflows content into more pages as fontSize increases', () => {
  const shortPara = 'Typography makes reading calm, balanced, and effortless across every screen size. ';
  const chapters = [
    {
      id: 'ch-0',
      title: 'Reflow',
      blocks: Array.from({ length: 6 }, (_, i) => ({
        id: `b${i}`,
        type: 'paragraph' as const,
        text: shortPara.repeat(2),
      })),
    },
  ];
  const smallPages = paginateChapters(chapters, 14, 1.4);
  const largePages = paginateChapters(chapters, 24, 1.9);
  assert.ok(smallPages.length >= 1);
  assert.ok(largePages.length > smallPages.length);
  assert.equal(paginateChapters([], 18, 1.6).length, 1);
});

test('splitTextWithHighlights marks only matching words and ignores full-paragraph matches', () => {
  const text = 'Discipline and empathy shape quiet strength every day.';
  const segs = splitTextWithHighlights(text, ['empathy', 'quiet strength']);
  assert.deepEqual(segs, [
    { text: 'Discipline and ', highlighted: false },
    { text: 'empathy', highlighted: true },
    { text: ' shape ', highlighted: false },
    { text: 'quiet strength', highlighted: true },
    { text: ' every day.', highlighted: false },
  ]);

  const fullOnly = splitTextWithHighlights(text, [text]);
  assert.deepEqual(fullOnly, [{ text, highlighted: false }]);
});
