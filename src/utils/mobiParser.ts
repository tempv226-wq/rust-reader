/**
 * Pure TypeScript PalmDOC / MOBI / AZW text extractor (no external deps).
 * Parses PDB record offsets, checks compression (1 = none, 2 = PalmDOC LZ77),
 * strips HTML/XML markup, and returns clean reflowable prose.
 */

export function decompressPalmDoc(data: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;

  while (i < data.length) {
    const c = data[i++];
    if (c === 0x00) {
      out.push(0x00);
    } else if (c >= 0x01 && c <= 0x08) {
      // Literal copy of next c bytes
      for (let j = 0; j < c && i < data.length; j++) {
        out.push(data[i++]);
      }
    } else if (c <= 0x7f) {
      // Single literal ASCII byte
      out.push(c);
    } else if (c >= 0xc0) {
      // Space + XOR'd character
      out.push(0x20, c ^ 0x80);
    } else if (i < data.length) {
      // 0x80..0xbf: LZ77 distance/length pair
      const next = data[i++];
      const combined = (c << 8) | next;
      const dist = (combined >> 3) & 0x07ff;
      const len = (combined & 0x07) + 3;
      if (dist === 0 || dist > out.length) continue;
      for (let j = 0; j < len; j++) {
        out.push(out[out.length - dist]);
      }
    }
  }

  return new Uint8Array(out);
}

function readU16BE(view: DataView, offset: number): number {
  return offset + 2 <= view.byteLength ? view.getUint16(offset, false) : 0;
}

function readU32BE(view: DataView, offset: number): number {
  return offset + 4 <= view.byteLength ? view.getUint32(offset, false) : 0;
}

export function extractReadableStringsFallback(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const raw = decoder.decode(bytes);
  // Extract contiguous printable text segments typical in legacy binary docs
  const matches = raw.match(/[A-Za-z0-9][A-Za-z0-9 ,.;:'"()?!\-—–\n\r]{28,}/g);
  if (!matches || matches.length === 0) return '';
  return matches
    .map((m) => m.replace(/[\r]+/g, '\n').replace(/[ \t]+/g, ' ').trim())
    .filter((m) => {
      const alpha = (m.match(/[A-Za-z]/g) ?? []).length;
      return alpha / Math.max(1, m.length) > 0.58;
    })
    .join('\n\n')
    .trim();
}

export function extractMobiContent(buffer: ArrayBuffer): { title?: string; text: string } {
  if (buffer.byteLength < 86) {
    return { text: extractReadableStringsFallback(buffer) };
  }

  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const ascii = new TextDecoder('latin1');

  // PDB database name (first 32 bytes, null-terminated)
  const rawName = ascii.decode(bytes.subarray(0, 32)).replace(/\0.*$/, '').replace(/_/g, ' ').trim();
  const numRecords = readU16BE(view, 76);

  if (numRecords < 2 || 78 + numRecords * 8 > buffer.byteLength) {
    return {
      title: rawName || undefined,
      text: extractReadableStringsFallback(buffer),
    };
  }

  const recordOffsets: number[] = [];
  for (let i = 0; i < numRecords; i++) {
    recordOffsets.push(readU32BE(view, 78 + i * 8));
  }

  const rec0Start = recordOffsets[0];
  const rec0End = recordOffsets[1] ?? buffer.byteLength;
  if (rec0Start + 16 > buffer.byteLength || rec0End <= rec0Start) {
    return { title: rawName || undefined, text: extractReadableStringsFallback(buffer) };
  }

  const compression = readU16BE(view, rec0Start);
  const textRecordCount = readU16BE(view, rec0Start + 8);
  const encryption = readU16BE(view, rec0Start + 12);

  if (encryption !== 0) {
    return {
      title: rawName || undefined,
      text: 'This file is DRM-protected and cannot be decrypted locally. Import a DRM-free MOBI, AZW, EPUB, PDF, or TXT file to read in free-flow mode.',
    };
  }

  const maxRecords = Math.min(textRecordCount || numRecords - 1, numRecords - 1, 512);
  const chunks: Uint8Array[] = [];

  for (let i = 1; i <= maxRecords; i++) {
    const start = recordOffsets[i];
    const end = i + 1 < recordOffsets.length ? recordOffsets[i + 1] : buffer.byteLength;
    if (start >= buffer.byteLength || end <= start) continue;
    const slice = bytes.subarray(start, Math.min(end, buffer.byteLength));
    if (compression === 2) {
      chunks.push(decompressPalmDoc(slice));
    } else if (compression === 1) {
      chunks.push(slice);
    }
  }

  if (chunks.length === 0) {
    return { title: rawName || undefined, text: extractReadableStringsFallback(buffer) };
  }

  const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const ch of chunks) {
    merged.set(ch, pos);
    pos += ch.byteLength;
  }

  const textEncoding = readU32BE(view, rec0Start + 28);
  const decoder = new TextDecoder(textEncoding === 65001 ? 'utf-8' : 'windows-1252', {
    fatal: false,
  });
  const decoded = decoder.decode(merged);
  const cleaned = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|blockquote|br|mbp:pagebreak)>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u024F\u2010-\u2027]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    title: rawName || undefined,
    text: cleaned.length > 20 ? cleaned : extractReadableStringsFallback(buffer),
  };
}
