import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStandardEbooksDownloadUrl,
  buildWikisourceEpubHtml,
  decodeHtmlEntities,
  dedupeFreeBookResults,
  estimatePagesFromDuration,
  estimatePagesFromWords,
  filterBaenBooks,
  filterOpenStaxBooks,
  FREE_BOOK_SOURCES,
  gutenbergEpubUrlFromId,
  gutenbergIdFromUrl,
  gutenbergTxtUrlFromId,
  parseBaenCatalog,
  parseGutenbergOpds,
  parseLibrivoxResults,
  parseOpenLibraryResults,
  parseOpenStaxCatalog,
  parseStandardEbooksHtml,
  parseWikisourceResults,
} from './freeBookSearch';

test('FREE_BOOK_SOURCES includes all requested free reading websites with valid URLs', () => {
  const requiredIds = [
    'gutenberg',
    'standard-ebooks',
    'wikisource',
    'openstax',
    'librivox',
    'doab',
    'oapen',
    'ndl',
    'baen',
    'loyalbooks',
  ];
  for (const id of requiredIds) {
    const meta = FREE_BOOK_SOURCES.find((s) => s.id === id);
    assert.ok(meta, `Missing source ${id}`);
    assert.match(meta.homeUrl, /^https:\/\//);
    assert.match(meta.searchUrl('philosophy'), /^https:\/\//);
  }
});

test('decodeHtmlEntities repairs named, numeric, hex, and CDATA strings', () => {
  assert.equal(decodeHtmlEntities('<![CDATA[War &amp; Peace]]>'), 'War & Peace');
  assert.equal(decodeHtmlEntities('Pride&#39;s &quot;Joy&quot; &#x2014; End&nbsp;!'), 'Pride\'s "Joy" — End !');
});

test('Gutenberg & Standard Ebooks URL helpers convert cleanly across 20+ cases', () => {
  for (const id of [11, 84, 98, 1342, 1661, 2680, 2701, 4300, 1952, 345]) {
    assert.equal(gutenbergEpubUrlFromId(id), `https://www.gutenberg.org/ebooks/${id}.epub.noimages`);
    assert.equal(gutenbergTxtUrlFromId(id), `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`);
    assert.equal(gutenbergIdFromUrl(`https://www.gutenberg.org/etext/${id}`), String(id));
    assert.equal(gutenbergIdFromUrl(`https://www.gutenberg.org/ebooks/${id}`), String(id));
    assert.equal(gutenbergIdFromUrl(`https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`), String(id));
  }
  assert.equal(gutenbergIdFromUrl('https://example.org/book.epub'), null);
  assert.equal(
    buildStandardEbooksDownloadUrl('/ebooks/joseph-jacobs/indian-fairy-tales'),
    'https://standardebooks.org/ebooks/joseph-jacobs/indian-fairy-tales/downloads/joseph-jacobs_indian-fairy-tales.epub'
  );
  assert.equal(
    buildStandardEbooksDownloadUrl('https://standardebooks.org/ebooks/jane-austen/pride-and-prejudice/'),
    'https://standardebooks.org/ebooks/jane-austen/pride-and-prejudice/downloads/jane-austen_pride-and-prejudice.epub'
  );
});

test('parseGutenbergOpds extracts real book entries and skips catalog nav entries', () => {
  const xml = `
    <feed>
      <entry><id>https://www.gutenberg.org/ebooks/subjects/search.opds/?query=x</id><title>Subjects</title></entry>
      <entry>
        <id>https://www.gutenberg.org/ebooks/2680.opds</id>
        <title>Meditations</title>
        <content type="text">Emperor of Rome Marcus Aurelius</content>
      </entry>
      <entry>
        <id>https://www.gutenberg.org/ebooks/1342.opds</id>
        <title>Pride and Prejudice</title>
        <content type="text">Jane Austen</content>
      </entry>
    </feed>
  `;
  const results = parseGutenbergOpds(xml);
  assert.equal(results.length, 2);
  assert.equal(results[0].title, 'Meditations');
  assert.equal(results[0].author, 'Emperor of Rome Marcus Aurelius');
  assert.equal(results[0].format, 'EPUB');
  assert.equal(results[0].fetchMode, 'direct-epub');
  assert.ok(results[0].availableFormats.includes('MOBI'));
});

test('parseStandardEbooksHtml parses book title, author, and EPUB download URL', () => {
  const html = `
    <ul>
      <li typeof="schema:Book" about="/ebooks/jane-austen/pride-and-prejudice">
        <p><a href="/ebooks/jane-austen/pride-and-prejudice"><span property="schema:name">Pride and Prejudice</span></a></p>
        <p class="author" typeof="schema:Person" property="schema:author"><a href="/x"><span property="schema:name">Jane Austen</span></a></p>
      </li>
    </ul>
  `;
  const results = parseStandardEbooksHtml(html);
  assert.equal(results.length, 1);
  assert.equal(results[0].title, 'Pride and Prejudice');
  assert.equal(results[0].author, 'Jane Austen');
  assert.equal(results[0].fetchMode, 'standard-ebooks');
  assert.match(results[0].downloadUrl, /jane-austen_pride-and-prejudice\.epub$/);
});

test('parseWikisourceResults skips namespace pages and estimates pages from wordcount', () => {
  const json = {
    query: {
      search: [
        { pageid: 1, title: 'Category:Philosophy', wordcount: 50 },
        { pageid: 42, title: 'The Art of War', wordcount: 12500, snippet: 'Classic <b>strategy</b> treatise.' },
      ],
    },
  };
  const results = parseWikisourceResults(json);
  assert.equal(results.length, 1);
  assert.equal(results[0].title, 'The Art of War');
  assert.equal(results[0].pagesCount, 50);
  assert.equal(results[0].pagesLabel, '~50 pages');
  assert.equal(results[0].summary, 'Classic strategy treatise.');
});

test('parseLibrivoxResults upgrades Gutenberg-backed audiobooks to EPUB reading mode', () => {
  const json = {
    books: [
      {
        id: '253',
        title: 'Pride and Prejudice',
        url_text_source: 'https://www.gutenberg.org/etext/1342',
        url_librivox: 'https://librivox.org/pride-and-prejudice-by-jane-austen/',
        num_sections: '37',
        totaltimesecs: 47204,
        authors: [{ first_name: 'Jane', last_name: 'Austen' }],
        description: '<em>Classic</em> novel.',
      },
      {
        id: '999',
        title: 'Audio Only Tale',
        url_librivox: 'https://librivox.org/audio-only/',
        num_sections: '5',
        totaltimesecs: 6000,
        authors: [{ first_name: 'Anon', last_name: '' }],
      },
    ],
  };
  const results = parseLibrivoxResults(json);
  assert.equal(results.length, 2);
  assert.equal(results[0].format, 'EPUB');
  assert.equal(results[0].downloadUrl, 'https://www.gutenberg.org/ebooks/1342.epub.noimages');
  assert.ok((results[0].pagesCount ?? 0) > 400);
  assert.equal(results[1].format, 'AUDIO');
  assert.equal(results[1].fetchMode, 'portal');
});

test('OpenStax, Baen, and Open Library parsers filter genres and keep public fulltext only', () => {
  const osCat = parseOpenStaxCatalog({
    items: [
      {
        id: 1,
        title: 'University Physics Volume 1',
        meta: { slug: 'university-physics-volume-1', html_url: 'https://openstax.org/details/books/university-physics-volume-1' },
        book_subjects: [{ subject_name: 'Science' }, { subject_name: 'Physics' }],
      },
      {
        id: 2,
        title: 'Introduction to Philosophy',
        meta: { slug: 'introduction-to-philosophy' },
        book_subjects: [{ subject_name: 'Humanities' }],
      },
    ],
  });
  assert.equal(filterOpenStaxBooks(osCat, 'physics').length, 1);
  assert.equal(filterOpenStaxBooks(osCat, 'science').length, 1);
  assert.equal(filterOpenStaxBooks(osCat, 'philosophy').length, 1);
  assert.equal(filterOpenStaxBooks(osCat, 'textbook').length, 2);

  const baenCat = parseBaenCatalog(`
    <a href="https://www.baen.com/free-stories-2023.html">Free Stories 2023</a>
    <a href="https://www.baen.com/on-basilisk-station.html">On Basilisk Station</a>
    <a href="https://www.baen.com/more.html">More...</a>
  `);
  assert.equal(baenCat.length, 2);
  assert.equal(filterBaenBooks(baenCat, 'scifi').length, 2);
  assert.equal(filterBaenBooks(baenCat, 'basilisk').length, 1);

  const ol = parseOpenLibraryResults({
    docs: [
      { key: '/works/OL1W', title: 'Locked Book', ebook_access: 'borrowable', ia: ['locked1'] },
      {
        key: '/works/OL2W',
        title: 'Public Philosophy',
        author_name: ['Plato'],
        ebook_access: 'public',
        ia: ['republic_plato'],
        number_of_pages_median: 320,
        subject: ['Philosophy'],
      },
    ],
  });
  assert.equal(ol.length, 1);
  assert.equal(ol[0].pagesCount, 320);
  assert.equal(ol[0].pagesLabel, '320 pages');
  assert.match(ol[0].downloadUrl, /archive\.org\/download\/republic_plato/);
});

test('estimate helpers, deduplication, and Wikisource HTML wrapper behave reliably', () => {
  assert.equal(estimatePagesFromDuration(0), undefined);
  assert.equal(estimatePagesFromWords(0), undefined);
  assert.equal(estimatePagesFromWords(25000), 100);
  assert.equal(estimatePagesFromDuration(36000), 372);

  const deduped = dedupeFreeBookResults([
    {
      id: '1',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      source: 'gutenberg',
      sourceLabel: 'Project Gutenberg',
      sourceUrl: 'https://www.gutenberg.org/ebooks/2680',
      downloadUrl: 'https://www.gutenberg.org/ebooks/2680.epub.noimages',
      format: 'EPUB',
      availableFormats: ['EPUB'],
      pagesLabel: 'EPUB',
      fetchMode: 'direct-epub',
    },
    {
      id: '2',
      title: 'Meditations!',
      author: 'Marcus Aurelius',
      source: 'gutenberg',
      sourceLabel: 'Project Gutenberg',
      sourceUrl: 'https://www.gutenberg.org/ebooks/2680',
      downloadUrl: 'https://www.gutenberg.org/ebooks/2680.epub.noimages',
      format: 'EPUB',
      availableFormats: ['EPUB', 'MOBI', 'TXT'],
      pagesCount: 180,
      pagesLabel: '180 pages',
      fetchMode: 'direct-epub',
    },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].pagesCount, 180);

  const wrapped = buildWikisourceEpubHtml(
    'Art of War',
    '<script>evil()</script><div class="ws-noexport">Edit</div><p>Know thyself.</p>',
    'https://en.wikisource.org/wiki/The_Art_of_War'
  );
  assert.ok(!wrapped.includes('<script>'));
  assert.ok(!wrapped.includes('ws-noexport'));
  assert.ok(wrapped.includes('Know thyself.'));
});

test('multi-genre stress matrix: 50 synthetic queries filter cleanly without throwing', () => {
  const catalog = parseOpenStaxCatalog({
    items: Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      title: `Book ${i + 1} ${i % 2 === 0 ? 'Science' : 'Philosophy'}`,
      meta: { slug: `book-${i + 1}` },
      book_subjects: [{ subject_name: i % 3 === 0 ? 'Math' : 'Literature' }],
    })),
  });
  const queries = [
    'science', 'philosophy', 'math', 'literature', 'book 1', 'book 10', 'history', 'poetry',
    'fantasy', 'mystery', 'romance', 'drama', 'biology', 'chemistry', 'physics', 'economics',
    'psychology', 'art', 'music', 'astronomy', 'medicine', 'law', 'ethics', 'logic', 'greek',
    'latin', 'india', 'sanskrit', 'urdu', 'tamil', 'hindi', 'english', 'french', 'german',
    'russian', 'japanese', 'novel', 'essay', 'classic', 'adventure', 'horror', 'crime',
    'biography', 'memoir', 'guide', 'textbook', 'python', 'coding', 'travel', 'space',
  ];
  for (const q of queries) {
    const res = filterOpenStaxBooks(catalog, q);
    assert.ok(Array.isArray(res));
    assert.ok(res.every((r) => r.source === 'openstax' && r.title.length > 0));
  }
});
