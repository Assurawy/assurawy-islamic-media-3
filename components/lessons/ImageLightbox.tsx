"use client";

import { useState, useEffect } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";

/**
 * Click-to-open fullscreen image viewer with click-to-zoom, matching the
 * "similar to WhatsApp image viewing" requirement. Kept to plain state +
 * CSS transforms (no gesture library) — click toggles between fit and 2x
 * zoom, which covers the common case on both desktop and mobile without
 * the complexity of full pinch-gesture tracking.
 */
export function LessonImage({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <figure className="my-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="block w-full overflow-hidden rounded-xl2 border border-deep/10 shadow-card"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className="w-full object-cover transition hover:opacity-95" loading="lazy" />
        </button>
        {caption && <figcaption className="mt-1.5 text-center text-xs text-ink/50">{caption}</figcaption>}
      </figure>
      {open && <ImageLightboxOverlay src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImageLightboxOverlay({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <button
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
        title="Close"
      >
        <X className="h-5 w-5" />
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setZoomed((z) => !z);
        }}
        className="absolute bottom-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
        title={zoomed ? "Zoom out" : "Zoom in"}
      >
        {zoomed ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        onClick={(e) => {
          e.stopPropagation();
          setZoomed((z) => !z);
        }}
        className={`max-h-full max-w-full cursor-zoom-in object-contain transition-transform duration-200 ${
          zoomed ? "scale-[2] cursor-zoom-out" : "scale-100"
        }`}
      />
    </div>
  );
}
