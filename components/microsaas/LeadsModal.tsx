'use client';

import React from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Trash2,
  Users,
} from 'lucide-react';
import type { MicroItem } from './types';

interface LeadsModalProps {
  card: MicroItem | null;
  onClose: () => void;
  copiedLeadKey: string | null;
  deletingLeadKey: string | null;
  onClearAll: (card: MicroItem) => void;
  onExportCsv: (card: MicroItem) => void;
  onDownloadVcf: (lead: any, cardTitle: string) => void;
  onDeleteLead: (card: MicroItem, lead: any, idx: number) => void;
  onCopyField: (value: string, key: string) => void;
}

export default function LeadsModal({
  card,
  onClose,
  copiedLeadKey,
  deletingLeadKey,
  onClearAll,
  onExportCsv,
  onDownloadVcf,
  onDeleteLead,
  onCopyField,
}: LeadsModalProps) {
  if (!card) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] flex flex-col text-[#11140F] dark:text-white"
      >
        <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-[#34D399]/10 text-emerald-800 dark:text-[#34D399] border border-emerald-200 dark:border-[#34D399]/25 flex items-center justify-center">
              <Users className="w-5 h-5 text-emerald-600 dark:text-[#34D399]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#11140F] dark:text-white">
                Exchanged Contacts &amp; Leads
              </h3>
              <p className="text-xs text-[#11140F]/60 dark:text-white/55">
                Contacts captured via &ldquo;{card.title}&rdquo; (/c/{card.slug})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3">
          {Array.isArray(card.spec?.leads) && card.spec.leads.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 pb-1">
                <span className="text-xs font-semibold text-[#11140F] dark:text-white">
                  {card.spec.leads.length} Contact{card.spec.leads.length === 1 ? '' : 's'} Captured
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={deletingLeadKey !== null}
                    onClick={() => onClearAll(card)}
                    className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-red-600 dark:text-red-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-red-200/70 dark:border-red-800/40 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingLeadKey === 'del-all' ? 'Clearing…' : 'Clear All'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportCsv(card)}
                    className="px-3 py-1.5 rounded-xl bg-[#11140F] dark:bg-emerald-600 dark:hover:bg-emerald-500 hover:bg-[#2A2E25] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-gray-100 dark:divide-white/10 border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden">
                {card.spec.leads.map((lead: any, idx: number) => {
                  const leadName = lead.name || lead.fullName || (lead.firstName ? `${lead.firstName} ${lead.lastName || ''}`.trim() : '') || 'Anonymous';
                  const leadDate = lead.exchangedAt || lead.createdAt || Date.now();
                  const rawPhone = lead.phone || '';
                  const cleanPhone = rawPhone.replace(/[^0-9+]/g, '');
                  const waPhone = cleanPhone.replace(/^\+/, '');
                  return (
                    <div
                      key={idx}
                      className="p-3.5 bg-white dark:bg-[#14161F] hover:bg-gray-50/80 dark:hover:bg-white/[0.04] transition-colors flex flex-col gap-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <div className="text-xs font-bold text-[#11140F] dark:text-white flex items-center gap-2">
                          <span>{leadName}</span>
                          <span className="text-[10px] font-mono text-gray-400 dark:text-white/40 font-normal">
                            {new Date(leadDate).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 self-start sm:self-auto">
                          <button
                            type="button"
                            onClick={() => onDownloadVcf(lead, card.title)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 rounded-lg flex items-center gap-1.5 cursor-pointer border border-purple-200 dark:border-purple-800/40"
                            title="Download contact card (.vcf) to import into phone contacts"
                          >
                            <Download className="w-3 h-3" />
                            <span>Save Contact (.vcf)</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingLeadKey !== null}
                            onClick={() => onDeleteLead(card, lead, idx)}
                            className="p-1.5 text-red-500/80 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer border border-red-200/60 dark:border-red-800/40 disabled:opacity-50"
                            title="Delete Lead"
                            aria-label={`Delete lead ${leadName}`}
                          >
                            {deletingLeadKey === `del-${idx}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-gray-600 dark:text-white/70 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 flex-wrap">
                        <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-white/[0.04] px-2 py-1 rounded-lg border border-gray-100 dark:border-white/5">
                          <span>📧 {lead.email}</span>
                          <button
                            type="button"
                            onClick={() => onCopyField(lead.email, `email-${idx}`)}
                            className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded transition-colors cursor-pointer"
                            title="Copy email address"
                          >
                            {copiedLeadKey === `email-${idx}` ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                        {lead.phone && (
                          <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-white/[0.04] px-2 py-1 rounded-lg border border-gray-100 dark:border-white/5">
                            <span>📞 {lead.phone}</span>
                            <button
                              type="button"
                              onClick={() => onCopyField(lead.phone, `phone-${idx}`)}
                              className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded transition-colors cursor-pointer"
                              title="Copy phone number"
                            >
                              {copiedLeadKey === `phone-${idx}` ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-gray-100 dark:border-white/5">
                        <a
                          href={`mailto:${lead.email}?subject=Connecting%20via%20${encodeURIComponent(card.title)}`}
                          className="px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg flex items-center gap-1.5 transition-colors border border-emerald-200 dark:border-emerald-800/40"
                        >
                          <Mail className="w-3 h-3" />
                          <span>Send Email</span>
                        </a>
                        {lead.phone && (
                          <>
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Hi ${leadName}, nice connecting with you via DynamicQR!`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-100/80 dark:bg-emerald-900/40 hover:bg-emerald-200 dark:hover:bg-emerald-800/60 rounded-lg flex items-center gap-1.5 transition-colors border border-emerald-300 dark:border-emerald-700/50"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={`tel:${cleanPhone}`}
                              className="px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg flex items-center gap-1.5 transition-colors border border-blue-200 dark:border-blue-800/40"
                            >
                              <Phone className="w-3 h-3" />
                              <span>Call / SMS</span>
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onCopyField(`Name: ${leadName}\nEmail: ${lead.email}${lead.phone ? `\nPhone: ${lead.phone}` : ''}`, `all-${idx}`)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-gray-700 dark:text-white/80 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copiedLeadKey === `all-${idx}` ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" />
                              <span>Copied Full Info</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy All</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/12 rounded-2xl p-6 space-y-2">
              <Users className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
              <div className="text-xs font-semibold text-[#11140F] dark:text-white">No Contacts Exchanged Yet</div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/55 max-w-sm mx-auto">
                When someone views your digital vCard and taps &ldquo;Exchange Contact Info&rdquo;, their contact details are saved here and instant emails are automatically sent to both of you.
              </p>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#11140F]/10 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-[#11140F]/50 dark:text-white/50">
            Connected via two-way instant notification
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-[#11140F] dark:text-white/85 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
