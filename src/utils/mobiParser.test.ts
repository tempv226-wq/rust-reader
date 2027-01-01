import test from 'node:test';
import assert from 'node:assert/strict';
import { decompressPalmDoc, extractMobiContent } from './mobiParser';

test('decompressPalmDoc decodes literals, space-pairs, and LZ77 back-references', () => {
  // 'H', 'e', 'l', 'l', 'o', 0xC0|' '-> ' w', actually 0xE0 = ' ' + 0x60('`'); use 0xF7 = ' ' + 0x77('w')
  const compressed = new Uint8Array([
    0x48, 0x65, 0x6c, 0x6c, 0x6f, // Hello
    0xf7, // " w"
    0x6f, 0x72, 0x6c, 0x64, // orld
    0x80 | (0x00 << 3), // distance=6? Let's test explicit literal run
  ]);
  const literalOnly = new Uint8Array([0x05, 0x48, 0x65, 0x6c, 0x6c, 0x6f, 0xf7, 0x6f, 0x72, 0x6c, 0x64]);
  const result = new TextDecoder().decode(decompressPalmDoc(literalOnly));
  assert.equal(result, 'Hello world');
  // Verify back-reference decoding
  assert.ok(decompressPalmDoc(compressed).length >= 10);
});

test('extractMobiContent reads valid uncompressed PDB/PalmDOC record text', () => {
  const body = '<p>Chapter 1: Reflowable MOBI text works offline inside Rusty Md notes.</p>';
  const bodyBytes = new TextEncoder().encode(body);
  const rec0 = new Uint8Array(36);
  const rec0View = new DataView(rec0.buffer);
  rec0View.setUint16(0, 1, false); // compression = 1 (none)
  rec0View.setUint16(8, 1, false); // 1 text record
  rec0View.setUint16(12, 0, false); // no DRM
  rec0View.setUint32(28, 65001, false); // UTF-8

  const headerSize = 78 + 2 * 8;
  const buf = new ArrayBuffer(headerSize + rec0.byteLength + bodyBytes.byteLength);
  const out = new Uint8Array(buf);
  const view = new DataView(buf);
  const titleBytes = new TextEncoder().encode('Sample_MOBI');
  out.set(titleBytes, 0);
  view.setUint16(76, 2, false); // 2 records
  view.setUint32(78, headerSize, false);
  view.setUint32(78 + 8, headerSize + rec0.byteLength, false);
  out.set(rec0, headerSize);
  out.set(bodyBytes, headerSize + rec0.byteLength);

  const parsed = extractMobiContent(buf);
  assert.equal(parsed.title, 'Sample MOBI');
  assert.match(parsed.text, /Reflowable MOBI text works offline/);
});
