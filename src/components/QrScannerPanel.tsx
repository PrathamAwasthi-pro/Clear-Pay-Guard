import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, StopCircle, Upload } from 'lucide-react';

interface QrScannerPanelProps {
  onDecoded: (decodedText: string) => void;
  onError: (message: string) => void;
}

export function QrScannerPanel({ onDecoded, onError }: QrScannerPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const stopCamera = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleImageUpload = (file: File) => {
    setStatusMessage('Reading QR image locally…');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas');
        const maxDim = 1280;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          onError('Could not initialize image decoder.');
          setStatusMessage('');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code?.data) {
          setStatusMessage('');
          onDecoded(code.data);
        } else {
          setStatusMessage('');
          onError('No readable QR code found in this image. Try a sharper, cropped screenshot.');
        }
      } catch {
        setStatusMessage('');
        onError('Unable to decode this image file.');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatusMessage('');
      onError('Could not load the selected image.');
    };
    img.src = url;
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code?.data) {
          stopCamera();
          setStatusMessage('');
          onDecoded(code.data);
          return;
        }
      }
    }
    rafRef.current = window.requestAnimationFrame(scanFrame);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError('Camera scanning is unavailable on this browser. Upload a QR screenshot instead.');
      return;
    }
    try {
      setStatusMessage('Requesting camera permission…');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setStatusMessage('Point camera steadily at a UPI QR code…');
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      rafRef.current = window.requestAnimationFrame(scanFrame);
    } catch {
      setStatusMessage('');
      onError('Camera permission denied or unavailable. Upload a QR screenshot instead.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImageUpload(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Upload QR Image</span>
        </button>

        {!cameraActive ? (
          <button
            type="button"
            onClick={startCamera}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Scan with Camera</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setStatusMessage('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B] whitespace-nowrap"
          >
            <StopCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stop Camera</span>
          </button>
        )}

        {statusMessage && (
          <span className="text-xs text-[#475467]">{statusMessage}</span>
        )}
      </div>

      {cameraActive && (
        <div className="relative overflow-hidden rounded-lg border border-[#E4E7EC] bg-[#101828]">
          <video
            ref={videoRef}
            playsInline
            muted
            className="mx-auto max-h-64 w-full object-contain"
          />
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
    </div>
  );
}
