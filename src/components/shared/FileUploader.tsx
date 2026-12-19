import React, { useRef, useState } from 'react';
import { Image as ImageIcon, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { sanitizeImageFile, validateImageFile } from '../../utils/image';
import { cn } from '../../utils/format';
import { Button } from '../ui';

interface FileUploaderProps {
  value?: string | null;
  onChange: (dataUrl: string | null) => void;
  label?: string;
  helperText?: string;
  error?: string;
  disabled?: boolean;
}

export function FileUploader({
  value,
  onChange,
  label = 'Upload image',
  helperText = 'JPG, PNG, or WebP up to 2 MB. Embedded EXIF/GPS metadata is stripped locally in the browser.',
  error,
  disabled,
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleFile(file: File | undefined | null) {
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      setLocalError(validationError);
      return;
    }
    setLocalError(null);
    setProcessing(true);
    try {
      const sanitized = await sanitizeImageFile(file);
      onChange(sanitized);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-civic-text">{label}</span>
        {value && !disabled && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={processing}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Replace
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-civic-error hover:bg-red-50"
              onClick={() => onChange(null)}
              disabled={processing}
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </Button>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={disabled || processing}
        onChange={(e) => handleFile(e.target.files?.[0])}
        aria-label={label}
      />

      {value ? (
        <div className="relative rounded-card overflow-hidden border border-civic-border bg-civic-bg">
          <img
            src={value}
            alt="Uploaded preview (metadata stripped)"
            className="w-full max-h-64 object-cover"
          />
          <div className="px-3 py-2 bg-white border-t border-civic-border flex items-center justify-between text-xs text-civic-muted">
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-civic-emerald" />
              Re-encoded locally · embedded metadata removed
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || processing}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!disabled) handleFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            'w-full border-2 border-dashed rounded-card px-5 py-7 text-center transition-colors flex flex-col items-center gap-2',
            dragging
              ? 'border-civic-emerald bg-civic-soft'
              : 'border-civic-border bg-civic-bg/60 hover:bg-civic-soft/50 hover:border-civic-emerald/60',
            (localError || error) && 'border-red-300 bg-red-50/30',
          )}
        >
          <div className="w-10 h-10 rounded-full bg-white border border-civic-border flex items-center justify-center text-civic-emerald">
            <UploadCloud className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="text-sm font-medium text-civic-text">
            {processing ? 'Processing & stripping metadata…' : 'Click to upload or drag & drop'}
          </div>
          <p className="text-xs text-civic-muted max-w-sm">{helperText}</p>
        </button>
      )}

      <p className="text-[11px] text-civic-muted">
        Privacy note: Metadata stripping does not blur visible faces, addresses, or number plates.
        Human privacy review is required before public display.
      </p>

      {(localError || error) && (
        <p className="text-xs font-medium text-civic-error" role="alert">
          {localError || error}
        </p>
      )}
    </div>
  );
}
