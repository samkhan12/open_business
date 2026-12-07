import React, { useState } from 'react';
import { Scissors } from 'lucide-react';
import type { FabricItem } from '../types/atelier';

interface FabricImageProps {
  src?: string;
  alt: string;
  swatchHex: string;
  secondaryHex?: string;
  pattern?: FabricItem['pattern'];
  className?: string;
}

export const FabricImage: React.FC<FabricImageProps> = ({
  src,
  alt,
  swatchHex,
  secondaryHex = '#2D3035',
  pattern = 'twill',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#EFEFED] ${className}`}
        style={{
          backgroundColor: swatchHex,
          backgroundImage:
            pattern === 'pinstripe'
              ? `repeating-linear-gradient(90deg, ${swatchHex} 0px, ${swatchHex} 10px, ${secondaryHex} 10px, ${secondaryHex} 11px)`
              : pattern === 'glen-check'
                ? `repeating-linear-gradient(0deg, transparent 0px, transparent 14px, rgba(255,255,255,0.12) 14px, rgba(255,255,255,0.12) 15px), repeating-linear-gradient(90deg, transparent 0px, transparent 14px, rgba(255,255,255,0.12) 14px, rgba(255,255,255,0.12) 15px)`
                : pattern === 'herringbone'
                  ? `repeating-linear-gradient(45deg, ${swatchHex} 0px, ${swatchHex} 6px, ${secondaryHex} 6px, ${secondaryHex} 12px)`
                  : `linear-gradient(135deg, ${swatchHex} 0%, ${secondaryHex} 100%)`,
        }}
        role="img"
        aria-label={alt}
      >
        <div className="flex flex-col items-center gap-2 rounded-lg bg-black/25 px-4 py-3 text-white backdrop-blur-xs">
          <Scissors className="h-5 w-5 opacity-90" />
          <span className="text-xs font-medium tracking-wide">{alt}</span>
        </div>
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
};

interface SwatchSquareProps {
  swatchHex: string;
  secondaryHex?: string;
  pattern: FabricItem['pattern'];
  size?: 'sm' | 'md';
}

export const SwatchSquare: React.FC<SwatchSquareProps> = ({
  swatchHex,
  secondaryHex = '#374151',
  pattern,
  size = 'sm',
}) => {
  const dim = size === 'sm' ? 'h-5 w-5' : 'h-8 w-8';
  const backgroundImage =
    pattern === 'pinstripe'
      ? `repeating-linear-gradient(90deg, ${swatchHex} 0px, ${swatchHex} 3px, ${secondaryHex} 3px, ${secondaryHex} 4px)`
      : pattern === 'glen-check'
        ? `repeating-linear-gradient(0deg, transparent 0px, transparent 5px, rgba(255,255,255,0.28) 5px, rgba(255,255,255,0.28) 6px), repeating-linear-gradient(90deg, transparent 0px, transparent 5px, rgba(255,255,255,0.28) 5px, rgba(255,255,255,0.28) 6px)`
        : pattern === 'herringbone'
          ? `repeating-linear-gradient(45deg, ${swatchHex} 0px, ${swatchHex} 3px, ${secondaryHex} 3px, ${secondaryHex} 6px)`
          : undefined;

  return (
    <span
      className={`inline-block shrink-0 rounded-sm border border-black/15 ${dim}`}
      style={{ backgroundColor: swatchHex, backgroundImage }}
      aria-hidden="true"
    />
  );
};
