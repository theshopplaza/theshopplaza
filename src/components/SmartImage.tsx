import { useState } from 'react';
import { Package } from 'lucide-react';

interface SmartImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  darkFallback?: boolean;
}

export function SmartImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  darkFallback = false,
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 select-none ${
          darkFallback
            ? 'bg-gradient-to-br from-[#0F3A2B] via-[#17503C] to-[#0F3A2B] text-[#F4F9F6]/70'
            : 'bg-gradient-to-br from-[#E6F6EE] via-[#DCECE4] to-[#CDEEE0] text-[#5C7268]'
        } ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-6 h-6 opacity-50" strokeWidth={1.5} />
        {fallbackTitle && (
          <span className="font-serif text-lg tracking-wide text-center px-4 opacity-80">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
