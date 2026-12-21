import { useEffect, useState } from 'react';
import { AlertCircle, ImageOff, Loader2 } from 'lucide-react';
import { fetchTelegramFileBlobUrl } from '../lib/supabase';

interface TelegramImageProps {
  fileId: string | null | undefined;
  localPreviewUrl?: string | null;
  alt: string;
  emptyLabel: string;
  className?: string;
  fit?: 'cover' | 'contain';
}

export function TelegramImage({
  fileId,
  localPreviewUrl,
  alt,
  emptyLabel,
  className = '',
  fit = 'cover',
}: TelegramImageProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (localPreviewUrl || !fileId) {
      setBlobUrl(null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setLoading(true);
    setError(null);

    fetchTelegramFileBlobUrl(fileId)
      .then((url) => {
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load image.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [fileId, localPreviewUrl]);

  const activeSrc = localPreviewUrl || blobUrl;

  if (!fileId && !localPreviewUrl) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center bg-[#F3F1EC] border border-[#E2DFD7] text-[#55605B] p-3 ${className}`}
      >
        <ImageOff className="w-6 h-6 mb-1.5 opacity-60" />
        <span className="text-xs font-medium">{emptyLabel}</span>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center bg-[#F3F1EC] border border-[#E2DFD7] text-[#55605B] p-3 ${className}`}
      >
        <Loader2 className="w-6 h-6 animate-spin mb-1.5 text-[#14532D]" />
        <span className="text-xs font-medium">Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-center bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-3 ${className}`}
      >
        <AlertCircle className="w-5 h-5 mb-1 shrink-0" />
        <span className="text-xs font-medium">{error}</span>
      </div>
    );
  }

  if (!activeSrc) {
    return null;
  }

  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`${fitClass} bg-[#F3F1EC] border border-[#E2DFD7] ${className}`}
    />
  );
}
