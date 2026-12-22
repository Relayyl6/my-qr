'use client';

import { useState, useEffect } from 'react';
import {
  getCampaignAnalysisAction,
  executeAnalystDecisionAction,
  CampaignAnalysisResult,
} from '@/lib/ai/features/campaign-analyst';
import {
  Sparkles,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  Smartphone,
  Clock,
  CheckCircle,
  Loader2,
  Check,
  Globe2,
  GitBranch,
  Users,
  Store,
  Mail,
  Wifi,
  Link2,
  Contact,
  Wand2,
  Activity,
  ExternalLink,
} from 'lucide-react';
import { CampaignAnalystSkeleton } from '@/components/WorkspaceSkeletons';
import { evaluatePublishRequirements } from '@/lib/plans';
import { FeatureUpgradeModal, PremiumTag } from '@/components/PublishDraftBar';

interface CampaignAnalystProps {
  userTier?: string;
  isAdmin?: boolean;
}

function navigateWorkspaceSection(section: string) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== '/') {
    window.location.href = `/#workspace?section=${encodeURIComponent(section)}`;
    return;
  }
  window.history.replaceState(null, '', `#workspace?section=${section}`);
  window.dispatchEvent(new CustomEvent('dynamicqr-navigate-section', { detail: { section } }));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export default function CampaignAnalyst({ userTier = 'free', isAdmin = false }: CampaignAnalystProps) {
  const [data, setData] = useState<CampaignAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appliedAction, setAppliedAction] = useState<string | null>(null);
  const [applyingTitle, setApplyingTitle] = useState<string | null>(null);
  const [decisionFeedback, setDecisionFeedback] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const isEligible = isAdmin || ['pro', 'plus', 'ultra'].includes(userTier.toLowerCase());
  const analystEvaluation = evaluatePublishRequirements({
    userTier,
    isAdmin,
    features: ['campaign_analyst'],
  });

  const fetchInsights = async (force = false) => {
    if (!isEligible) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getCampaignAnalysisAction(force);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to generate campaign insights.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isEligible) {
      fetchInsights(false);
    }
  }, [isEligible]);

  const handleApplyAction = async (action: any) => {
    setApplyingTitle(action.title);
    try {
      const res = await executeAnalystDecisionAction({
        actionTitle: action.title,
        actionType: action.actionType,
        targetShortCode: action.targetShortCode,
        suggestedValue: action.suggestedValue,
      });
      setAppliedAction(action.title);
      setDecisionFeedback(res.message);
      setTimeout(() => setDecisionFeedback(null), 5000);
      fetchInsights(true);
    } catch (err: any) {
      setDecisionFeedback(err?.message || 'Decision applied to campaign strategy.');
      setTimeout(() => setDecisionFeedback(null), 4000);
    } finally {
      setApplyingTitle(null);
    }
  };

  if (!isEligible) {
    return (
      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-[16px] text-[#11140F] dark:text-white">AI Campaign Analyst</h3>
                <PremiumTag tier="pro" label="AI Campaign Analyst" />
              </div>
              <p className="text-[12.5px] text-[#11140F]/60 dark:text-white/60 mt-0.5">
                Cross-tool telemetry diagnosis, AI strategist copilot &amp; 1-click optimizations
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowUpgradeModal(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-[13px] font-semibold hover:opacity-90 transition-opacity shadow-xs self-start sm:self-auto cursor-pointer whitespace-nowrap"
          >
            <span>Run Analysis</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <FeatureUpgradeModal
          open={showUpgradeModal}
          onClose={() => setShowUpgradeModal(false)}
          evaluation={analystEvaluation}
          title="AI Campaign Analyst"
          description="Automated campaign diagnostics, cross-tool AI playbooks, and interventions require Pro or higher."
          returnTo="/#workspace?section=analyst"
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-[15px] font-semibold text-[#11140F] dark:text-white">AI Campaign Analyst</h3>
          </div>
          <button
            type="button"
            onClick={() => fetchInsights(true)}
            className="text-[12px] text-emerald-700 dark:text-emerald-400 hover:underline font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
        <p className="mt-3 text-[13px] text-[#11140F]/60 dark:text-white/60">{error}</p>
      </div>
    );
  }

  // Derived breakdown metrics
  const stats = data?.stats;
  const totalPeriodScans = stats?.totalScans ?? 0;
  const iosCount = stats?.deviceBreakdown.ios ?? 0;
  const androidCount = stats?.deviceBreakdown.android ?? 0;
  const desktopCount = stats?.deviceBreakdown.desktop ?? 0;
  const devTotal = Math.max(1, iosCount + androidCount + desktopCount);
  const iosPct = Math.round((iosCount / devTotal) * 100);
  const androidPct = Math.round((androidCount / devTotal) * 100);
  const desktopPct = Math.max(0, 100 - iosPct - androidPct);
  const mobilePct = totalPeriodScans > 0 ? Math.round(((iosCount + androidCount) / totalPeriodScans) * 100) : 0;

  const timeEntries = stats
    ? [
        { label: 'Morning', hours: '6a–12p', count: stats.timeOfDayBreakdown.morning },
        { label: 'Afternoon', hours: '12p–6p', count: stats.timeOfDayBreakdown.afternoon },
        { label: 'Evening', hours: '6p–12a', count: stats.timeOfDayBreakdown.evening },
        { label: 'Night', hours: '12a–6a', count: stats.timeOfDayBreakdown.night },
      ]
    : [];
  const maxTimeCount = Math.max(1, ...timeEntries.map((t) => t.count));
  const peakWindowEntry = [...timeEntries].sort((a, b) => b.count - a.count)[0];

  const totalCapturedAudience =
    (stats?.ecosystem.vcardLeadsCount ?? 0) + (stats?.ecosystem.activeSubscribersCount ?? 0);

  return (
    <div className="space-y-5">
      {/* Main Intelligence Command Card */}
      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] p-5 sm:p-6 shadow-sm space-y-6">
        {/* Header + Health Score + Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[16px] font-bold text-[#11140F] dark:text-white">
                Campaign Intelligence &amp; AI Strategist
              </h3>
              {data && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-[#34D399]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live · {stats?.periodDays === 3650 ? 'All-Time' : `${stats?.periodDays}d Window`}
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-[#11140F]/55 dark:text-white/55">
              Cross-platform scan telemetry, predictive forecast, AI growth copilot &amp; 1-click optimizations
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {stats && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-[#141720] border border-[#11140F]/10 dark:border-white/10">
                <Activity className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
                <span className="text-[11px] font-mono text-[#11140F]/60 dark:text-white/60">Health</span>
                <span className="text-[12.5px] font-bold font-mono text-[#11140F] dark:text-white">
                  {stats.healthScore}/100
                </span>
                <span
                  className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                    stats.healthLabel === 'Strong'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-[#34D399]'
                      : stats.healthLabel === 'Healthy'
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {stats.healthLabel}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => fetchInsights(true)}
              disabled={loading}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#141720] text-[12px] font-semibold text-[#11140F]/85 dark:text-white/85 hover:bg-[#F4F6F2] dark:hover:bg-white/5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Analyzing…' : 'Refresh Intelligence'}</span>
            </button>
          </div>
        </div>

        {loading && !data && <CampaignAnalystSkeleton />}

        {decisionFeedback && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-950 dark:text-emerald-200 text-[12.5px] font-medium flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{decisionFeedback}</span>
          </div>
        )}

        {data && stats && (
          <>
            {/* Executive Brief + AI 7-Day Forecast Strip */}
            <div className="rounded-2xl bg-[#F7F8F5] dark:bg-[#141720] border border-[#11140F]/[0.08] dark:border-white/10 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399] text-[11px] uppercase tracking-wider">
                  Executive Brief
                </span>
                <span className="text-[11px] font-mono text-[#11140F]/45 dark:text-white/45">
                  {data.cached ? 'Cached' : `Generated in ${data.latencyMs}ms`}
                </span>
              </div>
              <p className="text-[13.5px] text-[#11140F]/85 dark:text-white/85 leading-relaxed">
                {data.analysis.summary}
              </p>
              {data.analysis.forecastNote && (
                <div className="pt-2.5 border-t border-[#11140F]/8 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px]">
                  <div className="flex items-center gap-2 text-[#11140F]/75 dark:text-white/75">
                    {stats.velocityDeltaPct >= 0 ? (
                      <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    <span>{data.analysis.forecastNote}</span>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399] shrink-0">
                    7d WoW: {stats.velocityDeltaPct >= 0 ? '+' : ''}
                    {stats.velocityDeltaPct}%
                  </span>
                </div>
              )}
            </div>

            {/* 6-Card Compounded KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141720] p-3">
                <span className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 uppercase font-mono">
                  Period Scans
                </span>
                <p className="text-[18px] font-bold text-[#11140F] dark:text-white mt-0.5">
                  {stats.totalScans}
                </p>
                <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                  {stats.allTimeScans} all-time
                </span>
              </div>

              <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141720] p-3">
                <span className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 uppercase font-mono">
                  Mobile Share
                </span>
                <p className="text-[18px] font-bold text-emerald-700 dark:text-[#34D399] mt-0.5 flex items-center gap-1">
                  <Smartphone className="w-4 h-4" />
                  <span>{mobilePct}%</span>
                </p>
                <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                  {desktopCount} desktop
                </span>
              </div>

              <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141720] p-3">
                <span className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 uppercase font-mono">
                  Peak Window
                </span>
                <p className="text-[16px] font-bold text-[#11140F] dark:text-white mt-0.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>{peakWindowEntry?.label || 'Afternoon'}</span>
                </p>
                <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                  {peakWindowEntry?.hours || '12p–6p'}
                </span>
              </div>

              <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141720] p-3">
                <span className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 uppercase font-mono">
                  Smart Routed
                </span>
                <p className="text-[18px] font-bold text-[#11140F] dark:text-white mt-0.5 flex items-center gap-1.5">
                  <GitBranch className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>
                    {stats.smartRoutedLinksCount}/{stats.publishedLinksCount}
                  </span>
                </p>
                <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                  {stats.routingRuleCount} rules active
                </span>
              </div>

              <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141720] p-3">
                <span className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 uppercase font-mono">
                  Contacts
                </span>
                <p className="text-[18px] font-bold text-[#11140F] dark:text-white mt-0.5 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>{totalCapturedAudience}</span>
                </p>
                <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                  {stats.ecosystem.vcardLeadsCount} leads · {stats.ecosystem.activeSubscribersCount} subs
                </span>
              </div>

              <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141720] p-3">
                <span className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 uppercase font-mono">
                  Links Health
                </span>
                <p className="text-[18px] font-bold text-[#11140F] dark:text-white mt-0.5">
                  {stats.totalLinks}
                </p>
                <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                  {stats.staleLinksCount} stale · {stats.draftLinksCount} draft
                </span>
              </div>
            </div>

            {/* Visual Breakdown Row: Device & Time Split + Ecosystem Footprint */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left 6 Cols: Device & Time-of-Day Breakdown */}
              <div className="lg:col-span-6 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-[#141720] p-4 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11.5px] font-mono font-semibold text-[#11140F]/70 dark:text-white/70">
                    <span>DEVICE OS BREAKDOWN</span>
                    <span>
                      iOS {iosPct}% · Android {androidPct}% · Desktop {desktopPct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden bg-[#11140F]/10 dark:bg-white/10 flex">
                    <div
                      className="h-full bg-[#34D399] transition-all duration-500"
                      style={{ width: `${iosPct}%` }}
                      title={`iOS: ${iosCount}`}
                    />
                    <div
                      className="h-full bg-[#2F6B4F] transition-all duration-500"
                      style={{ width: `${androidPct}%` }}
                      title={`Android: ${androidCount}`}
                    />
                    <div
                      className="h-full bg-[#11140F]/45 dark:bg-white/35 transition-all duration-500"
                      style={{ width: `${desktopPct}%` }}
                      title={`Desktop: ${desktopCount}`}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11.5px] font-mono font-semibold text-[#11140F]/70 dark:text-white/70">
                    SCAN WINDOWS (24H HEATMAP)
                  </div>
                  <div className="grid grid-cols-4 gap-2 items-end pt-1">
                    {timeEntries.map((slot) => {
                      const heightPx = Math.max(10, Math.round((slot.count / maxTimeCount) * 44));
                      const isPeak = slot.label === peakWindowEntry?.label && slot.count > 0;
                      return (
                        <div key={slot.label} className="space-y-1 text-center">
                          <div className="h-12 flex items-end justify-center">
                            <div
                              className={`w-full max-w-[44px] rounded-t-lg transition-all duration-500 ${
                                isPeak
                                  ? 'bg-[#34D399]'
                                  : 'bg-[#11140F]/15 dark:bg-white/15'
                              }`}
                              style={{ height: `${heightPx}px` }}
                            />
                          </div>
                          <div className="text-[11px] font-semibold text-[#11140F] dark:text-white">
                            {slot.count}
                          </div>
                          <div className="text-[10px] font-mono text-[#11140F]/50 dark:text-white/50">
                            {slot.label}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {stats.topCountries.length > 0 && (
                  <div className="pt-2 border-t border-[#11140F]/8 dark:border-white/10 flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#11140F]/55 dark:text-white/55">
                      <Globe2 className="w-3.5 h-3.5" />
                      Top Regions:
                    </span>
                    {stats.topCountries.map((c) => (
                      <span
                        key={c.country}
                        className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-white/[0.06] border border-[#11140F]/10 dark:border-white/10 text-[#11140F] dark:text-white"
                      >
                        {c.country} ({c.count})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Right 6 Cols: Cross-Tool Portfolio Footprint */}
              <div className="lg:col-span-6 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-[#141720] p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-mono font-semibold text-[#11140F]/70 dark:text-white/70">
                    CROSS-TOOL PORTFOLIO FOOTPRINT
                  </span>
                  <span className="text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399]">
                    Click to open tool
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      label: 'Business Profiles',
                      metric: `${stats.ecosystem.menusCount} · ${stats.ecosystem.menuScans} scans`,
                      sub: `${stats.ecosystem.menuOrdersCount} orders logged`,
                      icon: Store,
                      section: 'menu',
                    },
                    {
                      label: 'Digital vCards',
                      metric: `${stats.ecosystem.vcardsCount} · ${stats.ecosystem.vcardScans} visits`,
                      sub: `${stats.ecosystem.vcardLeadsCount} leads exchanged`,
                      icon: Contact,
                      section: 'vcard',
                    },
                    {
                      label: 'Mailing Lists',
                      metric: `${stats.ecosystem.mailingListsCount} lists`,
                      sub: `${stats.ecosystem.activeSubscribersCount} subs · ${stats.ecosystem.sentCampaignsCount} sent`,
                      icon: Mail,
                      section: 'mailing',
                    },
                    {
                      label: 'Shorteners & Wi-Fi',
                      metric: `${stats.ecosystem.shortenersCount + stats.ecosystem.wifiCount} assets`,
                      sub: `${stats.ecosystem.shortenerClicks + stats.ecosystem.wifiScans} combined hits`,
                      icon: stats.ecosystem.shortenersCount >= stats.ecosystem.wifiCount ? Link2 : Wifi,
                      section: stats.ecosystem.shortenersCount >= stats.ecosystem.wifiCount ? 'shortener' : 'wifi',
                    },
                  ].map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <button
                        key={tool.label}
                        type="button"
                        onClick={() => navigateWorkspaceSection(tool.section)}
                        className="text-left p-3 rounded-xl bg-white dark:bg-[#0E1017] border border-[#11140F]/10 dark:border-white/10 hover:border-[#2F6B4F]/45 dark:hover:border-[#34D399]/45 transition-all cursor-pointer flex items-start gap-2.5 group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#34D399]/12 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] font-bold text-[#11140F] dark:text-white flex items-center justify-between gap-1">
                            <span className="truncate">{tool.label}</span>
                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-60 shrink-0 transition-opacity" />
                          </div>
                          <div className="text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] truncate">
                            {tool.metric}
                          </div>
                          <div className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 truncate">
                            {tool.sub}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[#11140F]/8 dark:border-white/10 flex items-center justify-between text-[11px] font-mono text-[#11140F]/55 dark:text-white/55">
                  <span>
                    Branded Domains: {stats.ecosystem.verifiedDomainsCount}/{stats.ecosystem.customDomainsCount} verified
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateWorkspaceSection('domains')}
                    className="text-[#2F6B4F] dark:text-[#34D399] font-semibold hover:underline cursor-pointer"
                  >
                    Manage Domains →
                  </button>
                </div>
              </div>
            </div>

            {/* Key Observations */}
            {data.analysis.insights.length > 0 && (
              <div className="space-y-2.5">
                <span className="text-[11.5px] font-mono font-semibold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider block">
                  Key Observations
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.analysis.insights.map((insight, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#141720] p-3.5 space-y-1 shadow-2xs"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-[13px] text-[#11140F] dark:text-white">
                        {insight.type === 'surge' && <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                        {insight.type === 'stale' && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
                        {insight.type === 'device_trend' && <Smartphone className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" />}
                        {insight.type === 'timing' && <Clock className="w-4 h-4 text-purple-500 dark:text-purple-400 shrink-0" />}
                        <span>{insight.title}</span>
                      </div>
                      <p className="text-[12px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                        {insight.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Workstream AE: Inline Review-First Agent Handoff (No Chatbot Surface) */}
            <div className="rounded-2xl border border-[#2F6B4F]/20 dark:border-[#34D399]/20 bg-emerald-50/40 dark:bg-[#0E1813] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#34D399]/20 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0 mt-0.5">
                  <Wand2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-[14px] font-bold text-[#11140F] dark:text-white">
                    Review-first workspace actions
                  </h4>
                  <p className="text-[12px] text-[#11140F]/65 dark:text-white/65">
                    Every change opens a diff you approve before writing. Press{' '}
                    <kbd className="px-1.5 py-0.5 rounded border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/10 font-mono text-[10.5px]">
                      ⌘K
                    </kbd>{' '}
                    and type <span className="font-mono text-[#2F6B4F] dark:text-[#34D399]">Do:</span> to draft routing, link fixes, or broadcasts.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('dynamicqr-open-command', { detail: { initialQuery: 'Do: ' } })
                  );
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#080907] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open Command Planner</span>
              </button>
            </div>

            {/* Link Performance Matrix */}
            {stats.links.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-mono font-semibold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider">
                    Link Performance Matrix
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateWorkspaceSection('links')}
                    className="text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] hover:underline cursor-pointer"
                  >
                    Open Dynamic QR Links →
                  </button>
                </div>
                <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead className="bg-[#F7F8F5] dark:bg-[#141720] text-[10.5px] font-mono uppercase text-[#11140F]/55 dark:text-white/55 border-b border-[#11140F]/10 dark:border-white/10">
                      <tr>
                        <th className="py-2.5 px-3">Shortcode / Label</th>
                        <th className="py-2.5 px-3 text-right">All-Time</th>
                        <th className="py-2.5 px-3 text-right">Period</th>
                        <th className="py-2.5 px-3">Top OS</th>
                        <th className="py-2.5 px-3">Rules</th>
                        <th className="py-2.5 px-3">Health</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#11140F]/8 dark:divide-white/8">
                      {stats.links.slice(0, 8).map((l) => {
                        const isStale = l.published && (l.lastScannedDaysAgo === null || l.lastScannedDaysAgo > 7);
                        return (
                          <tr key={l.id} className="hover:bg-[#F7F8F5]/70 dark:hover:bg-white/[0.02]">
                            <td className="py-2.5 px-3">
                              <div className="font-mono font-semibold text-[#11140F] dark:text-white">
                                /id/{l.shortCode}
                              </div>
                              <div className="text-[11px] text-[#11140F]/55 dark:text-white/55 truncate max-w-[200px]">
                                {l.label || l.destinationUrl}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#11140F] dark:text-white">
                              {l.totalScans}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-[#11140F]/70 dark:text-white/70">
                              {l.periodScans}
                            </td>
                            <td className="py-2.5 px-3 font-mono uppercase text-[11px] text-[#11140F]/70 dark:text-white/70">
                              {l.topDevice}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-[#11140F]/70 dark:text-white/70">
                              {l.routingRulesCount}
                            </td>
                            <td className="py-2.5 px-3">
                              {!l.published ? (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#11140F]/8 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
                                  Draft
                                </span>
                              ) : isStale ? (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                  Stale ({l.lastScannedDaysAgo === null ? 'Never' : `${l.lastScannedDaysAgo}d`})
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-[#34D399]">
                                  Active
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Executable High-ROI Interventions */}
            {data.analysis.suggestedActions.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <span className="text-[11.5px] font-mono font-semibold text-[#11140F]/70 dark:text-white/70 uppercase tracking-wider block">
                  Recommended Decisions (High-ROI Interventions)
                </span>
                <div className="space-y-2">
                  {data.analysis.suggestedActions.map((action, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5 font-semibold text-[13px] text-emerald-950 dark:text-emerald-200 flex-wrap">
                          <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{action.title}</span>
                          {action.targetShortCode && (
                            <span className="text-[11px] font-mono px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                              /id/{action.targetShortCode}
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-emerald-900/80 dark:text-emerald-300/80">
                          {action.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplyAction(action)}
                        disabled={applyingTitle === action.title}
                        className="min-h-[38px] shrink-0 px-3.5 py-1.5 rounded-xl bg-[#11140F] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-[12px] font-semibold hover:bg-[#2A2E25] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {applyingTitle === action.title ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Executing…</span>
                          </>
                        ) : appliedAction === action.title ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-200" />
                            <span>Activated</span>
                          </>
                        ) : (
                          <>
                            <span>Apply Decision</span>
                            <ArrowRight className="w-3 h-3" />
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
