'use client';

import React, { useState } from 'react';
import {
  DollarSign,
  TrendingUp,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertCircle,
  Percent,
  Sliders,
  Shield,
  Layers,
  ArrowUpRight,
  Sparkles,
  Calculator,
  Tag,
  Zap,
} from 'lucide-react';
import {
  DomainPricingConfig,
  RoundingStep,
  calculateDomainPrice,
  getTierDefaultMargin,
} from '@/lib/domains/fxEngine';
import { adminSavePricingConfig, adminRefreshLiveFx } from '@/app/domains-actions';
import { WHOLESALE_USD_PRICING, SUPPORTED_TLDS, getTldTier, TldTier } from '@/lib/domains/constants';

export default function AdminDomainPricingManager({
  initialConfig,
}: {
  initialConfig: DomainPricingConfig;
}) {
  const [config, setConfig] = useState<DomainPricingConfig>(() => ({
    ...initialConfig,
    budgetMarkupNgn: initialConfig.budgetMarkupNgn ?? initialConfig.platformMarkupNgn ?? 0,
    standardMarkupNgn: initialConfig.standardMarkupNgn ?? 0,
    premiumMarkupNgn: initialConfig.premiumMarkupNgn ?? 0,
    roundingStep: initialConfig.roundingStep ?? 100,
    extraEmailPriceNgn: initialConfig.extraEmailPriceNgn ?? 0,
    tldMargins: initialConfig.tldMargins ?? {},
    tldOverrides: initialConfig.tldOverrides ?? {},
  }));

  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Ladder generator settings
  const [ladderBaseNgn, setLadderBaseNgn] = useState<number>(
    initialConfig.budgetMarkupNgn ?? initialConfig.platformMarkupNgn ?? 0
  );
  const [ladderStepNgn, setLadderStepNgn] = useState<number>(1000);

  // Per-TLD margin inputs state
  const [tldMargins, setTldMargins] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    const source = initialConfig.tldMargins ?? {};

    for (const [k, v] of Object.entries(source)) {
      map[k] = String(v);
    }
    return map;
  });

  // Per-TLD fixed price overrides state
  const [tldOverrides, setTldOverrides] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    if (initialConfig.tldOverrides) {
      for (const [k, v] of Object.entries(initialConfig.tldOverrides)) {
        map[k] = String(v);
      }
    }
    return map;
  });

  // 1-Click Auto-Ladder Generator across ALL 30 TLDs: Starts from saved base margin and scales cleanly by +step up to premium ceiling
  const handleGenerateLadder = (stepChoice?: number) => {
    const step = stepChoice ?? ladderStepNgn;
    const base = Math.max(0, Number(config.budgetMarkupNgn ?? ladderBaseNgn ?? 0));
    const premiumCap = Math.max(base + step * 2, Number(config.premiumMarkupNgn ?? 0));

    const newMargins: Record<string, string> = {};
    for (const tld of SUPPORTED_TLDS) {
      const tier = getTldTier(tld);
      const usd = WHOLESALE_USD_PRICING[tld] || 10;
      let margin = base;
      if (tier === 'premium') {
        margin = tld === 'io' ? premiumCap : Math.min(premiumCap, base + step * 4);
      } else if (tier === 'standard') {
        // Scale commercial & developer extensions smoothly by +2*step to +4*step
        const offset = usd >= 11 ? step * 3 : usd >= 7 ? step * 2 : Math.round(step * 1.5);
        margin = Math.min(premiumCap, base + offset);
      } else {
        // Entry extensions start at base and step smoothly on higher-volume storefronts
        const offset = usd >= 4 ? step : usd >= 2.8 ? Math.round(step * 0.5) : 0;
        margin = Math.min(premiumCap, base + offset);
      }
      newMargins[tld] = String(Math.round(margin / 100) * 100);
    }

    const standardTarget = Math.min(premiumCap, base + step * 2);
    setTldMargins(newMargins);
    setConfig((prev) => ({
      ...prev,
      budgetMarkupNgn: base,
      platformMarkupNgn: base,
      standardMarkupNgn: standardTarget,
      premiumMarkupNgn: premiumCap,
    }));

    setAlert({
      type: 'success',
      text: `Progression ladder applied to all ${SUPPORTED_TLDS.length} TLDs! Starts at ₦${base.toLocaleString()} with +₦${step.toLocaleString()} increments up to ₦${premiumCap.toLocaleString()}. Click "Save Pricing & Margins" to persist.`,
    });
  };

  // Propagate a tier margin edit (Budget / Standard / Premium) immediately to every matching TLD row
  const handleTierMarkupChange = (tier: TldTier, rawVal: number) => {
    const safeVal = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
    setConfig((prev) => ({
      ...prev,
      ...(tier === 'budget'
        ? { budgetMarkupNgn: safeVal, platformMarkupNgn: safeVal }
        : tier === 'standard'
        ? { standardMarkupNgn: safeVal }
        : { premiumMarkupNgn: safeVal }),
    }));
    if (tier === 'budget') setLadderBaseNgn(safeVal);

    if (safeVal > 0) {
      setTldMargins((prev) => {
        const next = { ...prev };
        for (const tld of SUPPORTED_TLDS) {
          if (getTldTier(tld) === tier) {
            next[tld] = String(safeVal);
          }
        }
        return next;
      });
    }
  };

  // Apply the current 3 tier margins (Base / Standard / Premium) across all 30 TLDs in one click
  const handleApplyAllTierMargins = () => {
    const base = Math.max(0, Number(config.budgetMarkupNgn ?? 0));
    const std = Math.max(0, Number(config.standardMarkupNgn ?? 0));
    const prem = Math.max(0, Number(config.premiumMarkupNgn ?? 0));

    const next: Record<string, string> = {};
    for (const tld of SUPPORTED_TLDS) {
      const tier = getTldTier(tld);
      const val = tier === 'premium' ? prem : tier === 'standard' ? std : base;
      if (val > 0) next[tld] = String(val);
    }
    setTldMargins(next);
    setAlert({
      type: 'success',
      text: `Applied tier rates to all ${SUPPORTED_TLDS.length} TLDs (Base ₦${base.toLocaleString()} · Standard ₦${std.toLocaleString()} · Premium ₦${prem.toLocaleString()}). Click "Save Pricing & Margins" to persist.`,
    });
  };

  const handleRefreshFx = async () => {
    setRefreshing(true);
    setAlert(null);
    try {
      const res = await adminRefreshLiveFx();
      if (res.success && res.config) {
        setConfig(res.config);
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to refresh FX rate.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error refreshing FX rate.' });
    } finally {
      setRefreshing(false);
    }
  };

  // Smart stepper handlers that prevent browser number inputs from jumping to 500 when stepping an empty field
  const handleOverrideChange = (tld: string, valStr: string, autoPrice: number, wholesaleNgn: number) => {
    if (valStr === '') {
      const next = { ...tldOverrides };
      delete next[tld];
      setTldOverrides(next);
      return;
    }
    const num = Number(valStr);
    const minSafePrice = wholesaleNgn + 4000;
    // If field was previously empty and browser stepped to 500 (or anything < minSafePrice),
    // initialize from the domain's auto-calculated retail price + 500!
    if (!tldOverrides[tld] && num < minSafePrice) {
      setTldOverrides((prev) => ({
        ...prev,
        [tld]: String(autoPrice + 500),
      }));
      return;
    }
    setTldOverrides((prev) => ({
      ...prev,
      [tld]: valStr,
    }));
  };

  const handleMarginChange = (tld: string, valStr: string, defaultMargin: number) => {
    if (valStr === '') {
      const next = { ...tldMargins };
      delete next[tld];
      setTldMargins(next);
      return;
    }
    const num = Number(valStr);
    // If field was previously empty and browser stepped straight to 100/500, initialize from defaultMargin + 100
    if (!tldMargins[tld] && num < 500) {
      setTldMargins((prev) => ({
        ...prev,
        [tld]: String(Math.max(500, defaultMargin + 100)),
      }));
      return;
    }
    setTldMargins((prev) => ({
      ...prev,
      [tld]: valStr,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setAlert(null);

    // Clean TLD overrides
    const cleanOverrides: Record<string, number> = {};
    for (const [k, v] of Object.entries(tldOverrides)) {
      const num = Number(v);
      if (num > 0) {
        const wholesaleNgn = Math.ceil((WHOLESALE_USD_PRICING[k] || 10) * effectiveRate);
        if (num < wholesaleNgn) {
          setAlert({
            type: 'error',
            text: `Cannot save: Fixed price override for .${k} (₦${num.toLocaleString()}) is below wholesale cost (₦${wholesaleNgn.toLocaleString()}). You would lose money!`,
          });
          setSaving(false);
          return;
        }
        cleanOverrides[k] = num;
      }
    }

    // Clean TLD margins
    const cleanMargins: Record<string, number> = {};
    for (const [k, v] of Object.entries(tldMargins)) {
      const num = Number(v);
      if (num > 0) cleanMargins[k] = num;
    }

    try {
      const res = await adminSavePricingConfig({
        mode: config.mode,
        bufferPercent: Number(config.bufferPercent),
        manualOverrideRate: Number(config.manualOverrideRate),
        platformMarkupNgn: Number(config.platformMarkupNgn ?? 0),
        budgetMarkupNgn: Number(config.budgetMarkupNgn ?? 0),
        standardMarkupNgn: Number(config.standardMarkupNgn ?? 0),
        premiumMarkupNgn: Number(config.premiumMarkupNgn ?? 0),
        roundingStep: config.roundingStep || 100,
        extraEmailPriceNgn: Number(config.extraEmailPriceNgn ?? 0),
        tldMargins: cleanMargins,
        tldOverrides: cleanOverrides,
      });

      if (res.success && res.config) {
        setConfig(res.config);
        const syncedMargins: Record<string, string> = {};
        if (res.config.tldMargins) {
          for (const [k, v] of Object.entries(res.config.tldMargins)) {
            syncedMargins[k] = String(v);
          }
          setTldMargins(syncedMargins);
        }
        const syncedOverrides: Record<string, string> = {};
        if (res.config.tldOverrides) {
          for (const [k, v] of Object.entries(res.config.tldOverrides)) {
            syncedOverrides[k] = String(v);
          }
        }
        setTldOverrides(syncedOverrides);
        const savedFx =
          res.config.mode === 'manual_override'
            ? res.config.manualOverrideRate
            : res.config.bufferedRate;
        setAlert({
          type: 'success',
          text: `Pricing engine saved! Base ₦${Number(
            res.config.budgetMarkupNgn ?? 0
          ).toLocaleString()} · Standard ₦${Number(
            res.config.standardMarkupNgn ?? 0
          ).toLocaleString()} · Premium ₦${Number(
            res.config.premiumMarkupNgn ?? 0
          ).toLocaleString()} · FX ₦${savedFx}/$1 active platform-wide.`,
        });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to save configuration.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Failed to save configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const effectiveRate = config.mode === 'manual_override' ? config.manualOverrideRate : config.bufferedRate;

  return (
    <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] overflow-hidden shadow-xs space-y-0">
      {/* Header */}
      <div className="p-5 border-b border-[#11140F]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-[#34D399]" />
            <h3 className="font-semibold text-[16px] text-[#11140F] dark:text-white">
              FX Exchange Rate &amp; Scaled Profit Margin Sovereignty
            </h3>
          </div>
          <p className="text-[12.5px] text-[#11140F]/50 dark:text-white/50 mt-0.5">
            Added retail starts from <strong>₦3,000</strong> on base extensions, scaling by <strong>₦800–₦1,000</strong> increments up to <strong>₦8,000</strong> for high-value tech domains.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefreshFx}
            className="px-3 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white text-xs font-semibold hover:bg-[#F7F8F5] dark:hover:bg-white/10 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Fetch Live FX</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving Rules...' : 'Save Pricing & Margins'}</span>
          </button>
        </div>
      </div>

      {alert && (
        <div
          className={`mx-5 mt-4 p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
            alert.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
              : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/30'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#34D399] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      {/* Row 1: Core FX & Converter Engine */}
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Live Market Rate vs Scaled Buffered Rate */}
        <div className="p-4 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-white/[0.02] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase font-mono font-bold text-[#11140F]/50 dark:text-white/50">
              Live API Rate (Source: {config.source})
            </span>
            <span className="text-[10px] text-[#11140F]/40 dark:text-white/40 font-mono">
              {new Date(config.lastFetchedAt).toLocaleTimeString()}
            </span>
          </div>

          <div className="space-y-1">
            <div className="text-2xl font-black text-[#11140F] dark:text-white tracking-tight">
              ₦{config.liveMarketRate?.toFixed(2)}
              <span className="text-xs font-normal text-[#11140F]/50 dark:text-white/50 ml-1">/ $1 USD</span>
            </div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-[#34D399] flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Scaled with +{config.bufferPercent}% Buffer:</span>
              <strong className="font-mono text-sm">₦{config.bufferedRate}</strong>
            </div>
          </div>

          <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 leading-relaxed">
            Protects your profit margin against bank card conversion spreads and volatile settlement fluctuations.
          </p>
        </div>

        {/* Card 2: Mode & FX Buffer Percentage */}
        <div className="p-4 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-3">
          <label className="text-[11.5px] font-bold text-[#11140F] dark:text-white block">
            Exchange Rate Mode
          </label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10 text-xs">
            <button
              type="button"
              onClick={() => setConfig({ ...config, mode: 'auto_buffered' })}
              className={`py-1.5 px-2 rounded-lg font-bold text-center transition-all cursor-pointer ${
                config.mode === 'auto_buffered'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
              }`}
            >
              Auto Buffered API
            </button>
            <button
              type="button"
              onClick={() => setConfig({ ...config, mode: 'manual_override' })}
              className={`py-1.5 px-2 rounded-lg font-bold text-center transition-all cursor-pointer ${
                config.mode === 'manual_override'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
              }`}
            >
              Manual Fixed Override
            </button>
          </div>

          {config.mode === 'auto_buffered' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#11140F]/70 dark:text-white/70">Safety Scaling Buffer:</span>
                <span className="font-mono font-bold text-emerald-700 dark:text-[#34D399]">{config.bufferPercent}%</span>
              </div>
              <input
                type="number"
                step="0.5"
                min="0"
                max="25"
                value={config.bufferPercent}
                onChange={(e) => setConfig({ ...config, bufferPercent: Number(e.target.value) })}
                className="w-full px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs outline-none focus:border-emerald-500"
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#11140F]/70 dark:text-white/70">Fixed Sovereign Rate (₦):</span>
                <span className="font-mono font-bold text-emerald-700 dark:text-[#34D399]">₦{config.manualOverrideRate}</span>
              </div>
              <input
                type="number"
                step="10"
                value={config.manualOverrideRate}
                onChange={(e) => setConfig({ ...config, manualOverrideRate: Number(e.target.value) })}
                className="w-full px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs outline-none focus:border-emerald-500"
              />
            </div>
          )}
        </div>

        {/* Card 3: Base Added Retail Margin & Billing FX */}
        <div className="p-4 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-3">
          <label className="text-[11.5px] font-bold text-[#11140F] dark:text-white block">
            Base Added Retail (Starts From ₦3,000)
          </label>
          <div className="space-y-1">
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-bold text-[#11140F]/40 dark:text-white/40">₦</span>
              <input
                type="number"
                step="500"
                value={config.budgetMarkupNgn ?? 0}
                onChange={(e) => handleTierMarkupChange('budget', Number(e.target.value))}
                className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs font-bold outline-none focus:border-emerald-500"
              />
            </div>
            <p className="text-[11px] text-[#11140F]/50 dark:text-white/50 mt-1">
              Minimum added retail profit for entry domains (.xyz, .site, .online).
            </p>
          </div>

          <div className="pt-1 flex items-center justify-between text-xs border-t border-[#11140F]/10 dark:border-white/10 text-[#11140F]/70 dark:text-white/70">
            <span>Effective Billing FX:</span>
            <strong className="font-mono text-sm text-emerald-700 dark:text-[#34D399]">₦{effectiveRate} / $1</strong>
          </div>
        </div>

        {/* Card 4: Additional Email Routing Upsell */}
        <div className="p-4 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-3">
          <label className="text-[11.5px] font-bold text-[#11140F] dark:text-white block">
            Extra Email Routing Upsell (₦/yr)
          </label>
          <div className="space-y-1">
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-bold text-[#11140F]/40 dark:text-white/40">₦</span>
              <input
                type="number"
                step="200"
                min="0"
                value={config.extraEmailPriceNgn ?? 0}
                onChange={(e) => setConfig({ ...config, extraEmailPriceNgn: Number(e.target.value) })}
                className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs font-bold outline-none focus:border-emerald-500"
              />
            </div>
            <p className="text-[11px] text-[#11140F]/50 dark:text-white/50 mt-1">
              Fee charged per additional provisioned email address beyond the 1st free one.
            </p>
          </div>

          <div className="pt-1 flex items-center justify-between text-xs border-t border-[#11140F]/10 dark:border-white/10 text-[#11140F]/70 dark:text-white/70">
            <span>1st Email Alias:</span>
            <strong className="font-mono text-xs text-emerald-700 dark:text-[#34D399]">Included (Free)</strong>
          </div>
        </div>
      </div>

      {/* Row 2: 1-Click Progression Ladder & Rounding Rules */}
      <div className="border-t border-[#11140F]/10 dark:border-white/10 p-5 bg-[#F7F8F5]/40 dark:bg-white/[0.01]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="font-semibold text-sm text-[#11140F] dark:text-white flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-emerald-600 dark:text-[#34D399]" />
              <span>Added Retail Progression Engine (Starts From ₦3,000 + ₦800–₦1,000 Steps)</span>
            </h4>
            <p className="text-[12px] text-[#11140F]/50 dark:text-white/50">
              Auto-generate or fine-tune retail margins so lower domains start at ₦3,000 and higher domains reach ₦5,000–₦8,000.
            </p>
          </div>

          {/* Quick 1-Click Ladder Generator & Tier Sync */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleApplyAllTierMargins}
              className="px-3 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-[#F7F8F5] dark:hover:bg-white/10 text-[#11140F] dark:text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" />
              <span>Apply Tier Rates to All 30</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLadderStepNgn(800);
                handleGenerateLadder(800);
              }}
              className="px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399]" />
              <span>Auto +₦800 Ladder</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLadderStepNgn(1000);
                handleGenerateLadder(1000);
              }}
              className="px-3 py-1.5 rounded-xl border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto +₦1,000 Ladder</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Tier 1: Budget Domains Margin */}
          <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                Base Added Retail
              </span>
              <button
                type="button"
                onClick={() => handleTierMarkupChange('budget', Number(config.budgetMarkupNgn ?? 0))}
                className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/50 dark:hover:bg-emerald-800/60 text-emerald-700 dark:text-emerald-300 font-mono font-bold cursor-pointer transition-colors"
                title="Apply this margin to all Budget TLDs below"
              >
                Apply to tier
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">₦</span>
              <input
                type="number"
                step="500"
                value={config.budgetMarkupNgn ?? 0}
                onChange={(e) => handleTierMarkupChange('budget', Number(e.target.value))}
                className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-500/30 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs font-bold outline-none focus:border-emerald-500"
              />
            </div>
            <p className="text-[10.5px] text-emerald-900/60 dark:text-emerald-300/60 leading-tight">
              Editing updates all Budget TLDs (.xyz, .site, .online, etc.) below.
            </p>
          </div>

          {/* Tier 2: Mid-Tier Standard Margin */}
          <div className="p-3.5 rounded-xl border border-blue-500/20 bg-blue-50/50 dark:bg-blue-950/20 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
                Standard TLDs Margin
              </span>
              <button
                type="button"
                onClick={() => handleTierMarkupChange('standard', Number(config.standardMarkupNgn ?? 0))}
                className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 hover:bg-blue-200 dark:bg-blue-900/50 dark:hover:bg-blue-800/60 text-blue-700 dark:text-blue-300 font-mono font-bold cursor-pointer transition-colors"
                title="Apply this margin to all Standard TLDs below"
              >
                Apply to tier
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-bold text-blue-700 dark:text-blue-400">₦</span>
              <input
                type="number"
                step="500"
                value={config.standardMarkupNgn ?? 0}
                onChange={(e) => handleTierMarkupChange('standard', Number(e.target.value))}
                className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-blue-300 dark:border-blue-500/30 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs font-bold outline-none focus:border-blue-500"
              />
            </div>
            <p className="text-[10.5px] text-blue-900/60 dark:text-blue-300/60 leading-tight">
              Editing updates all Standard TLDs (.com, .org, .net, .tech, etc.) below.
            </p>
          </div>

          {/* Tier 3: Top-Tier High Price Margin */}
          <div className="p-3.5 rounded-xl border border-purple-500/20 bg-purple-50/50 dark:bg-purple-950/20 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-800 dark:text-purple-400">
                Premium High Price Margin
              </span>
              <button
                type="button"
                onClick={() => handleTierMarkupChange('premium', Number(config.premiumMarkupNgn ?? 0))}
                className="text-[10px] px-1.5 py-0.5 rounded bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/50 dark:hover:bg-purple-800/60 text-purple-700 dark:text-purple-300 font-mono font-bold cursor-pointer transition-colors"
                title="Apply this margin to all Premium TLDs below"
              >
                Apply to tier
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-2 text-xs font-bold text-purple-700 dark:text-purple-400">₦</span>
              <input
                type="number"
                step="500"
                value={config.premiumMarkupNgn ?? 0}
                onChange={(e) => handleTierMarkupChange('premium', Number(e.target.value))}
                className="w-full pl-7 pr-3 py-1.5 rounded-lg border border-purple-300 dark:border-purple-500/30 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs font-bold outline-none focus:border-purple-500"
              />
            </div>
            <p className="text-[10.5px] text-purple-900/60 dark:text-purple-300/60 leading-tight">
              Editing updates all Premium TLDs (.co, .io) below.
            </p>
          </div>

          {/* Tier 4: Progression / Rounding Step */}
          <div className="p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#11140F]/70 dark:text-white/70 block">
              Price Progression Step
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {[
                { label: '₦100 Exact', val: 100 },
                { label: '₦500 Step', val: 500 },
                { label: '₦800 Step', val: 800 },
                { label: '₦1,000 Step', val: 1000 },
                { label: '.900 Charm', val: 900 },
              ].map((stepOption) => (
                <button
                  key={stepOption.val}
                  type="button"
                  onClick={() => setConfig({ ...config, roundingStep: stepOption.val as RoundingStep })}
                  className={`py-1 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                    (config.roundingStep || 100) === stepOption.val
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'border border-[#11140F]/10 dark:border-white/10 text-[#11140F]/70 dark:text-white/70 hover:bg-[#F7F8F5] dark:hover:bg-white/5'
                  }`}
                >
                  {stepOption.label}
                </button>
              ))}
            </div>
            <p className="text-[10.5px] text-[#11140F]/50 dark:text-white/50 leading-tight">
              Rounds final price to clean numbers (e.g. ₦100 exact preserves increments like ₦7,200).
            </p>
          </div>
        </div>
      </div>

      {/* Live Storefront TLD Catalog & Override Engine */}
      <div className="border-t border-[#11140F]/10 dark:border-white/10 p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-semibold text-sm text-[#11140F] dark:text-white">
              Live Storefront TLD Catalog &amp; Per-Domain Profit Progression ({SUPPORTED_TLDS.length} Extensions)
            </h4>
            <p className="text-[12px] text-[#11140F]/50 dark:text-white/50">
              Wholesale USD rates scale at live FX (₦{effectiveRate}). Tier edits or &ldquo;Apply Tier Rates to All 30&rdquo; update every matching row, or customize individual extensions below.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/80 dark:bg-white/[0.03] text-[11px] uppercase font-semibold text-[#11140F]/50 dark:text-white/50 tracking-wider">
                <th className="py-2.5 px-3">Extension &amp; Tier</th>
                <th className="py-2.5 px-3">Wholesale USD</th>
                <th className="py-2.5 px-3">Wholesale NGN</th>
                <th className="py-2.5 px-3">Ladder Progression</th>
                <th className="py-2.5 px-3">Added Retail Margin (₦)</th>
                <th className="py-2.5 px-3">Storefront Price (₦)</th>
                <th className="py-2.5 px-3">Fixed Price Override (₦)</th>
                <th className="py-2.5 px-3 text-right">Net Profit / Sale</th>
              </tr>
            </thead>
            <tbody>
              {SUPPORTED_TLDS.map((tld) => {
                const tier = getTldTier(tld);
                const wholesaleUsd = WHOLESALE_USD_PRICING[tld] || 10.0;

                // Single source of truth: compute exact storefront & formula pricing via fxEngine.calculateDomainPrice
                const tierDefaultMargin = getTierDefaultMargin(tld, config);
                const hasCustomRowValue = Boolean(tldMargins[tld] && Number(tldMargins[tld]) > 0);
                const activeMargin = hasCustomRowValue ? Number(tldMargins[tld]) : tierDefaultMargin;

                const parsedMargins: Record<string, number> = {};
                if (hasCustomRowValue) parsedMargins[tld] = activeMargin;

                const autoPricing = calculateDomainPrice(wholesaleUsd, tld, {
                  ...config,
                  tldMargins: parsedMargins,
                  tldOverrides: {},
                });
                const autoRetailNgn = autoPricing.finalPriceNgn;

                const overrideVal = tldOverrides[tld] ? Number(tldOverrides[tld]) : null;
                const finalPricing = calculateDomainPrice(wholesaleUsd, tld, {
                  ...config,
                  tldMargins: parsedMargins,
                  tldOverrides:
                    overrideVal && overrideVal > 0 ? { [tld]: overrideVal } : {},
                });
                const wholesaleNgn = finalPricing.wholesaleNgn;
                const finalRetailNgn = finalPricing.finalPriceNgn;
                const profitNgn = finalRetailNgn - wholesaleNgn;
                const profitPercent =
                  finalRetailNgn > 0 ? Math.round((profitNgn / finalRetailNgn) * 100) : 0;

                return (
                  <tr
                    key={tld}
                    className="border-b border-[#11140F]/5 dark:border-white/5 hover:bg-[#F7F8F5]/50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    {/* TLD & Tier Badge */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[#11140F] dark:text-white">
                          .{tld}
                        </span>
                        <span
                          className={`text-[9.5px] uppercase font-bold px-1.5 py-0.5 rounded ${
                            tier === 'premium'
                              ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800/40'
                              : tier === 'standard'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40'
                          }`}
                        >
                          {tier}
                        </span>
                      </div>
                    </td>

                    {/* Wholesale USD */}
                    <td className="py-2.5 px-3 text-xs font-mono text-[#11140F]/70 dark:text-white/70">
                      ${wholesaleUsd.toFixed(2)}
                    </td>

                    {/* Wholesale NGN */}
                    <td className="py-2.5 px-3 text-xs font-mono text-[#11140F]/70 dark:text-white/70">
                      ₦{wholesaleNgn.toLocaleString()}
                    </td>

                    {/* Ladder Step Indicator */}
                    <td className="py-2.5 px-3 text-xs font-mono text-[#11140F]/60 dark:text-white/60">
                      {(() => {
                        const baseRef = Math.max(0, Number(config.budgetMarkupNgn ?? 0));
                        const diff = activeMargin - baseRef;
                        if (diff === 0) {
                          return (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                              Base ₦{baseRef.toLocaleString()}
                            </span>
                          );
                        }
                        return (
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                            {diff > 0 ? `+₦${diff.toLocaleString()}` : `-₦${Math.abs(diff).toLocaleString()}`} step
                          </span>
                        );
                      })()}
                    </td>

                    {/* Added Retail Margin (Editable Input) */}
                    <td className="py-2.5 px-3">
                      <div className="relative max-w-[130px]">
                        <span className="absolute left-2.5 top-1.5 text-[11px] font-bold text-[#11140F]/40 dark:text-white/40">₦</span>
                        <input
                          type="number"
                          step="100"
                          min="0"
                          placeholder={String(tierDefaultMargin)}
                          value={tldMargins[tld] ?? ''}
                          onChange={(e) =>
                            handleMarginChange(tld, e.target.value, tierDefaultMargin)
                          }
                          className="w-full pl-6 pr-2 py-1 rounded border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono text-xs font-bold outline-none focus:border-emerald-500"
                        />
                      </div>
                    </td>

                    {/* Storefront Retail Price */}
                    <td className="py-2.5 px-3 text-xs font-mono font-bold text-[#11140F] dark:text-white">
                      <div className="flex items-center gap-1.5">
                        <span>₦{finalRetailNgn.toLocaleString()}</span>
                        {overrideVal && overrideVal > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] uppercase font-bold">
                            Fixed
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Fixed Retail Price Override */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5 max-w-[140px]">
                        <div className="relative flex-1">
                          <span className="absolute left-2.5 top-1.5 text-[11px] font-bold text-[#11140F]/40 dark:text-white/40">₦</span>
                          <input
                            type="number"
                            step="500"
                            min={wholesaleNgn + 4000}
                            placeholder={String(autoRetailNgn)}
                            value={tldOverrides[tld] || ''}
                            onChange={(e) =>
                              handleOverrideChange(tld, e.target.value, autoRetailNgn, wholesaleNgn)
                            }
                            className={`w-full pl-6 pr-2 py-1 rounded border font-mono text-xs outline-none ${
                              overrideVal && overrideVal < wholesaleNgn + 4000
                                ? 'border-red-500 bg-red-500/10 text-red-600 font-bold'
                                : overrideVal
                                ? 'border-emerald-500 bg-emerald-500/5 text-[#11140F] dark:text-white font-bold'
                                : 'border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.04] text-[#11140F] dark:text-white'
                            }`}
                          />
                        </div>
                        {tldOverrides[tld] && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = { ...tldOverrides };
                              delete next[tld];
                              setTldOverrides(next);
                            }}
                            title="Clear override & revert to formula price"
                            className="text-xs text-[#11140F]/40 dark:text-white/40 hover:text-red-500 p-0.5 cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Platform Net Profit & Margin % */}
                    <td className="py-2.5 px-3 text-right">
                      {(() => {
                        const isLoss = profitNgn < 0;
                        const isBelow4k = profitNgn < 4000;
                        return (
                          <div className="flex flex-col items-end">
                            <span
                              className={`font-mono font-bold text-xs ${
                                isLoss
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isBelow4k
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-[#34D399]'
                              }`}
                            >
                              {isLoss
                                ? `-₦${Math.abs(profitNgn).toLocaleString()}`
                                : `+₦${profitNgn.toLocaleString()}`}
                            </span>
                            <span
                              className={`text-[10px] font-mono ${
                                isLoss
                                  ? 'text-rose-600/80 dark:text-rose-400/80 font-bold'
                                  : isBelow4k
                                  ? 'text-amber-600/80 dark:text-amber-400/80 font-semibold'
                                  : 'text-emerald-600/70 dark:text-emerald-400/70'
                              }`}
                            >
                              {isLoss
                                ? `${profitPercent}% LOSS`
                                : isBelow4k
                                ? `${profitPercent}% (< 4k min)`
                                : `${profitPercent}% margin`}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
