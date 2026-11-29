/** Drop a PDF here or browse for one. Only PDFs are accepted; anything else gets an inline message. */
import { FileText, UploadCloud, X } from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { cn } from '@/lib/utils';

type Props = { file: File | null; onChange(file: File | null): void };

const isPdf = (f: File) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
export const formatBytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function FileDrop({ file, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const take = (f: File | undefined) => {
    if (!f) return;
    if (!isPdf(f)) return setProblem(`${f.name} isn’t a PDF. Choose the lender’s guide as a .pdf file.`);
    setProblem(null);
    onChange(f);
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files[0]);
  };

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3.5">
        <FileText className="size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{formatBytes(file.size)}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={`Remove ${file.name}`}
          className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-describedby={hintId}
        onClick={() => input.current?.click()}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
        className={cn(
          'flex w-full flex-col items-center gap-2 rounded-lg border border-dashed border-input bg-card/60 px-6 py-10 text-center transition-colors hover:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          over && 'border-primary bg-accent',
        )}
      >
        <UploadCloud className="size-6 text-muted-foreground" />
        <span className="text-sm font-medium">Drop the PDF here, or browse</span>
        <span id={hintId} className="text-xs text-muted-foreground">
          PDF files up to 25 MB
        </span>
      </button>
      <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} onChange={(e) => take(e.target.files?.[0])} />
      {problem && <p className="mt-2 text-sm text-destructive">{problem}</p>}
    </div>
  );
}
