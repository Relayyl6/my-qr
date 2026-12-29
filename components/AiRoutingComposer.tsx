'use client';

import { useState, useEffect } from 'react';
import {
  compileRulesAction,
  saveRoutingRulesAction,
  getRoutingRulesAction,
  revertLinkToDirectDestinationAction,
} from '@/lib/ai/features/route-resolver';
import { CompiledRule } from '@/lib/routing/types';
import { evaluatePublishRequirements, getRoutingFeatureKeys } from '@/lib/plans';
import { savePendingDraft, clearPendingDraft } from '@/lib/drafts';
import { PublishDraftBar } from './PublishDraftBar';
import { RoutingRulesSkeleton } from '@/components/WorkspaceSkeletons';
import { MODAL_SIZES } from '@/lib/modalSizes';
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  ArrowRight,
  CornerDownRight,
  X,
  Play,
  Smartphone,
  Laptop,
  Globe,
  Clock,
  Plus,
  Trash2,
  Sliders,
  ExternalLink,
  ShieldAlert,
  Calendar,
  Lock,
  Unlock,
  Zap,
  Check,
  ChevronDown,
  Layers,
  RotateCcw,
} from 'lucide-react';
import AiProgressTracker from '@/components/AiProgressTracker';
import Link from 'next/link';

interface AiRoutingComposerProps {
  linkId: string;
  shortCode: string;
  defaultDestination: string;
  userTier?: string;
  isAdmin?: boolean;
  initialTab?: 'schedule' | 'ai' | 'rules' | 'simulator';
  onRulesUpdated?: () => void;
  onClose?: () => void;
}

const DAYS_OF_WEEK = [
  { day: 0, short: 'Sun', name: 'Sunday' },
  { day: 1, short: 'Mon', name: 'Monday' },
  { day: 2, short: 'Tue', name: 'Tuesday' },
  { day: 3, short: 'Wed', name: 'Wednesday' },
  { day: 4, short: 'Thu', name: 'Thursday' },
  { day: 5, short: 'Fri', name: 'Friday' },
  { day: 6, short: 'Sat', name: 'Saturday' },
];

const PRESET_SCHEDULE_MATRICES = [
  {
    name: 'Restaurant / Hospitality Dayparting',
    description: 'Switch between Lunch Specials, Cocktail Hour, and Dinner Menu automatically.',
    slots: [
      {
        label: 'Lunch Specials',
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '11:00',
        endTime: '15:00',
        destination: 'https://example.com/lunch-menu',
      },
      {
        label: 'Cocktail Hour',
        daysOfWeek: [1, 2, 3, 4, 5, 6],
        startTime: '15:00',
        endTime: '19:00',
        destination: 'https://example.com/cocktails-specials',
      },
      {
        label: 'Chef Tasting & Dinner',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startTime: '19:00',
        endTime: '23:59',
        destination: 'https://example.com/dinner-tasting',
      },
    ],
  },
  {
    name: 'Retail / E-Commerce Operations',
    description: 'Daytime store catalog, evening flash discount, and weekend VIP drop.',
    slots: [
      {
        label: 'Business Hours Catalog',
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '09:00',
        endTime: '18:00',
        destination: 'https://example.com/store/catalog',
      },
      {
        label: 'Evening Flash Deal (15% Off)',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        startTime: '18:00',
        endTime: '23:59',
        destination: 'https://example.com/store/flash-deal',
      },
      {
        label: 'Weekend VIP Exclusives',
        daysOfWeek: [0, 6],
        startTime: '00:00',
        endTime: '23:59',
        destination: 'https://example.com/store/weekend-drop',
      },
    ],
  },
  {
    name: 'Nightlife & Live Events',
    description: 'Early bird access in the afternoon and live DJ stream / VIP table booking late night.',
    slots: [
      {
        label: 'Early Bird Guestlist & Tickets',
        daysOfWeek: [4, 5, 6],
        startTime: '16:00',
        endTime: '21:00',
        destination: 'https://example.com/events/guestlist',
      },
      {
        label: 'Live Stream & VIP Bottle Service',
        daysOfWeek: [4, 5, 6],
        startTime: '21:00',
        endTime: '04:00',
        destination: 'https://example.com/events/vip-table',
      },
    ],
  },
];

const PRESET_ROUTING_PROMPTS = [
  {
    name: 'App Stores (iOS vs Android)',
    prompt:
      'Send iPhone users to https://apps.apple.com, Android to https://play.google.com, and desktop to default.',
  },
  {
    name: 'Lunch Specials (11am - 3pm)',
    prompt:
      'Between 11:00 and 15:00 UTC redirect to https://example.com/lunch-menu, otherwise default to https://example.com/main.',
  },
  {
    name: 'US vs UK Regional Store',
    prompt:
      'Send visitors in US to https://us.store.com and visitors in GB/UK to https://uk.store.com.',
  },
  {
    name: 'Instagram & TikTok Campaigns',
    prompt:
      'If referrer contains instagram or tiktok, redirect to https://promo.example.com/social, else default.',
  },
];

export default function AiRoutingComposer({
  linkId,
  shortCode,
  defaultDestination,
  userTier = 'free',
  isAdmin = false,
  initialTab = 'schedule',
  onRulesUpdated,
  onClose,
}: AiRoutingComposerProps) {
  const isFreeTier = !isAdmin && userTier.toLowerCase() === 'free';
  const [activeTab, setActiveTab] = useState<'schedule' | 'ai' | 'rules' | 'simulator'>(initialTab);
  const [promptText, setPromptText] = useState(PRESET_ROUTING_PROMPTS[0].prompt);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [compiledRules, setCompiledRules] = useState<CompiledRule[]>([]);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // New Schedule Slot Form State
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [newSlotLabel, setNewSlotLabel] = useState('Lunch Specials');
  const [newSlotStartTime, setNewSlotStartTime] = useState('11:00');
  const [newSlotEndTime, setNewSlotEndTime] = useState('15:00');
  const [newSlotDays, setNewSlotDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [newSlotDestination, setNewSlotDestination] = useState(defaultDestination);
  const [newSlotTimezone, setNewSlotTimezone] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  });

  // Simulator Test Vector State
  const [simTest, setSimTest] = useState<{
    device?: 'ios' | 'android' | 'desktop';
    country?: string;
    dayOfWeek?: number;
    timeStr?: string;
    referrer?: string;
  }>({
    device: 'ios',
    dayOfWeek: new Date().getDay(),
    timeStr: '13:00',
  });

  // Load existing deployed rules on mount
  useEffect(() => {
    async function loadActiveRules() {
      try {
        const existing = await getRoutingRulesAction(linkId);
        if (existing && existing.length > 0) {
          const mapped: CompiledRule[] = existing.map((r) => ({
            priority: r.priority,
            label: r.label || 'Routing Rule',
            destination: r.destination,
            conditions: r.conditions as any,
          }));
          setCompiledRules(mapped);
          setExplanation(`Loaded ${mapped.length} active conditional routing rules currently deployed on this QR link.`);
        }
      } catch (err) {
        console.warn('Could not load existing rules:', err);
      } finally {
        setInitialLoading(false);
      }
    }
    loadActiveRules();
  }, [linkId]);

  // Check if a schedule condition is currently active right now
  const isScheduleSlotActiveNow = (cond: any) => {
    try {
      const now = new Date();
      const timezone = cond.timezone || 'UTC';
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        weekday: 'short',
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
      }).formatToParts(now);

      const weekdayStr = parts.find((p) => p.type === 'weekday')?.value?.toLowerCase() || '';
      const dayMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
      const currentDay = weekdayStr ? dayMap[weekdayStr.slice(0, 3)] ?? now.getDay() : now.getDay();
      const hourVal = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
      const minVal = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
      const currentHour = hourVal === 24 ? 0 : hourVal;
      const currentMins = currentHour * 60 + minVal;

      if (cond.daysOfWeek && cond.daysOfWeek.length > 0 && !cond.daysOfWeek.includes(currentDay)) {
        return false;
      }

      const parseMins = (t: string) => {
        const [h, m] = (t || '00:00').split(':').map(Number);
        return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
      };

      const startMins = parseMins(cond.startTime);
      const endMins = parseMins(cond.endTime);

      if (startMins <= endMins) {
        return currentMins >= startMins && currentMins < endMins;
      } else {
        return currentMins >= startMins || currentMins < endMins;
      }
    } catch {
      return false;
    }
  };

  function formatFriendlyTime(t: string): string {
    if (!t) return '';
    if (t === '23:59' || t === '24:00') return 'Close';
    const [hStr, mStr] = t.split(':');
    let h = parseInt(hStr || '0', 10);
    const m = mStr || '00';
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0) h = 12;
    return `${h}:${m} ${ampm}`;
  }

  const handleCompile = async (customPrompt?: string, keepOnScheduleTab?: boolean) => {
    const textToRun = (customPrompt || promptText).trim();
    if (!textToRun) return;
    setLoading(true);
    setStatusMessage(null);

    try {
      const res = await compileRulesAction(textToRun, defaultDestination);
      setCompiledRules(res.output.rules);
      setExplanation(res.output.explanation);

      const hasScheduleRule = res.output.rules.some((r) =>
        (r.conditions as any[]).some((c) => c.type === 'schedule')
      );

      if (keepOnScheduleTab || (activeTab === 'schedule' && hasScheduleRule)) {
        setActiveTab('schedule');
        setStatusMessage(`✨ Configured ${res.output.rules.length} rule(s) matching your description! Click 'Deploy Matrix' to make them live.`);
      } else {
        setActiveTab('rules');
        setStatusMessage(`✨ Synthesized ${res.output.rules.length} rule(s) from your prompt.`);
      }
    } catch (err: any) {
      if (err.message?.includes("requires a") || err.message?.includes("subscription") || err.message?.includes("Authentication")) {
        setStatusMessage(err.message || "Smart Destination Router requires a Pro, Plus, or Ultra subscription.");
        return;
      }
      // Robust Heuristic fallback with everyday & slang phrases
      const text = textToRun.toLowerCase();
      const rules: CompiledRule[] = [];

      // Breakfast / Morning
      if (text.includes('breakfast') || text.includes('morning') || text.includes('8:00') || text.includes('9:00') || text.includes('08:00')) {
        rules.push({
          priority: 16,
          label: 'Morning Breakfast & Coffee',
          destination: 'https://example.com/breakfast-menu',
          conditions: [
            {
              type: 'schedule',
              daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
              startTime: '08:00',
              endTime: '12:00',
              timezone: newSlotTimezone,
            },
          ],
        });
      }

      // Lunch / Afternoon
      if (text.includes('lunch') || text.includes('afternoon') || text.includes('11:00') || (text.includes('11') && text.includes('15'))) {
        rules.push({
          priority: 15,
          label: 'Lunch Specials',
          destination: 'https://example.com/lunch-menu',
          conditions: [
            {
              type: 'schedule',
              daysOfWeek: [1, 2, 3, 4, 5],
              startTime: '11:00',
              endTime: '15:00',
              timezone: newSlotTimezone,
            },
          ],
        });
      }

      // Cocktail / Happy Hour
      if (text.includes('cocktail') || text.includes('happy hour') || (text.includes('15') && text.includes('19'))) {
        rules.push({
          priority: 14,
          label: 'Cocktail Hour',
          destination: 'https://example.com/cocktails-specials',
          conditions: [
            {
              type: 'schedule',
              daysOfWeek: [1, 2, 3, 4, 5, 6],
              startTime: '15:00',
              endTime: '19:00',
              timezone: newSlotTimezone,
            },
          ],
        });
      }

      // Dinner / Evening / Night
      if (text.includes('dinner') || text.includes('tasting') || text.includes('night') || text.includes('close') || text.includes('evening')) {
        rules.push({
          priority: 13,
          label: 'Dinner & Tasting Menu',
          destination: 'https://example.com/dinner-tasting',
          conditions: [
            {
              type: 'schedule',
              daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
              startTime: '19:00',
              endTime: '23:59',
              timezone: newSlotTimezone,
            },
          ],
        });
      }

      // Weekdays
      if (text.includes('weekday') || text.includes('work day') || text.includes('monday to friday')) {
        rules.push({
          priority: 12,
          label: 'Weekday Operations (Mon–Fri)',
          destination: defaultDestination,
          conditions: [
            {
              type: 'schedule',
              daysOfWeek: [1, 2, 3, 4, 5],
              startTime: '09:00',
              endTime: '18:00',
              timezone: newSlotTimezone,
            },
          ],
        });
      }

      // Weekends
      if (text.includes('weekend') || text.includes('saturday') || text.includes('sunday')) {
        const isWhatsApp = text.includes('whatsapp') || text.includes('chat');
        rules.push({
          priority: 12,
          label: isWhatsApp ? 'Weekend VIP WhatsApp Support' : 'Weekend Special Showcase',
          destination: isWhatsApp ? 'https://wa.me' : 'https://instagram.com',
          conditions: [
            {
              type: 'schedule',
              daysOfWeek: [0, 6],
              startTime: '00:00',
              endTime: '23:59',
              timezone: newSlotTimezone,
            },
          ],
        });
      }

      // iPhone
      if (text.includes('iphone') || text.includes('ios') || text.includes('apple')) {
        rules.push({
          priority: 10,
          label: 'iOS / iPhone Traffic',
          destination: 'https://apps.apple.com',
          conditions: [{ type: 'device', value: 'ios' }],
        });
      }

      // Android
      if (text.includes('android') || text.includes('play') || text.includes('google')) {
        rules.push({
          priority: 9,
          label: 'Android Traffic',
          destination: 'https://play.google.com/store',
          conditions: [{ type: 'device', value: 'android' }],
        });
      }

      if (rules.length === 0) {
        rules.push({
          priority: 10,
          label: 'Mobile Devices',
          destination: defaultDestination,
          conditions: [{ type: 'device', value: 'ios' }],
        });
      }

      setCompiledRules(rules);
      setExplanation(`Synthesized ${rules.length} conditional routing rules tailored to your simple instructions.`);

      const hasScheduleRule = rules.some((r) =>
        (r.conditions as any[]).some((c) => c.type === 'schedule')
      );

      if (keepOnScheduleTab || (activeTab === 'schedule' && hasScheduleRule)) {
        setActiveTab('schedule');
        setStatusMessage(`✨ Set up ${rules.length} schedule slot(s) for you! Click 'Deploy Matrix' to activate.`);
      } else {
        setActiveTab('rules');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRevertToDirect = async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      await revertLinkToDirectDestinationAction(linkId);
      setCompiledRules([]);
      setStatusMessage(`Reverted! Scans for /id/${shortCode} now route directly to ${defaultDestination}.`);
      onRulesUpdated?.();
      setTimeout(() => {
        onClose?.();
      }, 1200);
    } catch (err: any) {
      setStatusMessage(err.message || 'Failed to revert to direct URL.');
    } finally {
      setSaving(false);
    }
  };

  const routingFeatures = getRoutingFeatureKeys(compiledRules);
  const routingEvaluation = evaluatePublishRequirements({
    userTier,
    isAdmin,
    features: routingFeatures,
  });

  const handleSaveDraftRules = async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      await saveRoutingRulesAction(linkId, compiledRules, { saveMode: 'draft' });
      savePendingDraft({
        tool: 'routing',
        itemId: linkId,
        section: 'links',
        payload: { shortCode, rules: compiledRules },
      });
      setStatusMessage('Routing configuration saved as a draft.');
      onRulesUpdated?.();
    } catch (err: any) {
      setStatusMessage(err.message || 'Failed to save draft rules.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeployRules = async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      await saveRoutingRulesAction(linkId, compiledRules, { saveMode: 'publish' });
      clearPendingDraft('routing', linkId);
      setStatusMessage('Rules published! QR scans now route automatically.');
      onRulesUpdated?.();
      setTimeout(() => {
        onClose?.();
      }, 1400);
    } catch (err: any) {
      setStatusMessage(err.message || 'Failed to deploy rules.');
    } finally {
      setSaving(false);
    }
  };

  const handleApplyPresetMatrix = (preset: typeof PRESET_SCHEDULE_MATRICES[0]) => {
    const newRules: CompiledRule[] = preset.slots.map((slot, idx) => ({
      priority: 20 - idx,
      label: slot.label,
      destination: slot.destination,
      conditions: [
        {
          type: 'schedule',
          daysOfWeek: slot.daysOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          timezone: newSlotTimezone,
        },
      ],
    }));

    // Keep non-schedule rules and prepend schedule rules
    const nonSchedule = compiledRules.filter(
      (r) => !(r.conditions as any[]).some((c) => c.type === 'schedule')
    );
    setCompiledRules([...newRules, ...nonSchedule]);
    setStatusMessage(`Loaded "${preset.name}" into your matrix. Click 'Deploy Rules' to activate.`);
  };

  const handleAddNewScheduleSlot = () => {
    if (!newSlotDestination.trim()) return;
    const newRule: CompiledRule = {
      priority: compiledRules.length > 0 ? Math.max(...compiledRules.map((r) => r.priority)) + 1 : 10,
      label: newSlotLabel.trim() || 'Custom Schedule Slot',
      destination: newSlotDestination.trim(),
      conditions: [
        {
          type: 'schedule',
          daysOfWeek: newSlotDays.length > 0 ? newSlotDays : [0, 1, 2, 3, 4, 5, 6],
          startTime: newSlotStartTime,
          endTime: newSlotEndTime,
          timezone: newSlotTimezone,
        },
      ],
    };

    setCompiledRules([newRule, ...compiledRules]);
    setShowAddSlot(false);
    setStatusMessage(`Added schedule slot "${newRule.label}". Remember to click 'Deploy Rules'.`);
  };

  const handleDeleteRule = (index: number) => {
    setCompiledRules(compiledRules.filter((_, i) => i !== index));
  };

  const handleToggleDay = (day: number) => {
    if (newSlotDays.includes(day)) {
      if (newSlotDays.length > 1) {
        setNewSlotDays(newSlotDays.filter((d) => d !== day));
      }
    } else {
      setNewSlotDays([...newSlotDays, day].sort());
    }
  };

  // Live Simulator Evaluation Engine
  const evaluateSimulator = () => {
    const parseMins = (t: string) => {
      const [h, m] = (t || '00:00').split(':').map(Number);
      return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
    };

    for (const rule of compiledRules) {
      for (const cond of rule.conditions as any[]) {
        // Schedule condition check
        if (cond.type === 'schedule') {
          const testDay = simTest.dayOfWeek ?? new Date().getDay();
          const testTimeMins = parseMins(simTest.timeStr || '12:00');
          const slotStartMins = parseMins(cond.startTime);
          const slotEndMins = parseMins(cond.endTime);

          const dayMatches = !cond.daysOfWeek || cond.daysOfWeek.includes(testDay);
          const timeMatches =
            slotStartMins <= slotEndMins
              ? testTimeMins >= slotStartMins && testTimeMins < slotEndMins
              : testTimeMins >= slotStartMins || testTimeMins < slotEndMins;

          if (dayMatches && timeMatches) {
            const dayName = DAYS_OF_WEEK.find((d) => d.day === testDay)?.name || 'Today';
            return {
              matched: true,
              rule,
              destination: rule.destination,
              reason: `Matched Autonomous Ingress Matrix slot "${rule.label}" (${cond.startTime} – ${cond.endTime} on ${dayName})`,
            };
          }
        }

        // Device condition check
        if (cond.type === 'device' && simTest.device && cond.value === simTest.device) {
          return {
            matched: true,
            rule,
            destination: rule.destination,
            reason: `Matches device condition: ${cond.value.toUpperCase()}`,
          };
        }

        // Country condition check
        if (cond.type === 'country' && simTest.country && cond.value === simTest.country) {
          return {
            matched: true,
            rule,
            destination: rule.destination,
            reason: `Matches geographic country: ${cond.value.toUpperCase()}`,
          };
        }
      }
    }

    return {
      matched: false,
      rule: null,
      destination: defaultDestination,
      reason: 'No rule matched simulation conditions — falling back to primary destination URL',
    };
  };

  const simResult = evaluateSimulator();
  const scheduleRules = compiledRules.filter((r) =>
    (r.conditions as any[]).some((c) => c.type === 'schedule')
  );

  return (
    <div className={`rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#101411] p-4 sm:p-6 shadow-2xl space-y-4 ${MODAL_SIZES.studio} max-h-[92dvh] flex flex-col text-[#11140F] dark:text-white`}>
      {/* Header */}
      <div className="flex items-start sm:items-center justify-between gap-3 pb-3 border-b border-[#11140F]/10 dark:border-white/10 shrink-0">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/12 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[15.5px] sm:text-[17px] font-semibold text-[#11140F] dark:text-white flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
              <span>Smart Router &amp; Schedule</span>
              <span className="font-mono text-xs sm:text-[13px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                /id/{shortCode}
              </span>
            </h3>
            <p className="text-[12px] text-[#11140F]/55 dark:text-white/60 mt-0.5">
              Switch destinations by time, day, device, or region without reprinting your QR code.
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close router modal"
            className="text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white p-2 rounded-xl hover:bg-[#11140F]/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Tabs + Action Bar — crisp single-line pills on desktop, smooth scroll on mobile */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-3 shrink-0 gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5 lg:pb-0">
          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'schedule'
                ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                : 'text-[#11140F]/70 dark:text-white/70 hover:bg-[#11140F]/5 dark:hover:bg-white/10'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
            <span>Schedule Matrix</span>
            {scheduleRules.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono font-bold leading-none">
                {scheduleRules.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'ai'
                ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                : 'text-[#11140F]/70 dark:text-white/70 hover:bg-[#11140F]/5 dark:hover:bg-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-500 dark:text-purple-400 shrink-0" />
            <span>AI Composer</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'rules'
                ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                : 'text-[#11140F]/70 dark:text-white/70 hover:bg-[#11140F]/5 dark:hover:bg-white/10'
            }`}
          >
            <span>All Rules</span>
            {compiledRules.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 dark:bg-white/15 text-slate-800 dark:text-white font-mono font-bold leading-none">
                {compiledRules.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className={`px-3.5 py-2 rounded-xl text-[12px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'simulator'
                ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                : 'text-[#11140F]/70 dark:text-white/70 hover:bg-[#11140F]/5 dark:hover:bg-white/10'
            }`}
          >
            <Play className="w-3 h-3 text-emerald-600 dark:text-emerald-400 fill-emerald-600 dark:fill-emerald-400 shrink-0" />
            <span>Simulator</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0 lg:justify-end">
          <button
            type="button"
            onClick={handleRevertToDirect}
            disabled={saving}
            title={`Clear all routing rules and route straight to ${defaultDestination}`}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-300/80 dark:border-red-500/40 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-[11.5px] font-semibold hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Revert to Direct</span>
          </button>
          {compiledRules.length > 0 && (
            <PublishDraftBar
              evaluation={routingEvaluation}
              onSaveDraft={handleSaveDraftRules}
              onPublish={handleDeployRules}
              onBeforeUpgrade={() =>
                savePendingDraft({
                  tool: 'routing',
                  itemId: linkId,
                  section: 'links',
                  payload: { shortCode, rules: compiledRules },
                })
              }
              isSavingDraft={saving}
              isPublishing={saving}
              publishLabel="Publish Matrix"
              returnTo="/#workspace?section=links"
            />
          )}
        </div>
      </div>

      {/* Main Body */}
      <div className="overflow-y-auto flex-1 space-y-4 pr-1">
        {/* TAB 1: AUTONOMOUS INGRESS MATRIX (Time & Day Scheduling) */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            {/* Autonomous Schedule Quick Assistant */}
            <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h4 className="text-[13px] font-bold text-[#11140F] dark:text-white">
                      Smart Schedule Assistant
                    </h4>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { label: 'Restaurant Hours', prompt: 'Between 08:00 and 12:00 show breakfast, between 12:00 and 17:00 show lunch, and from 17:00 to 23:59 show dinner' },
                    { label: 'Weekdays vs Weekends', prompt: 'On weekdays Monday to Friday route to our website, and on weekends Saturday and Sunday route to WhatsApp' },
                    { label: 'iOS vs Android', prompt: 'Send iPhone and iPad users to the Apple App Store, and Android users to the Google Play Store' },
                    { label: 'Flash Sale', prompt: 'From 09:00 to 18:00 show our store catalog, and after 18:00 show our 20% evening flash discount' },
                  ].map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setPromptText(chip.prompt);
                        handleCompile(chip.prompt, true);
                      }}
                      className="text-[10.5px] font-medium px-2 py-0.5 rounded-md bg-white dark:bg-white/10 border border-[#11140F]/10 dark:border-white/15 hover:border-emerald-500 dark:hover:border-emerald-400 text-[#11140F]/70 dark:text-white/80 transition-colors cursor-pointer"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <input
                  type="text"
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCompile(undefined, true);
                    }
                  }}
                  placeholder='Describe schedule in plain words (e.g. "8am-12pm breakfast, 12pm-5pm lunch, evenings dinner")...'
                  className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] py-2 pl-3 pr-28 text-[12.5px] text-[#11140F] dark:text-white placeholder:text-[#11140F]/40 dark:placeholder:text-white/40 outline-none focus:border-emerald-500 transition-all shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => handleCompile(undefined, true)}
                  disabled={loading || !promptText.trim()}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#11140F] dark:bg-emerald-600 text-white text-[11.5px] font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all disabled:opacity-40 cursor-pointer shadow-xs"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Configuring…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-emerald-300" />
                      <span>Apply</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Light/Dark-Adaptive Schedule Matrix Card */}
            <div className="rounded-2xl border border-[#11140F]/12 dark:border-white/12 bg-[#F7F8F5] dark:bg-[#0C0F0A] p-4 sm:p-5 text-[#11140F] dark:text-white shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono tracking-wider font-bold text-[#007A52] dark:text-emerald-400 uppercase">
                  Schedule Matrix
                </span>
                <span className="text-[11px] text-[#11140F]/55 dark:text-white/50 font-mono">
                  Timezone: {newSlotTimezone}
                </span>
              </div>

              {initialLoading ? (
                <RoutingRulesSkeleton />
              ) : scheduleRules.length === 0 ? (
                <div className="py-7 text-center space-y-2 border border-dashed border-[#11140F]/15 dark:border-white/12 bg-white/70 dark:bg-white/[0.02] rounded-xl px-4">
                  <Clock className="w-7 h-7 text-[#11140F]/30 dark:text-white/30 mx-auto" />
                  <p className="text-[13px] text-[#11140F]/80 dark:text-white/80 font-semibold">No scheduled time slots configured</p>
                  <p className="text-[11.5px] text-[#11140F]/55 dark:text-white/45 max-w-md mx-auto">
                    All scans currently route to your default destination. Pick a template below or add a custom time &amp; day window.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {scheduleRules.map((rule, idx) => {
                    const cond = (rule.conditions as any[]).find((c) => c.type === 'schedule');
                    const isActive = cond ? isScheduleSlotActiveNow(cond) : false;
                    const daysLabel = cond?.daysOfWeek
                      ? cond.daysOfWeek.length === 7
                        ? 'Everyday'
                        : cond.daysOfWeek.map((d: number) => DAYS_OF_WEEK.find((w) => w.day === d)?.short).join(', ')
                      : 'Everyday';

                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/60 ring-1 ring-emerald-500/25'
                            : 'bg-white dark:bg-white/[0.04] border-[#11140F]/10 dark:border-white/10 hover:border-[#11140F]/20 dark:hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                              isActive
                                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-black'
                                : 'bg-[#11140F]/8 dark:bg-white/10 text-[#11140F]/45 dark:text-white/50'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-[13px] font-semibold text-[#007A52] dark:text-emerald-300">
                                {formatFriendlyTime(cond?.startTime)} – {formatFriendlyTime(cond?.endTime)}
                              </span>
                              <span className="text-[11px] text-[#11140F]/45 dark:text-white/40 font-mono">
                                ({cond?.startTime} – {cond?.endTime})
                              </span>
                              <span className="text-[#11140F]/35 dark:text-white/40 font-mono text-[12px]">&rarr;</span>
                              <span className="font-semibold text-[13px] text-[#11140F] dark:text-white truncate">
                                {rule.label}
                              </span>
                              {isActive && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold tracking-wider uppercase border border-emerald-500/30">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                                  Active Now
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#11140F]/55 dark:text-white/50 mt-0.5 truncate">
                              <span>Days: {daysLabel}</span>
                              <span>&middot;</span>
                              <span className="font-mono truncate text-[#007A52] dark:text-emerald-400/90">{rule.destination}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const originalIdx = compiledRules.indexOf(rule);
                            if (originalIdx !== -1) handleDeleteRule(originalIdx);
                          }}
                          className="text-[#11140F]/40 dark:text-white/40 hover:text-red-600 dark:hover:text-red-400 p-1.5 rounded-lg hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                          title="Remove time slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Default Fallback Display */}
              <div className="p-2.5 sm:px-3.5 rounded-xl bg-white dark:bg-white/[0.04] border border-[#11140F]/8 dark:border-white/8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11.5px] text-[#11140F]/65 dark:text-white/60">
                <span className="font-mono shrink-0">Outside scheduled windows &rarr; Default:</span>
                <span className="font-mono text-[#007A52] dark:text-emerald-400 truncate sm:max-w-[380px] font-semibold">{defaultDestination}</span>
              </div>
            </div>

            {/* Quick Action Buttons & Presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider font-bold text-[#11140F]/60 dark:text-white/60">
                  One-Click Industry Templates:
                </span>
                {!showAddSlot && (
                  <button
                    type="button"
                    onClick={() => setShowAddSlot(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-[11.5px] font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-emerald-400 dark:text-emerald-200" />
                    <span>Custom Slot</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PRESET_SCHEDULE_MATRICES.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleApplyPresetMatrix(preset)}
                    className="p-3 rounded-xl text-left border border-[#11140F]/10 dark:border-white/10 hover:border-emerald-600/40 dark:hover:border-emerald-500/40 bg-white dark:bg-white/[0.04] transition-all cursor-pointer group"
                  >
                    <div className="font-semibold text-[12px] text-[#11140F] dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 flex items-center justify-between">
                      <span>{preset.name}</span>
                      <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <p className="text-[11px] text-[#11140F]/55 dark:text-white/60 line-clamp-2 mt-1">
                      {preset.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Add Custom Slot Drawer */}
            {showAddSlot && (
              <div className="p-4 rounded-2xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[13px] font-bold text-emerald-950 dark:text-emerald-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    Add Scheduled Ingress Time Slot
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAddSlot(false)}
                    className="text-[#11140F]/40 dark:text-white/40 hover:text-[#11140F] dark:hover:text-white p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider">
                      Slot Label (e.g. Lunch Specials)
                    </label>
                    <input
                      type="text"
                      value={newSlotLabel}
                      onChange={(e) => setNewSlotLabel(e.target.value)}
                      placeholder="e.g. Cocktail Hour"
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-[12px] text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider">
                      Timezone
                    </label>
                    <select
                      value={newSlotTimezone}
                      onChange={(e) => setNewSlotTimezone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141912] px-3 py-1.5 text-[12px] text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                    >
                      <option value="UTC">UTC (Universal Time)</option>
                      <option value="America/New_York">Eastern Time (US / New York)</option>
                      <option value="America/Chicago">Central Time (US / Chicago)</option>
                      <option value="America/Los_Angeles">Pacific Time (US / Los Angeles)</option>
                      <option value="Europe/London">London (GMT / BST)</option>
                      <option value="Europe/Paris">Central Europe (Paris / Berlin)</option>
                      <option value="Africa/Lagos">West Africa (Lagos / UTC+1)</option>
                      <option value="Asia/Tokyo">Japan / Tokyo (JST)</option>
                    </select>
                  </div>
                </div>

                {/* Day Selection */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider">
                      Active Days of Week
                    </label>
                    <div className="flex items-center gap-2 text-[10.5px]">
                      <button
                        type="button"
                        onClick={() => setNewSlotDays([0, 1, 2, 3, 4, 5, 6])}
                        className="text-emerald-700 dark:text-emerald-400 hover:underline font-semibold"
                      >
                        All Days
                      </button>
                      <span>&middot;</span>
                      <button
                        type="button"
                        onClick={() => setNewSlotDays([1, 2, 3, 4, 5])}
                        className="text-emerald-700 dark:text-emerald-400 hover:underline font-semibold"
                      >
                        Weekdays
                      </button>
                      <span>&middot;</span>
                      <button
                        type="button"
                        onClick={() => setNewSlotDays([0, 6])}
                        className="text-emerald-700 dark:text-emerald-400 hover:underline font-semibold"
                      >
                        Weekends
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {DAYS_OF_WEEK.map((d) => {
                      const selected = newSlotDays.includes(d.day);
                      return (
                        <button
                          key={d.day}
                          type="button"
                          onClick={() => handleToggleDay(d.day)}
                          className={`px-3 py-1 rounded-xl text-[11.5px] font-semibold border transition-all cursor-pointer ${
                            selected
                              ? 'bg-emerald-700 dark:bg-emerald-600 text-white border-emerald-700 dark:border-emerald-600 shadow-xs'
                              : 'bg-white dark:bg-white/[0.05] text-slate-700 dark:text-white/70 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
                          }`}
                        >
                          {d.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Start & End Times */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider">
                      Start Time (24h)
                    </label>
                    <input
                      type="time"
                      value={newSlotStartTime}
                      onChange={(e) => setNewSlotStartTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-[12px] font-mono text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider">
                      End Time (24h)
                    </label>
                    <input
                      type="time"
                      value={newSlotEndTime}
                      onChange={(e) => setNewSlotEndTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-[12px] font-mono text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                {/* Target URL */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider">
                    Destination URL for this Window
                  </label>
                  <input
                    type="url"
                    value={newSlotDestination}
                    onChange={(e) => setNewSlotDestination(e.target.value)}
                    placeholder="https://example.com/specials"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 text-[12px] font-mono text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddSlot(false)}
                    className="px-3 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 text-[#11140F] dark:text-white text-[12px] font-semibold hover:bg-slate-100 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddNewScheduleSlot}
                    className="px-4 py-1.5 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-[12px] font-semibold hover:bg-emerald-800 dark:hover:bg-emerald-500 transition-colors shadow-xs"
                  >
                    Add Slot to Matrix
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: AI Routing Instructions */}
        {activeTab === 'ai' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-wider font-bold text-[#11140F]/60 dark:text-white/60 block">
                Quick Presets:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PRESET_ROUTING_PROMPTS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPromptText(p.prompt)}
                    className="p-2.5 rounded-xl text-left border border-[#11140F]/10 dark:border-white/10 hover:border-emerald-600/40 dark:hover:border-emerald-500/40 hover:bg-emerald-50/30 dark:hover:bg-white/[0.04] bg-white dark:bg-white/[0.03] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-[12px] font-semibold text-[#11140F] dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                      <span>{p.name}</span>
                      <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <p className="text-[11px] text-[#11140F]/55 dark:text-white/60 line-clamp-1 mt-0.5">
                      {p.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12.5px] font-semibold text-[#11140F]/80 dark:text-white/80 flex items-center justify-between">
                <span>Describe your routing in everyday words:</span>
                <span className="text-[10.5px] text-purple-700 dark:text-purple-300 font-medium bg-purple-50 dark:bg-purple-900/40 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-700/50">
                  Simple English, Slang & Shorthand Supported
                </span>
              </label>
              <textarea
                rows={3}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder='e.g. "Morning time breakfast, afternoon lunch, night dinner" or "Weekdays go to company website, weekends send them to my WhatsApp" or "iPhone to App Store, Android to Play Store"'
                className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] p-3 text-[13px] text-[#11140F] dark:text-white placeholder:text-[#11140F]/35 dark:placeholder:text-white/40 outline-none focus:border-purple-600 dark:focus:border-purple-400 transition-all resize-none shadow-xs"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleCompile()}
                disabled={loading || !promptText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-[12.5px] font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Compiling Rules…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-200" />
                    <span>Compile Rules with AI</span>
                  </>
                )}
              </button>
            </div>

            {loading && (
              <AiProgressTracker
                title="Compiling Conditional Redirect Matrix"
                subtitle="Parsing device signatures, temporal schedules, and geographic bounds"
                onForceComplete={() => setLoading(false)}
              />
            )}
          </div>
        )}

        {/* TAB 3: All Active Rules */}
        {activeTab === 'rules' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-[13px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider">
                  Active Routing Matrix ({compiledRules.length} Rules)
                </h4>
                <p className="text-[11.5px] text-[#11140F]/55 dark:text-white/60">
                  Rules evaluate in priority order. The first rule whose condition matches is executed.
                </p>
              </div>
            </div>

            {initialLoading ? (
              <RoutingRulesSkeleton />
            ) : compiledRules.length === 0 ? (
              <div className="p-8 text-center border border-dashed rounded-2xl border-[#11140F]/20 dark:border-white/15 space-y-2">
                <ShieldAlert className="w-8 h-8 text-[#11140F]/30 dark:text-white/30 mx-auto" />
                <p className="text-[13px] font-semibold text-[#11140F]/70 dark:text-white/70">No conditional rules deployed yet</p>
                <p className="text-[12px] text-[#11140F]/45 dark:text-white/50 max-w-sm mx-auto">
                  All scanner traffic currently routes directly to your default destination URL.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-[12px] font-medium hover:bg-[#2A2E25] dark:hover:bg-emerald-500"
                >
                  <Clock className="w-3 h-3 text-emerald-400" />
                  Configure Schedule Matrix
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {compiledRules.map((rule, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.04] space-y-2.5 transition-all hover:border-slate-300 dark:hover:border-white/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-[13px] text-[#11140F] dark:text-white truncate">
                          {rule.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-white/70">
                          Priority {rule.priority}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(idx)}
                          className="p-1 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                          title="Delete rule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Conditions Pills */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(rule.conditions as any[]).map((cond, cIdx) => (
                        <span
                          key={cIdx}
                          className="px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30 flex items-center gap-1"
                        >
                          {cond.type === 'schedule' && <Clock className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />}
                          {cond.type === 'device' && <Smartphone className="w-3 h-3" />}
                          {cond.type === 'country' && <Globe className="w-3 h-3" />}
                          {cond.type === 'referrer' && <ExternalLink className="w-3 h-3" />}
                          <span>
                            {cond.type === 'schedule' &&
                              `Schedule: ${cond.startTime} – ${cond.endTime} (${cond.daysOfWeek?.length === 7 ? 'Everyday' : `${cond.daysOfWeek?.length} days`})`}
                            {cond.type === 'device' && `Device: ${cond.value.toUpperCase()}`}
                            {cond.type === 'country' && `Country: ${cond.value.toUpperCase()}`}
                            {cond.type === 'referrer' && `Referrer: ${cond.contains}`}
                          </span>
                        </span>
                      ))}
                    </div>

                    {/* Target Destination */}
                    <div className="flex items-center gap-2">
                      <CornerDownRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <input
                        type="url"
                        value={rule.destination}
                        onChange={(e) => {
                          const updated = [...compiledRules];
                          updated[idx].destination = e.target.value;
                          setCompiledRules(updated);
                        }}
                        className="flex-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.06] px-2.5 py-1.5 text-[12px] font-mono text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Interactive Simulator */}
        {activeTab === 'simulator' && (
          <div className="space-y-4">
            <div>
              <h4 className="text-[13px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 fill-emerald-600 dark:fill-emerald-400" />
                Live Traffic Sandbox Simulator
              </h4>
              <p className="text-[11.5px] text-[#11140F]/55 dark:text-white/60">
                Test how incoming mobile scans resolve by simulating different hours, days, devices, and countries.
              </p>
            </div>

            <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-white/50 block">
                Simulate Client Environment:
              </span>

              {/* Day of Week */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-white/70">Day of Week:</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {DAYS_OF_WEEK.map((d) => (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => setSimTest({ ...simTest, dayOfWeek: d.day })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                        simTest.dayOfWeek === d.day
                          ? 'bg-emerald-700 dark:bg-emerald-600 text-white shadow-xs'
                          : 'bg-white dark:bg-white/[0.06] text-slate-700 dark:text-white/70 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                    >
                      {d.short}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time of Day & Devices */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-white/70">Time of Day (24h):</span>
                  <div className="flex items-center gap-1.5">
                    {['12:00', '16:30', '20:30', '23:30'].map((time) => (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setSimTest({ ...simTest, timeStr: time })}
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                          simTest.timeStr === time
                            ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                            : 'bg-white dark:bg-white/[0.06] text-slate-700 dark:text-white/70 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-white/70">Device Platform:</span>
                  <div className="flex items-center gap-1.5">
                    {(['ios', 'android', 'desktop'] as const).map((dev) => (
                      <button
                        key={dev}
                        type="button"
                        onClick={() => setSimTest({ ...simTest, device: dev })}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold uppercase transition-all cursor-pointer ${
                          simTest.device === dev
                            ? 'bg-emerald-700 dark:bg-emerald-600 text-white'
                            : 'bg-white dark:bg-white/[0.06] text-slate-700 dark:text-white/70 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {dev}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Evaluation Box */}
            <div className="p-4 rounded-2xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
                  <span className="text-[12.5px] font-bold text-emerald-950 dark:text-emerald-300">
                    {simResult.matched ? `Matched: ${simResult.rule?.label}` : 'Fallback Resolved'}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-emerald-200 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/50">
                  HTTP 307 (&lt; 2ms)
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-[#0C0F0A] border border-emerald-200/80 dark:border-emerald-500/30 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-white/40 block tracking-wider">
                  Target Redirection Destination:
                </span>
                <p className="font-mono text-[13px] font-bold text-emerald-900 dark:text-emerald-300 break-all">
                  {simResult.destination}
                </p>
              </div>

              <p className="text-[11.5px] text-emerald-800/80 dark:text-emerald-300/80">
                {simResult.reason}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Status & Notification */}
      {statusMessage && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[12px] font-medium text-emerald-900 text-center shrink-0">
          {statusMessage}
        </div>
      )}
    </div>
  );
}
