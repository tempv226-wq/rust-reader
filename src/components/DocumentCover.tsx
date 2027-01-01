import { useState } from 'react';
import { BookOpen, FileCode2, FileSpreadsheet, FileText, Image as ImageIcon } from 'lucide-react';
import type { DocumentRecord } from '../types';

interface DocumentCoverProps {
  doc: DocumentRecord;
  className?: string;
  compact?: boolean;
}

const TONE_CLASSES: Record<string, string> = {
  stone: 'from-[#2A2825] via-[#3A3733] to-[#1D1B19] text-[#F4F1EA]',
  rust: 'from-[#6B2D24] via-[#8F3E31] to-[#3B1914] text-[#FAF2EE]',
  sage: 'from-[#26473D] via-[#346153] to-[#182E27] text-[#EEF5F2]',
  indigo: 'from-[#23324D] via-[#31476E] to-[#172133] text-[#EEF2F9]',
  amber: 'from-[#6B4A1E] via-[#8A6128] to-[#3B2810] text-[#FAF4E8]',
  slate: 'from-[#2C313A] via-[#3D4450] to-[#1D2026] text-[#EEF0F4]',
};

export function DocumentCover({ doc, className = '', compact = false }: DocumentCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const showImage = Boolean(doc.coverUrl) && !imgFailed;
  const toneClass = TONE_CLASSES[doc.coverTone ?? 'stone'] ?? TONE_CLASSES.stone;

  const FormatIcon =
    doc.format === 'CSV' || doc.format === 'XLS' || doc.format === 'XLSX'
      ? FileSpreadsheet
      : doc.format === 'JSON' || doc.format === 'XML' || doc.format === 'HTML'
      ? FileCode2
      : doc.format === 'CBZ' || doc.format === 'CBR'
      ? ImageIcon
      : doc.format === 'PDF'
      ? FileText
      : BookOpen;

  if (showImage) {
    return (
      <div className={`relative overflow-hidden bg-[var(--rr-surface-alt)] ${className}`}>
        <img
          src={doc.coverUrl}
          alt={`Cover for ${doc.title}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10" />
        <span className="pointer-events-none absolute bottom-2 left-2.5 text-[10px] font-medium tracking-wide text-white/90">
          {doc.format}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br ${toneClass} ${compact ? 'p-3' : 'p-4'} ${className}`}
    >
      <div className="flex items-center justify-between opacity-75">
        <span className="font-mono text-[10px] tracking-wider">{doc.format}</span>
        <FormatIcon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className={`font-display font-semibold leading-snug line-clamp-3 ${compact ? 'text-xs' : 'text-sm'}`}>
          {doc.title}
        </p>
        {!compact && (
          <p className="mt-1.5 text-[11px] opacity-75 truncate">{doc.author}</p>
        )}
      </div>
      <div className="h-px w-8 bg-current opacity-30" aria-hidden="true" />
    </div>
  );
}
