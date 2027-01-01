import type { DocumentRecord } from '../types';
import { documentToPlainText } from './formatLogic';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  canDelete?: boolean;
  ownedByApp?: boolean;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

const BOOK_EXTENSIONS = new Set([
  'pdf',
  'epub',
  'mobi',
  'azw',
  'azw3',
  'prc',
  'txt',
  'md',
  'markdown',
  'html',
  'htm',
  'doc',
  'docx',
  'rtf',
  'odt',
  'csv',
  'json',
  'xml',
  'fb2',
  'cbz',
]);

const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const APP_FOLDER_NAME = 'Rusty Md notes';

export function isSupportedDriveBook(file: Pick<DriveFileItem, 'name' | 'mimeType'>): boolean {
  if (file.mimeType === GOOGLE_DOC_MIME) return true;
  if (file.mimeType === FOLDER_MIME) return false;
  const lower = file.name.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot >= 0 && BOOK_EXTENSIONS.has(lower.slice(dot + 1))) {
    return true;
  }
  return (
    file.mimeType === 'application/pdf' ||
    file.mimeType === 'application/epub+zip' ||
    file.mimeType === 'text/plain' ||
    file.mimeType === 'text/markdown' ||
    file.mimeType === 'text/html' ||
    file.mimeType === 'text/csv' ||
    file.mimeType === 'application/json' ||
    file.mimeType === 'application/rtf' ||
    file.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.mimeType === 'application/vnd.oasis.opendocument.text'
  );
}

export function buildDriveSearchQuery(searchText = ''): string {
  const safe = searchText.trim().replace(/['\\]/g, '');
  const base = "trashed = false and mimeType != 'application/vnd.google-apps.folder'";
  if (!safe) return base;
  return `${base} and name contains '${safe}'`;
}

function formatDriveApiError(status: number, fallback: string): Error {
  if (status === 401) {
    return new DriveAuthError();
  }
  if (status === 403) {
    return new Error('Permission denied by Google Drive. Please grant Drive access and retry.');
  }
  return new Error(fallback);
}

export async function listDriveBooks(accessToken: string, searchText = ''): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(buildDriveSearchQuery(searchText));
  const fields = encodeURIComponent(
    'files(id,name,mimeType,size,modifiedTime,capabilities(canDelete),appProperties)'
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=60&orderBy=modifiedTime%20desc&fields=${fields}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw formatDriveApiError(res.status, 'Could not load files from Google Drive.');
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      capabilities?: { canDelete?: boolean };
      appProperties?: Record<string, string>;
    }>;
  };

  return (data.files ?? [])
    .filter((f) => isSupportedDriveBook(f))
    .map((f) => ({
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      size: f.size,
      modifiedTime: f.modifiedTime,
      canDelete: Boolean(f.capabilities?.canDelete && f.appProperties?.rustReader === '1'),
      ownedByApp: f.appProperties?.rustReader === '1',
    }));
}

export async function downloadDriveBook(
  accessToken: string,
  file: DriveFileItem
): Promise<{ buffer: ArrayBuffer; fileName: string; mimeType: string }> {
  if (file.mimeType === GOOGLE_DOC_MIME) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text%2Fhtml`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) {
      throw formatDriveApiError(res.status, `Could not export "${file.name}".`);
    }
    const buffer = await res.arrayBuffer();
    const safeName = file.name.toLowerCase().endsWith('.html') ? file.name : `${file.name}.html`;
    return { buffer, fileName: safeName, mimeType: 'text/html' };
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw formatDriveApiError(res.status, `Could not download "${file.name}".`);
  }
  const buffer = await res.arrayBuffer();
  return { buffer, fileName: file.name, mimeType: file.mimeType };
}

async function ensureAppFolder(accessToken: string): Promise<string | null> {
  const q = encodeURIComponent(
    `name = '${APP_FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    if (res.status === 401) throw new DriveAuthError();
    return null;
  }
  const existing = (await res.json()) as { files?: Array<{ id: string }> };
  if (existing.files?.[0]?.id) {
    return existing.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: APP_FOLDER_NAME,
      mimeType: FOLDER_MIME,
    }),
  });
  if (!createRes.ok) {
    if (createRes.status === 401) throw new DriveAuthError();
    return null;
  }
  const created = (await createRes.json()) as { id?: string };
  return created.id ?? null;
}

export async function uploadBlobToDrive(
  accessToken: string,
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<DriveFileItem> {
  const folderId = await ensureAppFolder(accessToken);
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: mimeType || 'application/octet-stream',
    appProperties: { rustReader: '1' },
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );
  if (!res.ok) {
    throw formatDriveApiError(res.status, `Failed to upload "${fileName}" to Google Drive.`);
  }
  const uploaded = (await res.json()) as DriveFileItem;
  return { ...uploaded, canDelete: true, ownedByApp: true };
}

export async function uploadDocumentRecordToDrive(
  accessToken: string,
  doc: DocumentRecord
): Promise<DriveFileItem> {
  const text = documentToPlainText(doc);
  const cleanBase = doc.title.replace(/[/\\:*?"<>|]/g, '').trim() || 'book';
  const fileName = `${cleanBase}.txt`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  return uploadBlobToDrive(accessToken, blob, fileName, 'text/plain');
}

export async function deleteDriveBook(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204) {
    throw formatDriveApiError(res.status, 'Could not delete this file from Google Drive.');
  }
}
