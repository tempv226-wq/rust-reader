import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDriveSearchQuery, isSupportedDriveBook } from './googleDrive';

test('isSupportedDriveBook matches ebook/document formats and skips folders', () => {
  assert.equal(isSupportedDriveBook({ name: 'novel.epub', mimeType: 'application/epub+zip' }), true);
  assert.equal(isSupportedDriveBook({ name: 'paper.pdf', mimeType: 'application/pdf' }), true);
  assert.equal(isSupportedDriveBook({ name: 'classic.mobi', mimeType: 'application/octet-stream' }), true);
  assert.equal(isSupportedDriveBook({ name: 'draft', mimeType: 'application/vnd.google-apps.document' }), true);
  assert.equal(isSupportedDriveBook({ name: 'Books', mimeType: 'application/vnd.google-apps.folder' }), false);
  assert.equal(isSupportedDriveBook({ name: 'photo.png', mimeType: 'image/png' }), false);
});

test('buildDriveSearchQuery safely strips quotes and backslashes', () => {
  const base = buildDriveSearchQuery('');
  assert.match(base, /trashed = false/);
  const filtered = buildDriveSearchQuery("Stoic's \\Notes");
  assert.match(filtered, /name contains 'Stoics Notes'/);
});
