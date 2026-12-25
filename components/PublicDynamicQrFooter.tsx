'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Flag, Loader2, X } from 'lucide-react';
import { APP_URL } from '@/lib/config';

interface PublicDynamicQrFooterProps {
  targetType: 'vcard' | 'menu';
  targetSlug: string;
  targetTitle: string;
  isLight: boolean;
  workspaceSection: 'vcard' | 'menu';
  refTag: 'vcard' | 'storefront';
  pagePath: string;
  onOpenAboutAccount?: () => void;
  extraBottomPadding?: boolean;
  reportOpen?: boolean;
  onReportOpenChange?: (open: boolean) => void;
}

export default function PublicDynamicQrFooter({
  targetType,
  targetSlug,
  targetTitle,
  isLight,
  workspaceSection,
  refTag,
  pagePath,
  onOpenAboutAccount,
  extraBottomPadding = false,
  reportOpen,
  onReportOpenChange,
}: PublicDynamicQrFooterProps) {
  const [internalReportOpen, setInternalReportOpen] = useState(false);
  const showReportModal = reportOpen !== undefined ? reportOpen : internalReportOpen;
  const setShowReportModal = (open: boolean) => {
    if (onReportOpenChange) onReportOpenChange(open);
    else setInternalReportOpen(open);
  };
  const [reportReason, setReportReason] = useState('spam');
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [showCookieModal, setShowCookieModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const fullUrl =
    typeof window !== 'undefined' ? window.location.href : `${APP_URL}${pagePath}`;

  const handleSendReport = async () => {
    setSubmittingReport(true);
    setReportError(null);
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType,
          targetSlug,
          targetTitle,
          reason: reportReason,
          details: `Reported by visitor from ${pagePath}`,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setReportError(d.error || 'Could not submit report right now. Please try again.');
        return;
      }
      setReportSuccess(true);
    } catch {
      setReportError('Network error while submitting report. Please try again.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const modalCardCls = isLight
    ? 'bg-white text-[#11140F] border-[#11140F]/12'
    : 'bg-[#131518] text-white border-white/10';
  const modalDividerCls = isLight ? 'border-[#11140F]/10' : 'border-white/10';
  const modalMutedCls = isLight ? 'text-[#11140F]/60' : 'text-white/60';
  const modalSubBoxCls = isLight
    ? 'bg-[#F7F8F5] border-[#11140F]/10 text-[#11140F]'
    : 'bg-white/[0.04] border-white/10 text-white';

  return (
    <>
      <footer
        className={`w-full max-w-md sm:max-w-xl md:max-w-2xl mx-auto pt-8 ${
          extraBottomPadding ? 'pb-24 md:pb-8' : 'pb-6'
        } text-center space-y-4 px-4`}
      >
        <div>
          <Link
            href={`/join?ref=${refTag}`}
            className={`inline-flex items-center justify-center px-6 py-2.5 rounded-full font-semibold text-sm shadow-md transition-all hover:scale-[1.03] active:scale-[0.98] cursor-pointer ${
              isLight
                ? 'bg-[#11140F] text-white hover:bg-[#23281F]'
                : 'bg-white text-[#11140F] hover:bg-white/90'
            }`}
          >
            Get your own DynamicQR
          </Link>
        </div>

        <div
          className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-[11.5px] ${
            isLight ? 'text-[#11140F]/55' : 'text-white/50'
          }`}
        >
          <button
            type="button"
            onClick={() => setShowCookieModal(true)}
            className={`transition-colors cursor-pointer ${
              isLight ? 'hover:text-[#11140F]' : 'hover:text-white'
            }`}
          >
            Cookie Preferences
          </button>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => {
              setReportSuccess(false);
              setShowReportModal(true);
            }}
            className={`transition-colors cursor-pointer ${
              isLight ? 'hover:text-[#11140F]' : 'hover:text-white'
            }`}
          >
            Report
          </button>
          <span>&bull;</span>
          <Link
            href="/privacy"
            className={`transition-colors ${
              isLight ? 'hover:text-[#11140F]' : 'hover:text-white'
            }`}
          >
            Privacy
          </Link>
          <span>&bull;</span>
          <Link
            href="/product-tour"
            className={`transition-colors ${
              isLight ? 'hover:text-[#11140F]' : 'hover:text-white'
            }`}
          >
            Explore
          </Link>
          <span>&bull;</span>
          <Link
            href="/terms"
            className={`transition-colors ${
              isLight ? 'hover:text-[#11140F]' : 'hover:text-white'
            }`}
          >
            Terms
          </Link>
          <span>&bull;</span>
          <button
            type="button"
            onClick={() => {
              if (onOpenAboutAccount) onOpenAboutAccount();
              else setShowAboutModal(true);
            }}
            className={`transition-colors cursor-pointer ${
              isLight ? 'hover:text-[#11140F]' : 'hover:text-white'
            }`}
          >
            About this account
          </button>
          <span>&bull;</span>
          <Link
            href={`/?section=${workspaceSection}#workspace`}
            className={`transition-colors ${
              isLight ? 'hover:text-[#11140F]' : 'hover:text-white'
            }`}
          >
            More from DynamicQR
          </Link>
        </div>
      </footer>

      {/* Modal: About this Account (when host doesn't open Share modal) */}
      {showAboutModal && (
        <div
          onClick={() => setShowAboutModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 border relative ${modalCardCls}`}
          >
            <div className={`flex items-center justify-between pb-2 border-b ${modalDividerCls}`}>
              <h3 className="text-sm font-bold">About this account</h3>
              <button
                type="button"
                onClick={() => setShowAboutModal(false)}
                className={`p-1 rounded-full cursor-pointer ${modalMutedCls}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className={`p-3.5 rounded-2xl border space-y-1 ${modalSubBoxCls}`}>
              <div className="text-sm font-bold truncate">{targetTitle}</div>
              <div className="text-[11px] font-mono text-emerald-500 truncate">
                {fullUrl.replace(/^https?:\/\//, '')}
              </div>
              <p className={`text-[11.5px] pt-1 leading-relaxed ${modalMutedCls}`}>
                Hosted live on DynamicQR with permanent smart routing and instant mobile access.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    navigator.clipboard.writeText(fullUrl);
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 1800);
                  }
                }}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  isLight
                    ? 'bg-[#11140F] text-white hover:bg-[#23281F]'
                    : 'bg-white text-[#11140F] hover:bg-white/90'
                }`}
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Link Copied' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAboutModal(false);
                  setReportSuccess(false);
                  setShowReportModal(true);
                }}
                className={`py-2.5 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${modalSubBoxCls}`}
              >
                <Flag className="w-3.5 h-3.5 text-amber-500" />
                <span>Report</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Report Account */}
      {showReportModal && (
        <div
          onClick={() => setShowReportModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 border relative ${modalCardCls}`}
          >
            <div className={`flex items-center justify-between pb-2 border-b ${modalDividerCls}`}>
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold">Report profile</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className={`p-1 rounded-full cursor-pointer ${modalMutedCls}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-2">
                <Check className="w-6 h-6 text-emerald-500 mx-auto" />
                <p className="text-xs font-semibold text-emerald-500">Thank you for your report</p>
                <p className={`text-[11px] ${modalMutedCls}`}>
                  Our trust &amp; safety team will review this profile promptly.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className={`text-xs ${modalMutedCls}`}>
                  Help us understand what is wrong with this profile:
                </p>
                <div className="space-y-1.5 text-xs">
                  {[
                    { id: 'spam', label: 'Spam, scam, or commercial abuse' },
                    { id: 'impersonation', label: 'Impersonation or false identity' },
                    { id: 'inappropriate', label: 'Inappropriate or harmful content' },
                    { id: 'copyright', label: 'Intellectual property infringement' },
                  ].map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer ${modalSubBoxCls}`}
                    >
                      <input
                        type="radio"
                        name="reportReason"
                        checked={reportReason === opt.id}
                        onChange={() => setReportReason(opt.id)}
                        className="text-emerald-500 focus:ring-emerald-500"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
                {reportError && (
                  <p role="alert" className="text-xs font-medium text-red-500">
                    {reportError}
                  </p>
                )}
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className={`px-3 py-1.5 rounded-xl text-xs cursor-pointer ${modalMutedCls}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submittingReport}
                    onClick={handleSendReport}
                    className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {submittingReport && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{submittingReport ? 'Submitting...' : 'Submit Report'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Cookie Preferences */}
      {showCookieModal && (
        <div
          onClick={() => setShowCookieModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl space-y-4 border relative ${modalCardCls}`}
          >
            <div className={`flex items-center justify-between pb-2 border-b ${modalDividerCls}`}>
              <h3 className="text-sm font-bold">Cookie Preferences</h3>
              <button
                type="button"
                onClick={() => setShowCookieModal(false)}
                className={`p-1 rounded-full cursor-pointer ${modalMutedCls}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className={`text-xs leading-relaxed ${modalMutedCls}`}>
              DynamicQR uses essential cookies to authenticate sessions, securely route QR traffic, and collect anonymous telemetry.
            </p>
            <div className="space-y-2 pt-1 text-xs">
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${modalSubBoxCls}`}>
                <div>
                  <p className="font-semibold">Strictly Necessary</p>
                  <p className={`text-[10px] ${modalMutedCls}`}>Required for routing &amp; auth</p>
                </div>
                <span className="text-[10px] font-mono text-emerald-500 font-bold">Always Active</span>
              </div>
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${modalSubBoxCls}`}>
                <div>
                  <p className="font-semibold">Performance &amp; Telemetry</p>
                  <p className={`text-[10px] ${modalMutedCls}`}>Anonymous scan analytics</p>
                </div>
                <input type="checkbox" defaultChecked className="rounded text-emerald-500" />
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowCookieModal(false)}
                className={`w-full py-2.5 rounded-xl font-bold text-xs cursor-pointer transition-colors ${
                  isLight
                    ? 'bg-[#11140F] text-white hover:bg-[#23281F]'
                    : 'bg-white text-black hover:bg-white/90'
                }`}
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
