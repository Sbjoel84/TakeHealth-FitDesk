import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, RefreshCw, AlertCircle, QrCode } from 'lucide-react';

interface LiveQrCameraScannerProps {
  onScan: (decodedText: string) => void;
  disabled?: boolean;
  compact?: boolean;
}

export const LiveQrCameraScanner: React.FC<LiveQrCameraScannerProps> = ({
  onScan,
  disabled = false,
  compact = false
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScanRef = useRef<{ value: string; time: number }>({ value: '', time: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [isActive, setIsActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string>('Camera idle — click Start Camera to scan QR badges live');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsActive(false);
    setStatusNote('Camera stopped');
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      if (disabled) return;
      stopCamera();
      setCameraError(null);
      setStatusNote('Requesting camera permission...');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Live camera scanning is not supported in this browser. Use a USB/Bluetooth QR scanner or 4-digit PIN.');
        setStatusNote('Camera unavailable');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode }, width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false
          });
        } catch {
          // Fallback to any available webcam if facingMode constraint fails on desktop
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;
        setIsActive(true);
        setStatusNote('Scanning live — hold Client or Staff QR badge in front of camera');

        // Wait a tick for video element to mount/attach
        requestAnimationFrame(() => {
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          video.setAttribute('playsinline', 'true');
          void video.play().catch(() => {});

          let lastFrameTime = 0;
          const scanLoop = (timestamp: number) => {
            if (!streamRef.current) return;

            if (timestamp - lastFrameTime >= 140 && video.readyState === video.HAVE_ENOUGH_DATA) {
              lastFrameTime = timestamp;
              const canvas = canvasRef.current;
              if (canvas && video.videoWidth > 0 && video.videoHeight > 0) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                  const code = jsQR(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: 'dontInvert'
                  });
                  if (code && code.data) {
                    const now = Date.now();
                    // 3.5-second cooldown prevents accidental double clock-in/out on the same badge
                    if (
                      code.data !== lastScanRef.current.value ||
                      now - lastScanRef.current.time > 3500
                    ) {
                      lastScanRef.current = { value: code.data, time: now };
                      setStatusNote('QR code detected! Processing clock-in/out...');
                      onScanRef.current(code.data);
                    }
                  }
                }
              }
            }

            rafRef.current = requestAnimationFrame(scanLoop);
          };

          rafRef.current = requestAnimationFrame(scanLoop);
        });
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was blocked. Allow camera access in your browser address bar, or use a USB QR scanner / 4-digit PIN.'
            : 'Could not open webcam/camera. Check that no other app is using it, or enter the 4-digit PIN.';
        setCameraError(msg);
        setStatusNote('Camera error');
        setIsActive(false);
      }
    },
    [disabled, facingMode, stopCamera]
  );

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleToggleCamera = () => {
    if (isActive) {
      stopCamera();
    } else {
      void startCamera(facingMode);
    }
  };

  const handleFlipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (isActive) {
      void startCamera(next);
    }
  };

  return (
    <div className="space-y-2.5">
      <div
        className={`relative flex w-full items-center justify-center rounded-2xl border-2 border-dashed border-emerald-500/40 bg-emerald-950/30 overflow-hidden ${
          compact ? 'h-52' : 'h-64 sm:h-72'
        }`}
      >
        <canvas ref={canvasRef} className="hidden" />

        {isActive ? (
          <>
            <video
              ref={videoRef}
              muted
              playsInline
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative h-44 w-44 rounded-2xl border-2 border-[#82C326]/80 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#82C326] to-transparent shadow-[0_0_15px_#82C326] animate-[bounce_2.2s_infinite]" />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#82C326] to-transparent shadow-[0_0_15px_#82C326] animate-[bounce_2.5s_infinite]" />
            <div className="text-center p-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-white backdrop-blur-xs border border-white/20 mb-2">
                <QrCode className="h-9 w-9 text-[#82C326]" />
              </div>
              <p className="text-xs font-bold text-emerald-200">
                Scan Client or Staff QR Badge / Enter 4-Digit PIN
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5 max-w-xs mx-auto">
                Click &ldquo;Start Live Camera&rdquo; below to scan QR codes with your webcam or tablet camera, or use a USB QR scanner.
              </p>
            </div>
          </>
        )}

        {/* Corner framing guides */}
        <div className="pointer-events-none absolute left-4 top-4 h-6 w-6 border-l-2 border-t-2 border-[#82C326]" />
        <div className="pointer-events-none absolute right-4 top-4 h-6 w-6 border-r-2 border-t-2 border-[#82C326]" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-6 w-6 border-b-2 border-l-2 border-[#82C326]" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-6 w-6 border-b-2 border-r-2 border-[#82C326]" />
      </div>

      {/* Camera controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-300 truncate">{statusNote}</span>
        <div className="flex items-center gap-2 shrink-0">
          {isActive && (
            <button
              type="button"
              onClick={handleFlipCamera}
              className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Flip</span>
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggleCamera}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[11px] font-black transition-all cursor-pointer disabled:opacity-50 ${
              isActive
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-[#82C326] hover:bg-[#72ad1f] text-[#082418]'
            }`}
          >
            {isActive ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
            <span>{isActive ? 'Stop Camera' : 'Start Live Camera'}</span>
          </button>
        </div>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/50 px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{cameraError}</span>
        </div>
      )}
    </div>
  );
};
