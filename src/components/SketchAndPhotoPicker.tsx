import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eraser, ImagePlus, PenTool, RotateCcw, Share2, Trash2 } from 'lucide-react';
import type { AudienceGender } from '../types/atelier';

interface SketchAndPhotoPickerProps {
  gender: AudienceGender;
  garmentName: string;
  sketchDataUrl?: string;
  referencePhotoDataUrl?: string;
  referencePhotoName?: string;
  onSketchChange: (dataUrl: string | undefined) => void;
  onPhotoChange: (dataUrl: string | undefined, fileName?: string) => void;
}

const PEN_COLORS = [
  { label: 'Forest Ink', hex: '#1B271F' },
  { label: 'Charcoal', hex: '#141916' },
  { label: 'Navy', hex: '#1B365D' },
  { label: 'Maroon', hex: '#8B2635' },
  { label: 'Gold', hex: '#B7791F' },
];

export const SketchAndPhotoPicker: React.FC<SketchAndPhotoPickerProps> = ({
  gender,
  garmentName,
  sketchDataUrl,
  referencePhotoDataUrl,
  referencePhotoName,
  onSketchChange,
  onPhotoChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const strokesRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);

  const [penColor, setPenColor] = useState<string>('#1B271F');
  const [penSize, setPenSize] = useState<number>(3);
  const [eraserOn, setEraserOn] = useState<boolean>(false);
  const [showGuideOutline, setShowGuideOutline] = useState<boolean>(true);
  const [hasDrawn, setHasDrawn] = useState<boolean>(Boolean(sketchDataUrl));
  const [shareNote, setShareNote] = useState<string>('');
  const [photoError, setPhotoError] = useState<string>('');

  const drawGuideBackground = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, withOutline: boolean) => {
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);

      // Faint grid dots for neat sketching
      ctx.fillStyle = '#EAEAE4';
      for (let gx = 20; gx < w; gx += 20) {
        for (let gy = 20; gy < h; gy += 20) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      if (withOutline) {
        ctx.strokeStyle = '#D2D5CE';
        ctx.lineWidth = 1.75;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        const cx = w / 2;
        if (gender === 'women') {
          // Tunic / dress / kurta silhouette
          ctx.moveTo(cx - 28, 36);
          ctx.quadraticCurveTo(cx, 54, cx + 28, 36);
          ctx.lineTo(cx + 68, 56);
          ctx.lineTo(cx + 88, 128);
          ctx.lineTo(cx + 66, 134);
          ctx.lineTo(cx + 50, 88);
          ctx.lineTo(cx + 64, 210);
          ctx.lineTo(cx - 64, 210);
          ctx.lineTo(cx - 50, 88);
          ctx.lineTo(cx - 66, 134);
          ctx.lineTo(cx - 88, 128);
          ctx.lineTo(cx - 68, 56);
          ctx.closePath();
        } else if (gender === 'kids') {
          // Kids shirt & short/pant silhouette
          ctx.moveTo(cx - 22, 42);
          ctx.quadraticCurveTo(cx, 56, cx + 22, 42);
          ctx.lineTo(cx + 54, 58);
          ctx.lineTo(cx + 70, 102);
          ctx.lineTo(cx + 52, 108);
          ctx.lineTo(cx + 42, 82);
          ctx.lineTo(cx + 42, 146);
          ctx.lineTo(cx - 42, 146);
          ctx.lineTo(cx - 42, 82);
          ctx.lineTo(cx - 52, 108);
          ctx.lineTo(cx - 70, 102);
          ctx.lineTo(cx - 54, 58);
          ctx.closePath();
          ctx.moveTo(cx - 38, 154);
          ctx.lineTo(cx + 38, 154);
          ctx.lineTo(cx + 44, 212);
          ctx.lineTo(cx + 10, 212);
          ctx.lineTo(cx, 178);
          ctx.lineTo(cx - 10, 212);
          ctx.lineTo(cx - 44, 212);
          ctx.closePath();
        } else {
          // Men coat / shirt silhouette
          ctx.moveTo(cx - 26, 36);
          ctx.quadraticCurveTo(cx, 54, cx + 26, 36);
          ctx.lineTo(cx + 76, 56);
          ctx.lineTo(cx + 96, 152);
          ctx.lineTo(cx + 74, 158);
          ctx.lineTo(cx + 58, 92);
          ctx.lineTo(cx + 54, 206);
          ctx.lineTo(cx - 54, 206);
          ctx.lineTo(cx - 58, 92);
          ctx.lineTo(cx - 74, 158);
          ctx.lineTo(cx - 96, 152);
          ctx.lineTo(cx - 76, 56);
          ctx.closePath();
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    },
    [gender]
  );

  // Initialize blank / guided canvas when mounted or outline toggled before drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (sketchDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = sketchDataUrl;
      return;
    }

    drawGuideBackground(ctx, canvas.width, canvas.height, showGuideOutline);
    strokesRef.current = [];
  }, [drawGuideBackground, showGuideOutline, sketchDataUrl]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    strokesRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (strokesRef.current.length > 25) {
      strokesRef.current.shift();
    }

    const { x, y } = getPointerPos(e);
    isDrawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = eraserOn ? '#FFFFFF' : penColor;
    ctx.lineWidth = eraserOn ? penSize * 3.5 : penSize;
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setHasDrawn(true);
    onSketchChange(canvas.toDataURL('image/png'));
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = strokesRef.current.pop();
    if (!prev) return;
    ctx.putImageData(prev, 0, 0);
    if (strokesRef.current.length === 0) {
      setHasDrawn(false);
      onSketchChange(undefined);
    } else {
      onSketchChange(canvas.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    strokesRef.current = [];
    drawGuideBackground(ctx, canvas.width, canvas.height, showGuideOutline);
    setHasDrawn(false);
    onSketchChange(undefined);
  };

  const handleDownloadSketch = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `idrisian-bros-${gender}-sketch.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setShareNote('Sketch saved as PNG image.');
    window.setTimeout(() => setShareNote(''), 2500);
  };

  const handleShareSketch = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `idrisian-bros-${gender}-design.png`, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: `Idrisian Bros Custom ${garmentName} Sketch`,
            text: `Custom design sketch for ${garmentName} (${gender}).`,
            files: [file],
          });
          setShareNote('Sketch shared!');
          window.setTimeout(() => setShareNote(''), 2500);
          return;
        } catch {
          // user cancelled or fallback to download
        }
      }
      handleDownloadSketch();
    }, 'image/png');
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file (JPG, PNG, or WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 880;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d');
        if (!octx) return;
        octx.drawImage(img, 0, 0, w, h);
        const compressed = off.toDataURL('image/jpeg', 0.82);
        onPhotoChange(compressed, file.name);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const audienceLabel = gender === 'men' ? 'Men' : gender === 'women' ? 'Women' : 'Kids';

  return (
    <div className="mt-5 grid grid-cols-1 gap-5 rounded-xl border border-[#DCD6CC] bg-[#F5F3F0] p-4 sm:p-5 lg:grid-cols-12">
      {/* Draw Your Sample Canvas */}
      <div className="space-y-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#141916]">
              <PenTool className="h-3.5 w-3.5 text-[#1B271F]" />
              <span>Draw &amp; Share Your Design ({audienceLabel})</span>
            </p>
            <p className="text-[11px] text-[#59605A]">
              Draw collar shape, pocket placement, neck cut, or embroidery idea — attached automatically with your order.
            </p>
          </div>
          {!hasDrawn && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#474D48]">
              <input
                type="checkbox"
                checked={showGuideOutline}
                onChange={(e) => setShowGuideOutline(e.target.checked)}
                className="accent-[#1B271F]"
              />
              <span>Show tracing outline</span>
            </label>
          )}
        </div>

        {/* Drawing Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCD6CC] bg-white px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {PEN_COLORS.map((c) => {
              const active = !eraserOn && penColor === c.hex;
              return (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  aria-label={`Select ${c.label}`}
                  onClick={() => {
                    setEraserOn(false);
                    setPenColor(c.hex);
                  }}
                  className={`h-6 w-6 rounded-full border transition-transform ${
                    active ? 'scale-110 ring-2 ring-[#1B271F] ring-offset-1' : 'border-[#CEC7BA]'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}

            <div className="mx-1 h-4 w-px bg-[#DCD6CC]" />

            {[2, 4, 7].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  setEraserOn(false);
                  setPenSize(sz);
                }}
                aria-label={`Pen size ${sz}`}
                className={`flex h-6 w-6 items-center justify-center rounded border text-[10px] ${
                  !eraserOn && penSize === sz
                    ? 'border-[#1B271F] bg-[#1B271F]/10 font-bold text-[#1B271F]'
                    : 'border-[#DCD6CC] text-[#59605A]'
                }`}
              >
                <span
                  className="rounded-full bg-current"
                  style={{ width: sz + 2, height: sz + 2 }}
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() => setEraserOn((v) => !v)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                eraserOn
                  ? 'border-[#1B271F] bg-[#1B271F] text-white'
                  : 'border-[#DCD6CC] bg-white text-[#474D48] hover:bg-[#ECE8E2]'
              }`}
            >
              <Eraser className="h-3 w-3" />
              <span>Eraser</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              title="Undo last stroke"
              className="inline-flex items-center gap-1 rounded border border-[#DCD6CC] px-2 py-1 text-[11px] font-medium text-[#474D48] hover:bg-[#ECE8E2]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded border border-[#DCD6CC] px-2 py-1 text-[11px] font-medium text-[#474D48] hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#CEC7BA] bg-white">
          <canvas
            ref={canvasRef}
            width={480}
            height={240}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className="h-[220px] w-full cursor-crosshair touch-none block"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-[#1B271F]">
            {hasDrawn
              ? 'Sketch attached to this outfit request.'
              : 'Optional: Draw anything on the pad above.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSketch}
              className="inline-flex items-center gap-1 rounded-md border border-[#CEC7BA] bg-white px-2.5 py-1.5 font-medium text-[#141916] hover:bg-[#ECE8E2]"
            >
              <Download className="h-3 w-3" />
              <span>Save PNG</span>
            </button>
            <button
              type="button"
              onClick={handleShareSketch}
              className="inline-flex items-center gap-1 rounded-md bg-[#1B271F] px-2.5 py-1.5 font-semibold text-white hover:bg-[#27392D]"
            >
              <Share2 className="h-3 w-3" />
              <span>Share Sample</span>
            </button>
          </div>
        </div>
        {shareNote && <p className="text-[11px] font-medium text-[#1B271F]">{shareNote}</p>}
      </div>

      {/* Reference Photo Upload */}
      <div className="flex flex-col justify-between space-y-3 rounded-xl border border-[#DCD6CC] bg-white p-4 lg:col-span-5">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#141916]">
            <ImagePlus className="h-3.5 w-3.5 text-[#1B271F]" />
            <span>Upload Sample Photo ({audienceLabel})</span>
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-[#59605A]">
            Have a photo of a dress, collar, suit, or your own cloth? Upload it so our master tailor matches it accurately.
          </p>
        </div>

        {referencePhotoDataUrl ? (
          <div className="space-y-2">
            <div className="relative overflow-hidden rounded-lg border border-[#DCD6CC] bg-[#F5F3F0]">
              <img
                src={referencePhotoDataUrl}
                alt={referencePhotoName || 'Uploaded style reference'}
                className="max-h-[180px] w-full object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="truncate font-medium text-[#141916]">
                {referencePhotoName || 'Uploaded Reference Photo'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onPhotoChange(undefined, undefined);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="inline-flex items-center gap-1 rounded border border-[#CEC7BA] px-2 py-1 font-medium text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#CEC7BA] bg-[#F5F3F0] px-4 py-8 text-center transition-colors hover:border-[#1B271F] hover:bg-[#ECE8E2]/50">
            <ImagePlus className="h-7 w-7 text-[#1B271F]" />
            <span className="mt-2 text-xs font-semibold text-[#141916]">
              Tap to Upload Photo (JPG / PNG)
            </span>
            <span className="mt-0.5 text-[11px] text-[#59605A]">
              Outfit screenshot, cloth photo, or neck/cuff sample
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="sr-only"
            />
          </label>
        )}

        {photoError && (
          <p className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
            {photoError}
          </p>
        )}

        <p className="border-t border-[#ECE8E2] pt-2.5 text-[11px] text-[#59605A]">
          Both your drawing and uploaded photo are saved with your {garmentName} request.
        </p>
      </div>
    </div>
  );
};
