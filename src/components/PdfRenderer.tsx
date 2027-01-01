import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Moon,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ReaderSettings } from '../types';
import { loadBinaryBlob } from '../utils/storage';
import { triggerFileDownload } from '../utils/fileParsers';

interface PdfRendererProps {
  docId: string;
  docTitle: string;
  currentPage: number;
  settings: ReaderSettings;
  onPageChange: (page: number, totalPages: number) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
}

export function PdfRenderer({
  docId,
  docTitle,
  currentPage,
  settings,
  onPageChange,
  onUpdateSettings,
}: PdfRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [zoom, setZoom] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let active = true;
    let loadingTask: { promise: Promise<import('pdfjs-dist').PDFDocumentProxy>; destroy: () => Promise<void> } | null = null;

    async function init() {
      setLoading(true);
      setError(null);
      try {
        const blob = await loadBinaryBlob(docId);
        if (!blob) {
          throw new Error('Original PDF binary is not cached locally. Re-import this file to view fixed pages.');
        }
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();
        loadingTask = pdfjs.getDocument({ data: blob.slice(0) });
        const loaded = await loadingTask.promise;
        if (!active) {
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(loaded);
        setTotalPages(loaded.numPages);
        onPageChange(Math.min(currentPage, loaded.numPages), loaded.numPages);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to render PDF document.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void init();
    return () => {
      active = false;
      if (loadingTask) void loadingTask.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      if (!pdfDoc || !canvasRef.current) return;
      const safePage = Math.max(1, Math.min(currentPage, pdfDoc.numPages));
      const page = await pdfDoc.getPage(safePage);
      if (cancelled) return;
      const baseViewport = page.getViewport({ scale: 1, rotation: settings.pdfRotation });
      const targetScale =
        settings.pdfFitMode === 'width'
          ? Math.min(2.6, Math.max(0.7, (Math.min(window.innerWidth - 48, 920) / baseViewport.width) * zoom * 0.85))
          : zoom;
      const viewport = page.getViewport({ scale: targetScale, rotation: settings.pdfRotation });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    }
    void render();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, zoom, settings.pdfRotation, settings.pdfFitMode]);

  const handleExtractPageText = async () => {
    if (!pdfDoc) return;
    const page = await pdfDoc.getPage(Math.max(1, Math.min(currentPage, pdfDoc.numPages)));
    const content = await page.getTextContent();
    const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
    triggerFileDownload(text, `${docTitle.toLowerCase().replace(/\s+/g, '-')}-page-${currentPage}.txt`, 'text/plain;charset=utf-8');
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm opacity-75">
        Rendering fixed-layout PDF…
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-current/15 p-6 text-center text-sm">
        <p className="font-medium">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 pb-12">
      {/* Compact PDF toolbar */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-current/15 bg-black/5 px-3 py-1.5 text-xs backdrop-blur-xs">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1), totalPages)}
          aria-label="Previous PDF page"
          className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-black/10"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="px-2 tabular-nums font-medium">
          {currentPage} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1), totalPages)}
          aria-label="Next PDF page"
          className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-black/10"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <span className="mx-1 h-4 w-px bg-current/15" aria-hidden="true" />
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
          aria-label="Zoom out PDF"
          className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-black/10"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="tabular-nums w-11 text-center">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
          aria-label="Zoom in PDF"
          className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-black/10"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() =>
            onUpdateSettings({
              pdfRotation: ((settings.pdfRotation + 90) % 360) as 0 | 90 | 180 | 270,
            })
          }
          aria-label="Rotate PDF page 90 degrees"
          className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-black/10"
        >
          <RotateCw className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() =>
            onUpdateSettings({
              pdfFitMode: settings.pdfFitMode === 'width' ? 'page' : 'width',
            })
          }
          aria-label="Toggle PDF fit width or fit page"
          className="flex h-9 items-center gap-1 rounded-xl px-2.5 hover:bg-black/10"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{settings.pdfFitMode === 'width' ? 'Fit width' : 'Fit page'}</span>
        </button>
        <button
          type="button"
          onClick={() => onUpdateSettings({ pdfNightMode: !settings.pdfNightMode })}
          aria-label="Toggle PDF night mode"
          className={`flex h-9 items-center gap-1 rounded-xl px-2.5 hover:bg-black/10 ${settings.pdfNightMode ? 'bg-black/15 font-semibold' : ''}`}
        >
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Night</span>
        </button>
        <button
          type="button"
          onClick={() => void handleExtractPageText()}
          aria-label="Extract text from current PDF page"
          className="flex h-9 items-center gap-1 rounded-xl px-2.5 hover:bg-black/10"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Extract</span>
        </button>
      </div>

      {/* Canvas */}
      <div
        onDoubleClick={() => setZoom((z) => (z > 1.4 ? 1.0 : 1.75))}
        className="max-w-full overflow-x-auto rounded-xl shadow-md"
      >
        <canvas
          ref={canvasRef}
          className="block max-w-full h-auto"
          style={{
            filter: settings.pdfNightMode ? 'invert(0.92) hue-rotate(180deg)' : 'none',
          }}
        />
      </div>
    </div>
  );
}
