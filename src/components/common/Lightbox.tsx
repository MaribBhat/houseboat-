import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface LightboxImage {
  url: string;
  alt: string;
  caption?: string;
  isPlaceholder?: boolean;
}

interface LightboxProps {
  images: LightboxImage[];
  index: number;
  onClose: () => void;
  onChange: (nextIndex: number) => void;
}

export function Lightbox({ images, index, onClose, onChange }: LightboxProps) {
  const touchStartX = useRef<number | null>(null);
  const current = images[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onChange((index + 1) % images.length);
      if (e.key === 'ArrowLeft') onChange((index - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, images.length, onClose, onChange]);

  if (!current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image gallery viewer"
      className="fixed inset-0 z-50 bg-[#172B3A]/95 text-[#F7F3EC] flex flex-col justify-between p-4 sm:p-8"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (Math.abs(dx) > 50) {
          if (dx < 0) onChange((index + 1) % images.length);
          else onChange((index - 1 + images.length) % images.length);
        }
        touchStartX.current = null;
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs font-mono tabular-nums text-[#EDE6DA]/75">
          {String(index + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close image viewer"
          className="h-11 w-11 flex items-center justify-center border border-[#EDE6DA]/25 text-[#F7F3EC] hover:bg-[#EDE6DA]/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChange((index - 1 + images.length) % images.length)}
            aria-label="Previous photograph"
            className="absolute left-0 sm:left-2 z-10 h-12 w-12 flex items-center justify-center bg-[#172B3A]/80 border border-[#EDE6DA]/20 text-[#F7F3EC] hover:bg-[#123F38] cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div className="max-h-full max-w-5xl flex flex-col items-center">
          <img
            src={current.url}
            alt={current.alt}
            referrerPolicy="no-referrer"
            className="max-h-[68vh] w-auto object-contain"
          />
          <div className="mt-4 text-center max-w-2xl">
            <p className="text-sm text-[#F7F3EC]/90">{current.caption || current.alt}</p>
            {current.isPlaceholder && (
              <p className="text-xs text-[#B79A65] mt-1 italic">
                Visual reference placeholder — replace with authentic property photography in Admin → Media Library.
              </p>
            )}
          </div>
        </div>

        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChange((index + 1) % images.length)}
            aria-label="Next photograph"
            className="absolute right-0 sm:right-2 z-10 h-12 w-12 flex items-center justify-center bg-[#172B3A]/80 border border-[#EDE6DA]/20 text-[#F7F3EC] hover:bg-[#123F38] cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex items-center justify-center gap-2 overflow-x-auto py-1">
          {images.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              onClick={() => onChange(i)}
              aria-label={`View image ${i + 1}`}
              className={`h-14 w-20 shrink-0 overflow-hidden border transition-opacity cursor-pointer ${
                i === index ? 'border-[#B79A65] opacity-100' : 'border-transparent opacity-50 hover:opacity-80'
              }`}
            >
              <img src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
