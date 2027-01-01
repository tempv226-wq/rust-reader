import type {
  Annotation,
  AppSettings,
  Bookmark,
  Collection,
  CustomFontRecord,
  DocumentRecord,
  ReaderSettings,
  ReadingStats,
} from '../types';

const DB_NAME = 'rust-reader-offline-db';
const DB_VERSION = 1;
const STORE_BLOBS = 'blobs';
const STORE_FONTS = 'fonts';

const KEYS = {
  docs: 'rr_documents_v2',
  annotations: 'rr_annotations_v2',
  bookmarks: 'rr_bookmarks_v2',
  collections: 'rr_collections_v2',
  readerSettings: 'rr_reader_settings_v2',
  perBookSettings: 'rr_per_book_settings_v2',
  appSettings: 'rr_app_settings_v2',
  stats: 'rr_stats_v2',
  customFontsMeta: 'rr_custom_fonts_meta_v2',
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
      if (!db.objectStoreNames.contains(STORE_FONTS)) {
        db.createObjectStore(STORE_FONTS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBinaryBlob(docId: string, buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      tx.objectStore(STORE_BLOBS).put(buffer, docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful fallback if IndexedDB is restricted
  }
}

export async function loadBinaryBlob(docId: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openDb();
    return await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).get(docId);
      req.onsuccess = () => resolve((req.result as ArrayBuffer) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteBinaryBlob(docId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      tx.objectStore(STORE_BLOBS).delete(docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function saveCustomFontBlob(fontId: string, buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FONTS, 'readwrite');
      tx.objectStore(STORE_FONTS).put(buffer, fontId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function loadCustomFontBlob(fontId: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openDb();
    return await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(STORE_FONTS, 'readonly');
      const req = tx.objectStore(STORE_FONTS).get(fontId);
      req.onsuccess = () => resolve((req.result as ArrayBuffer) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function registerCustomFontFace(meta: CustomFontRecord, buffer: ArrayBuffer): Promise<boolean> {
  try {
    const face = new FontFace(meta.familyName, buffer);
    await face.load();
    document.fonts.add(face);
    return true;
  } catch {
    return false;
  }
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota reached — fail gracefully
  }
}

export const storage = {
  loadDocuments: () => readJson<DocumentRecord[]>(KEYS.docs),
  saveDocuments: (docs: DocumentRecord[]) => {
    // Strip large base64 comic pages only if exceeding storage pressure; keep metadata & chapters
    writeJson(KEYS.docs, docs);
  },
  loadAnnotations: () => readJson<Annotation[]>(KEYS.annotations),
  saveAnnotations: (items: Annotation[]) => writeJson(KEYS.annotations, items),
  loadBookmarks: () => readJson<Bookmark[]>(KEYS.bookmarks),
  saveBookmarks: (items: Bookmark[]) => writeJson(KEYS.bookmarks, items),
  loadCollections: () => readJson<Collection[]>(KEYS.collections),
  saveCollections: (items: Collection[]) => writeJson(KEYS.collections, items),
  loadReaderSettings: () => readJson<ReaderSettings>(KEYS.readerSettings),
  saveReaderSettings: (settings: ReaderSettings) => writeJson(KEYS.readerSettings, settings),
  loadPerBookSettings: () => readJson<Record<string, ReaderSettings>>(KEYS.perBookSettings),
  savePerBookSettings: (map: Record<string, ReaderSettings>) => writeJson(KEYS.perBookSettings, map),
  loadAppSettings: () => readJson<AppSettings>(KEYS.appSettings),
  saveAppSettings: (settings: AppSettings) => writeJson(KEYS.appSettings, settings),
  loadStats: () => readJson<ReadingStats>(KEYS.stats),
  saveStats: (stats: ReadingStats) => writeJson(KEYS.stats, stats),
  loadCustomFonts: () => readJson<CustomFontRecord[]>(KEYS.customFontsMeta),
  saveCustomFonts: (fonts: CustomFontRecord[]) => writeJson(KEYS.customFontsMeta, fonts),
  estimateUsageBytes: (): number => {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('rr_')) {
        total += (localStorage.getItem(k) ?? '').length * 2;
      }
    }
    return total;
  },
};
