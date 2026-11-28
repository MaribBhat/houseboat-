import { useState } from 'react';
import { Maximize2 } from 'lucide-react';

interface VisualFrameProps {
  src: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  isPlaceholder?: boolean;
  caption?: string;
  onExpand?: () => void;
  priority?: boolean;
}

export function VisualFrame({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  isPlaceholder = false,
  caption,
  onExpand,
  priority = false,
}: VisualFrameProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // If a legacy .svg URL is passed, seamlessly fallback to .jpg if available
  const normalizedSrc = src.endsWith('.svg') ? src.replace(/\.svg$/, '.jpg') : src;

  return (
    <figure className={`group relative overflow-hidden bg-[#172B3A]/5 ${className}`}>
      <div className={`relative w-full overflow-hidden ${aspectClass}`}>
        {!failed && normalizedSrc ? (
          <>
            {/* Shimmer loading placeholder */}
            {!loaded && (
              <div className="absolute inset-0 bg-[#172B3A]/10 animate-pulse" />
            )}
            <img
              src={normalizedSrc}
              alt={alt}
              loading={priority || normalizedSrc.startsWith('/media/') ? 'eager' : 'lazy'}
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setLoaded(true)}
              onError={() => {
                // Try fallback to original src if normalized differed, otherwise fail
                if (normalizedSrc !== src) {
                  const img = new Image();
                  img.src = src;
                  img.onload = () => setLoaded(true);
                  img.onerror = () => setFailed(true);
                } else {
                  setFailed(true);
                }
              }}
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          </>
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#123F38] via-[#172B3A] to-[#423225] flex flex-col items-center justify-center p-6 text-center text-[#EDE6DA]/85">
            <span className="font-serif text-xl italic mb-1">{alt}</span>
            <span className="text-xs text-[#EDE6DA]/60">Property photograph</span>
          </div>
        )}

        {/* Ambient bottom vignette on hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            aria-label={`View ${alt} fullscreen`}
            className="absolute top-3 right-3 h-10 w-10 rounded-full flex items-center justify-center bg-[#172B3A]/80 backdrop-blur-sm text-[#F7F3EC] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all duration-200 hover:bg-[#B79A65] hover:scale-105 cursor-pointer shadow-md"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {(caption || isPlaceholder) && (
        <figcaption className="mt-2.5 flex items-center justify-between gap-3 text-xs text-[#77746C]">
          <span className="truncate font-light">{caption || alt}</span>
          {isPlaceholder && (
            <span className="shrink-0 italic text-[#9A7D49]/80 text-[11px]">Visual Reference</span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
