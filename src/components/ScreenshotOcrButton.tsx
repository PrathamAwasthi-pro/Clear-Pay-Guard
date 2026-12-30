import { useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';
import { ImageUp, Loader2 } from 'lucide-react';

interface ScreenshotOcrButtonProps {
  label?: string;
  onExtracted: (text: string) => void;
  onError: (msg: string) => void;
}

export function ScreenshotOcrButton({
  label = 'Scan Screenshot (OCR)',
  onExtracted,
  onError,
}: ScreenshotOcrButtonProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFile = async (file: File) => {
    setBusy(true);
    setProgress(5);
    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    try {
      worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setProgress(Math.max(10, Math.round(m.progress * 100)));
          }
        },
      });
      const result = await worker.recognize(file);
      const text = result.data.text.trim();
      if (!text) {
        onError('No readable text found in this screenshot. Try a clearer image.');
      } else {
        onExtracted(text);
      }
    } catch {
      onError('Could not run screenshot text extraction. Check connectivity for first-time OCR model load or paste text manually.');
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // Ignore teardown error
        }
      }
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <div className="inline-flex items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{busy ? `Reading ${progress}%…` : label}</span>
      </button>
    </div>
  );
}
