'use client';

import React, { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon, Link as LinkIcon, Loader2, Check, Sparkles } from 'lucide-react';
import { getOptimizedStorageUrl, optimizeImageInBrowser } from '@/lib/media';

interface ImageUploadFieldProps {
  label: string;
  value?: string;
  onChange: (value: string) => void;
  aspectRatio?: 'avatar' | 'banner' | 'dish' | 'logo' | 'square';
  variant?: 'avatar' | 'banner' | 'dish' | 'logo' | 'square';
  recommendedDimensions?: string;
  placeholder?: string;
  helpText?: string;
  surface?: 'auto' | 'light' | 'dark';
}

export default function ImageUploadField({
  label,
  value = '',
  onChange,
  aspectRatio: rawAspectRatio,
  variant,
  recommendedDimensions,
  placeholder = 'https://example.com/image.jpg',
  helpText,
  surface = 'auto',
}: ImageUploadFieldProps) {
  const isForcedDark = surface === 'dark';
  const aspectRatio = variant || rawAspectRatio || 'square';
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [urlInput, setUrlInput] = useState(value && !value.startsWith('data:') ? value : '');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setImgFailed(false);
  }, [value]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      setError('Please select a valid raster image file (PNG, JPG, WebP, or GIF). SVG is blocked for security.');
      return;
    }

    const maxBytes = file.type === 'image/gif' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(file.type === 'image/gif' ? 'GIF size exceeds 2MB limit' : 'Image size exceeds 5MB limit');
      return;
    }

    setProcessing(true);
    setError(null);

    try {
      // High-performance client-side optimization to compress multi-MB phone photos into crisp WebP (<50KB)
      const optimizedFile = await optimizeImageInBrowser(file, aspectRatio);

      const formData = new FormData();
      formData.append('file', optimizedFile);
      formData.append('folder', aspectRatio);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload image to cloud storage');
      }

      onChange(data.url);
    } catch (err: any) {
      console.error('[Upload Error]:', err);
      setError(err.message || 'Cloud upload failed. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const handleApplyUrl = () => {
    if (!urlInput.trim()) return;
    onChange(urlInput.trim());
  };

  const isExternalUrl =
    Boolean(value) &&
    /^https?:\/\//i.test(value) &&
    !value.includes('/api/media/') &&
    !value.includes('/api/storage/') &&
    !value.includes('neon.tech') &&
    !value.includes('amazonaws.com') &&
    !value.includes('r2.cloudflarestorage.com');

  const handleClear = () => {
    onChange('');
    setUrlInput('');
    setError(null);
    setImgFailed(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label
          className={`text-xs font-semibold flex items-center gap-1.5 ${
            isForcedDark ? 'text-white' : 'text-[#11140F] dark:text-white'
          }`}
        >
          <ImageIcon
            className={`w-3.5 h-3.5 ${
              isForcedDark ? 'text-[#34D399]' : 'text-[#2F6B4F] dark:text-[#34D399]'
            }`}
          />
          <span>{label}</span>
        </label>
        {recommendedDimensions && (
          <span
            className={`text-[10.5px] font-mono ${
              isForcedDark ? 'text-white/45' : 'text-[#11140F]/40 dark:text-white/40'
            }`}
          >
            {recommendedDimensions}
          </span>
        )}
      </div>

      {value ? (
        /* Preview State with Remove / Replace */
        <div
          className={`p-2.5 sm:p-3 rounded-2xl border flex items-center justify-between gap-2.5 min-w-0 ${
            isForcedDark
              ? 'border-white/15 bg-[#14161F]'
              : 'border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-[#14161F]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {imgFailed ? (
              <div
                className={`flex items-center justify-center border border-dashed shrink-0 ${
                  aspectRatio === 'avatar'
                    ? 'w-12 h-12 rounded-full'
                    : aspectRatio === 'banner'
                    ? 'w-20 h-11 rounded-xl'
                    : 'w-12 h-12 rounded-xl'
                } ${
                  isForcedDark
                    ? 'border-white/20 bg-white/5 text-white/40'
                    : 'border-[#11140F]/20 dark:border-white/20 bg-black/[0.03] dark:bg-white/5 text-[#11140F]/40 dark:text-white/40'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
              </div>
            ) : aspectRatio === 'avatar' ? (
              <img
                src={getOptimizedStorageUrl(value)}
                alt={label}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                loading="eager"
                decoding="async"
                className="w-12 h-12 rounded-full object-cover border-2 border-[#2F6B4F] shrink-0 shadow-xs bg-black/10"
              />
            ) : aspectRatio === 'banner' ? (
              <img
                src={getOptimizedStorageUrl(value)}
                alt={label}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                loading="eager"
                decoding="async"
                className="w-20 h-11 rounded-xl object-cover border border-[#11140F]/10 dark:border-white/10 shrink-0 bg-black/10"
              />
            ) : aspectRatio === 'logo' ? (
              <div className="w-11 h-11 rounded-xl bg-white p-1 border border-[#11140F]/10 flex items-center justify-center shrink-0">
                <img
                  src={getOptimizedStorageUrl(value)}
                  alt={label}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <img
                src={getOptimizedStorageUrl(value)}
                alt={label}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                loading="eager"
                decoding="async"
                className="w-12 h-12 rounded-xl object-cover border border-[#11140F]/10 dark:border-white/10 shrink-0 bg-black/10"
              />
            )}
            <div className="min-w-0 flex-1">
              <span
                className={`text-[11px] sm:text-xs font-semibold block truncate leading-tight ${
                  isForcedDark ? 'text-white' : 'text-[#11140F] dark:text-white'
                }`}
              >
                {label || 'Image Attached'}
              </span>
              <span
                className={`text-[10px] font-mono flex items-center gap-1 mt-0.5 ${
                  imgFailed
                    ? 'text-amber-600 dark:text-amber-400'
                    : isForcedDark
                    ? 'text-emerald-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {imgFailed ? (
                  'Preview blocked — click Replace to upload'
                ) : isExternalUrl ? (
                  <>
                    <LinkIcon className="w-3 h-3 shrink-0" /> External URL
                  </>
                ) : (
                  <>
                    <Check className="w-3 h-3 shrink-0" /> Cloud Hosted
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={processing}
              onClick={() => {
                fileInputRef.current?.click();
              }}
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 ${
                isForcedDark
                  ? 'border-white/15 bg-white/10 hover:bg-white/20 text-white'
                  : 'border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/10 hover:bg-[#ECEEEA] dark:hover:bg-white/20 text-[#11140F] dark:text-white'
              }`}
            >
              {processing && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>{processing ? 'Uploading…' : 'Replace'}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className={`p-1 rounded-lg text-red-500 transition-colors cursor-pointer ${
                isForcedDark
                  ? 'hover:text-red-400 hover:bg-red-950/30'
                  : 'hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30'
              }`}
              title="Remove image"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* Empty / Input State */
        <div className="space-y-2">
          <div
            className={`flex items-center gap-1 text-[11px] font-medium ${
              isForcedDark ? 'text-white/60' : 'text-[#11140F]/60 dark:text-white/60'
            }`}
          >
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`px-2.5 py-0.5 rounded-lg cursor-pointer transition-colors ${
                mode === 'upload'
                  ? isForcedDark
                    ? 'bg-white text-[#11140F] font-bold'
                    : 'bg-[#11140F] text-white dark:bg-white dark:text-[#11140F] font-bold'
                  : isForcedDark
                  ? 'hover:text-white'
                  : 'hover:text-[#11140F] dark:hover:text-white'
              }`}
            >
              Upload File
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`px-2.5 py-0.5 rounded-lg cursor-pointer transition-colors ${
                mode === 'url'
                  ? isForcedDark
                    ? 'bg-white text-[#11140F] font-bold'
                    : 'bg-[#11140F] text-white dark:bg-white dark:text-[#11140F] font-bold'
                  : isForcedDark
                  ? 'hover:text-white'
                  : 'hover:text-[#11140F] dark:hover:text-white'
              }`}
            >
              Paste Image URL
            </button>
          </div>

          {mode === 'upload' ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-3 sm:p-4 text-center cursor-pointer transition-all ${
                isForcedDark
                  ? 'border-white/20 hover:border-[#34D399] bg-white/[0.03] hover:bg-white/[0.07]'
                  : 'border-[#11140F]/20 dark:border-white/20 hover:border-[#2F6B4F] dark:hover:border-[#34D399] bg-[#F7F8F5]/80 dark:bg-white/[0.03] hover:bg-[#F2F4EF] dark:hover:bg-white/[0.06]'
              }`}
            >
              {processing ? (
                <div
                  className={`flex items-center justify-center gap-2 text-xs py-2 ${
                    isForcedDark ? 'text-[#34D399]' : 'text-[#2F6B4F] dark:text-[#34D399]'
                  }`}
                >
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Uploading to cloud storage...</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload
                    className={`w-5 h-5 mx-auto ${
                      isForcedDark ? 'text-white/45' : 'text-[#11140F]/40 dark:text-white/40'
                    }`}
                  />
                  <div
                    className={`text-xs font-semibold ${
                      isForcedDark ? 'text-white' : 'text-[#11140F] dark:text-white'
                    }`}
                  >
                    Click to browse or drop image here
                  </div>
                  <div
                    className={`text-[10.5px] ${
                      isForcedDark ? 'text-white/55' : 'text-[#11140F]/60 dark:text-white/60'
                    }`}
                  >
                    PNG, JPG, WebP, GIF (max 5MB • 2MB GIF)
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <LinkIcon
                  className={`w-3.5 h-3.5 absolute left-3 top-2.5 ${
                    isForcedDark ? 'text-white/45' : 'text-[#11140F]/40 dark:text-white/40'
                  }`}
                />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={placeholder}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:border-[#34D399] ${
                    isForcedDark
                      ? 'border-white/15 bg-[#14161F] text-white placeholder-white/35'
                      : 'border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:border-[#2F6B4F]'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={handleApplyUrl}
                disabled={!urlInput.trim()}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer ${
                  isForcedDark
                    ? 'bg-white text-[#11140F]'
                    : 'bg-[#11140F] text-white dark:bg-white dark:text-[#11140F]'
                }`}
              >
                Apply
              </button>
            </div>
          )}

        </div>
      )}

      {/* Always-mounted hidden file input so Replace works reliably when an image is already attached */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {error && <p className="text-[11px] text-red-500 dark:text-red-400 font-medium">{error}</p>}
      {helpText && (
        <p
          className={`text-[10.5px] ${
            isForcedDark ? 'text-white/50' : 'text-[#11140F]/50 dark:text-white/50'
          }`}
        >
          {helpText}
        </p>
      )}
    </div>
  );
}
