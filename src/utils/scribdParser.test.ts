import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanGlyphs,
  extractScribdReadableDocument,
  formatElapsedTimer,
  formatReadingTimer,
  isLikelyReadableText,
  parseScribdUrl,
} from './scribdParser';
import { paginateChapters } from './formatLogic';

test('parseScribdUrl recognizes 10+ Scribd URL formats accurately', () => {
  const urls = [
    'https://www.scribd.com/document/806052887/classic_literature_document',
    'https://www.scribd.com/document/491117532/Classical-Philosophy-Socrates-Plato-Aristotle',
    'https://www.scribd.com/document/969118465/Philosophy-for-literature-Pride-and-Prejudice',
    'https://www.scribd.com/document/846783250/Indian-Classical-Literature-Critical-Essays',
    'https://www.scribd.com/document/831208893/Classics-in-English-Prose-Asad',
    'https://www.scribd.com/doc/12345678/History-of-Science-Guide',
    'https://www.scribd.com/book/55511122/Meditations',
    'https://www.scribd.com/read/99988877/Stoic-Reflections',
    'https://www.scribd.com/presentation/44433322/Quantum-Basics',
    'https://www.scribd.com/embeds/806052887/content',
    'https://es.scribd.com/document/77766655/Don-Quijote',
  ];

  for (const url of urls) {
    const info = parseScribdUrl(url);
    assert.equal(info.isScribd, true, `Expected Scribd match for ${url}`);
    assert.ok(info.documentId, `Expected documentId for ${url}`);
    assert.ok(info.embedUrl?.includes('/embeds/'), `Expected embedUrl for ${url}`);
  }

  assert.equal(parseScribdUrl('https://example.org/book.epub').isScribd, false);
});

test('extractScribdReadableDocument extracts public content and detects bot checks', () => {
  const sampleHtml = `
    <html>
      <head>
        <title>Classical Philosophy | Scribd</title>
        <meta property="og:description" content="A concise study guide exploring Socrates, Plato, and Aristotle in ancient Greece." />
      </head>
      <body>
        <nav>Sign in Subscribe</nav>
        <p>Virtue ethics asks what kind of person one should cultivate through deliberate daily habit.</p>
        <script>alert('ignore me')</script>
      </body>
    </html>
  `;
  const doc = extractScribdReadableDocument(sampleHtml, 'https://www.scribd.com/document/491117532/Classical-Philosophy');
  assert.equal(doc.title, 'Classical Philosophy');
  assert.equal(doc.paragraphs.length, 2);
  assert.match(doc.paragraphs[1], /Virtue ethics/);

  const challengeHtml = '<html><title>Just a moment...</title><body>captcha verification</body></html>';
  const blocked = extractScribdReadableDocument(challengeHtml, 'https://www.scribd.com/document/1/Test');
  assert.equal(blocked.paragraphs.length, 0);
  assert.ok(blocked.blockedReason);
});

test('cleanGlyphs removes replacement boxes, PUA glyphs, control chars and repairs ligatures', () => {
  const messy = '\uFEFFOf\uFB01ce\uFFFD \uE001ﬂow\x00 test\u200B';
  assert.equal(cleanGlyphs(messy), 'Office flow test');
});

test('formatReadingTimer renders 12h start h:mm and elapsed minutes cleanly', () => {
  const start = new Date(2027, 0, 1, 16, 5, 42).getTime(); // 4:05:42 PM
  assert.equal(formatReadingTimer(start, start + 12 * 60_000, 'start12h'), '4:05');
  assert.equal(formatReadingTimer(start, start + 12 * 60_000, 'elapsed'), '12m');
  const midnight = new Date(2027, 0, 1, 0, 9, 0).getTime();
  assert.equal(formatReadingTimer(midnight, midnight, 'start12h'), '12:09');
});

test('formatElapsedTimer formats stopwatch durations with zero wall clock', () => {
  assert.equal(formatElapsedTimer(-5), '0:00');
  assert.equal(formatElapsedTimer(0), '0:00');
  assert.equal(formatElapsedTimer(9), '0:09');
  assert.equal(formatElapsedTimer(75), '1:15');
  assert.equal(formatElapsedTimer(3661), '1:01:01');
});

test('extractScribdReadableDocument strips Scribd navigation and rating chrome', () => {
  const html = `
    <html>
      <head><title>Ethics Study | PDF | Virtue | Philosophy</title></head>
      <body>
        <p>Open navigation menu Close suggestions Search Upload Projects Sign in Sign in 0 ratings 0% found this document useful (0 votes) 301 views 16 pages Ethics develops habit through deliberate daily choices and civic responsibility.</p>
        <p>Download Ethics Study</p>
        <p>0 ratings 0% found this document useful (0 votes) 301 views 16 pages AI-enhanced title and description</p>
        <p>Outline Page view Download Add to Project You are on page 1 16 No thumbnails available</p>
        <p>Practical wisdom balances reason with empathy across everyday ethical dilemmas.</p>
      </body>
    </html>
  `;
  const doc = extractScribdReadableDocument(html, 'https://www.scribd.com/document/491117532/Ethics-Study');
  assert.equal(doc.title, 'Ethics Study');
  assert.ok(doc.paragraphs.every((p) => !/Outline Page view|Download Ethics Study|AI-enhanced title/i.test(p)));
  assert.ok(doc.paragraphs.some((p) => /Practical wisdom balances reason/.test(p)));
});

test('paginateChapters never leaves a heading orphaned alone on page 1 before a long paragraph', () => {
  const longPara = 'This opening paragraph explains the core thesis in clear detail. '.repeat(12).trim();
  const chapters = [
    {
      id: 'ch-0',
      title: 'Filipino Ideals for Success and Ethics',
      blocks: [
        { id: 'ch0-b0', type: 'heading' as const, level: 1, text: 'Filipino Ideals for Success and Ethics' },
        { id: 'ch0-b1', type: 'paragraph' as const, text: longPara },
        { id: 'ch0-b2', type: 'paragraph' as const, text: 'Second paragraph continues cleanly on page two.' },
      ],
    },
  ];
  const pages = paginateChapters(chapters, 18, 1.72);
  assert.ok(pages[0].blocks.length >= 2, 'Expected heading and opening paragraph together on page 1');
  assert.equal(pages[0].blocks[0].type, 'heading');
  assert.equal(pages[0].blocks[1].type, 'paragraph');
});

test('isLikelyReadableText rejects obfuscated Scribd font spans and accepts real prose', () => {
  assert.equal(
    isLikelyReadableText('Ugf Efvfdopafnt ob Bmdmpmno Mefcds mntf`g.prob.;36.ifnfrcd.cne.probfssmoncd'),
    false
  );
  assert.equal(
    isLikelyReadableText('Our mefcds cs so`mcd kfmnis crf sgcpfe mn tgf `ontfxt ob our fnvmronafnt.'),
    false
  );
  assert.equal(
    isLikelyReadableText('Virtue ethics asks what kind of person one should cultivate through daily habit and reflection.'),
    true
  );
});
