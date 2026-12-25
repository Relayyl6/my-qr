'use client';

import React, { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Globe, Layers, Loader2, MapPin, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  resolveCityCoords,
  resolveCountryPin,
  safeDecodeGeoLabel,
} from '@/lib/geo/countryCoords';
import type { OsmMapPin } from './ScanOsmMap';

const ScanOsmMap = dynamic(() => import('./ScanOsmMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[360px] sm:h-[420px] flex items-center justify-center gap-2 text-xs text-muted-foreground bg-[#EEF2EC] dark:bg-[#0B0F0C]">
      <Loader2 className="w-4 h-4 animate-spin text-brand" />
      <span>Loading OpenStreetMap…</span>
    </div>
  ),
});

export interface CountryScanStat {
  country: string;
  count: number;
  cities?: string[];
}

export interface CityScanStat {
  city: string;
  country: string;
  count: number;
}

const WIDTH = 760;
const HEIGHT = 380;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;

function clampCenter(cx: number, cy: number, zoom: number): { cx: number; cy: number } {
  const halfW = WIDTH / (2 * zoom);
  const halfH = HEIGHT / (2 * zoom);
  return {
    cx: Math.min(WIDTH - halfW, Math.max(halfW, cx)),
    cy: Math.min(HEIGHT - halfH, Math.max(halfH, cy)),
  };
}

export default function ScanWorldMap({
  locations,
  cities = [],
  totalScans,
}: {
  locations: CountryScanStat[];
  cities?: CityScanStat[];
  totalScans: number;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; startCx: number; startCy: number } | null>(null);

  const [mode, setMode] = useState<'world' | 'osm'>('world');
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ cx: WIDTH / 2, cy: HEIGHT / 2 });
  const [isDragging, setIsDragging] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [osmZoomInfo, setOsmZoomInfo] = useState<{ zoom: number; label: string }>({ zoom: 6, label: 'States' });
  const [osmFocus, setOsmFocus] = useState<{ lat: number; lng: number; zoom: number; nonce: number } | null>(null);
  const [hovered, setHovered] = useState<{
    label: string;
    code: string;
    count: number;
    cities: string[];
    x: number;
    y: number;
  } | null>(null);

  const { countryPaths, projection } = useMemo(() => {
    const topo = worldAtlas as any;
    const fc = feature(topo, topo.objects.countries) as any;
    const proj = geoNaturalEarth1().fitSize([WIDTH - 20, HEIGHT - 20], fc);
    proj.translate([WIDTH / 2, HEIGHT / 2 + 8]);
    const pathGen = geoPath(proj);
    const paths = (fc.features || []).map((f: any, idx: number) => ({
      id: String(f.id ?? idx),
      d: pathGen(f) || '',
    }));
    return { countryPaths: paths, projection: proj };
  }, []);

  const pins = useMemo(() => {
    const agg = new Map<
      string,
      {
        code: string;
        label: string;
        coords: [number, number];
        defaultZoom: number;
        count: number;
        cities: Set<string>;
      }
    >();

    for (const loc of locations) {
      const resolved = resolveCountryPin(loc.country);
      if (!resolved) continue;
      const existing = agg.get(resolved.code);
      const cleanedCities = (loc.cities || []).map((c) => safeDecodeGeoLabel(c)).filter(Boolean);
      if (existing) {
        existing.count += loc.count;
        cleanedCities.forEach((c) => existing.cities.add(c));
      } else {
        agg.set(resolved.code, {
          code: resolved.code,
          label: resolved.label,
          coords: resolved.coords,
          defaultZoom: resolved.defaultZoom,
          count: loc.count,
          cities: new Set(cleanedCities),
        });
      }
    }

    const list = Array.from(agg.values()).sort((a, b) => b.count - a.count);
    const maxCount = Math.max(1, ...list.map((p) => p.count));
    return list
      .map((p) => {
        const pt = projection(p.coords);
        if (!pt) return null;
        return {
          ...p,
          cities: Array.from(p.cities).slice(0, 6),
          x: pt[0],
          y: pt[1],
          r: 5 + Math.round((p.count / maxCount) * 11),
        };
      })
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [locations, projection]);

  // Build individual city pins (falling back to country pin when no city coords match) for OSM mode
  const resolvedCities = useMemo(() => {
    const out: Array<{
      id: string;
      label: string;
      countryLabel: string;
      count: number;
      lat: number;
      lng: number;
    }> = [];
    const seen = new Set<string>();

    for (const row of cities) {
      const label = safeDecodeGeoLabel(row.city);
      if (!label) continue;
      const key = `${label.toLowerCase()}|${(row.country || '').toUpperCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const coords = resolveCityCoords(label, row.country);
      if (!coords) continue;
      const country = resolveCountryPin(row.country);
      out.push({
        id: key,
        label,
        countryLabel: country?.label || safeDecodeGeoLabel(row.country),
        count: row.count,
        lng: coords[0],
        lat: coords[1],
      });
    }

    // Also derive city pins from country `cities[]` when caller didn't supply explicit `CityScanStat[]`
    if (out.length === 0) {
      for (const pin of pins) {
        for (const cityName of pin.cities) {
          const clean = safeDecodeGeoLabel(cityName);
          if (!clean) continue;
          const key = `${clean.toLowerCase()}|${pin.code}`;
          if (seen.has(key)) continue;
          const coords = resolveCityCoords(clean, pin.code);
          if (!coords) continue;
          seen.add(key);
          out.push({
            id: key,
            label: clean,
            countryLabel: pin.label,
            count: Math.max(1, Math.round(pin.count / Math.max(1, pin.cities.length))),
            lng: coords[0],
            lat: coords[1],
          });
        }
      }
    }
    return out;
  }, [cities, pins]);

  const osmPins: OsmMapPin[] = useMemo(() => {
    if (resolvedCities.length > 0) {
      return resolvedCities.map((c) => ({
        id: c.id,
        label: c.label,
        subtitle: c.countryLabel || undefined,
        count: c.count,
        lat: c.lat,
        lng: c.lng,
        kind: 'city',
        defaultZoom: 12,
      }));
    }
    return pins.map((p) => ({
      id: p.code,
      label: p.label,
      subtitle: p.cities.length > 0 ? p.cities.join(', ') : undefined,
      count: p.count,
      lat: p.coords[1],
      lng: p.coords[0],
      kind: 'country',
      defaultZoom: p.defaultZoom,
    }));
  }, [resolvedCities, pins]);

  const openOsmAt = (lat: number, lng: number, targetZoom: number) => {
    setMode('osm');
    setOsmFocus({ lat, lng, zoom: targetZoom, nonce: Date.now() });
  };

  const applyZoom = (nextZoomRaw: number, targetCx?: number, targetCy?: number) => {
    // Seamlessly transition into real OpenStreetMap when zooming past the vector world cap
    if (nextZoomRaw >= 3.2 && pins.length > 0) {
      const target = (selectedCode ? pins.find((p) => p.code === selectedCode) : null) || pins[0];
      if (target) {
        setSelectedCode(target.code);
        openOsmAt(target.coords[1], target.coords[0], target.defaultZoom);
        return;
      }
    }
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoomRaw));
    const nextCenter = clampCenter(
      targetCx ?? center.cx,
      targetCy ?? center.cy,
      nextZoom
    );
    setZoom(nextZoom);
    setCenter(nextCenter);
  };

  const resetView = () => {
    setMode('world');
    setZoom(1);
    setCenter({ cx: WIDTH / 2, cy: HEIGHT / 2 });
    setSelectedCode(null);
  };

  const focusCountryPin = (pin: (typeof pins)[number]) => {
    setSelectedCode(pin.code);
    openOsmAt(pin.coords[1], pin.coords[0], pin.defaultZoom);
  };

  const viewW = WIDTH / zoom;
  const viewH = HEIGHT / zoom;
  const viewX = center.cx - viewW / 2;
  const viewY = center.cy - viewH / 2;

  const clientToSvg = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return { x: center.cx, y: center.cy };
    }
    return {
      x: viewX + ((clientX - rect.left) / rect.width) * viewW,
      y: viewY + ((clientY - rect.top) / rect.height) * viewH,
    };
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (zoom <= 1 && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.3 : 1 / 1.3;
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor));
    const pt = clientToSvg(e.clientX, e.clientY);
    const ratio = zoom / nextZoom;
    const nextCx = pt.x + (center.cx - pt.x) * ratio;
    const nextCy = pt.y + (center.cy - pt.y) * ratio;
    applyZoom(nextZoom, nextCx, nextCy);
  };

  const handleDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const pt = clientToSvg(e.clientX, e.clientY);
    applyZoom(zoom * 1.9, pt.x, pt.y);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (zoom <= 1 || e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startCx: center.cx,
      startCy: center.cy,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const rect = svgRef.current?.getBoundingClientRect();
    if (!drag || !rect || rect.width === 0 || rect.height === 0) return;
    const dx = ((e.clientX - drag.startX) / rect.width) * viewW;
    const dy = ((e.clientY - drag.startY) / rect.height) * viewH;
    setCenter(clampCenter(drag.startCx - dx, drag.startCy - dy, zoom));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setIsDragging(false);
  };

  const activeTooltip = hovered || (selectedCode ? pins.find((p) => p.code === selectedCode) || null : null);
  const pinScale = 1 / Math.pow(zoom, 0.52);

  return (
    <div className="rounded-xl border border-border bg-surface-1 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-brand" />
          <h3 className="text-sm font-semibold">Global Scan Map</h3>
          <div className="inline-flex rounded-lg bg-surface-2 border border-border p-0.5 ml-1">
            <button
              type="button"
              onClick={() => setMode('world')}
              className={`h-6 px-2 rounded-md text-[10.5px] font-semibold cursor-pointer transition-colors ${
                mode === 'world' ? 'bg-surface-1 text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              World
            </button>
            <button
              type="button"
              onClick={() => {
                if (mode === 'osm') return;
                const first = (selectedCode ? pins.find((p) => p.code === selectedCode) : null) || pins[0];
                if (first) openOsmAt(first.coords[1], first.coords[0], first.defaultZoom);
                else openOsmAt(9.082, 8.6753, 3);
              }}
              className={`h-6 px-2 rounded-md text-[10.5px] font-semibold cursor-pointer inline-flex items-center gap-1 transition-colors ${
                mode === 'osm' ? 'bg-surface-1 text-foreground shadow-2xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Layers className="w-3 h-3 text-brand" />
              <span>Street (OSM)</span>
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2.5 text-[11px] font-mono text-muted-foreground">
          <span className="hidden sm:inline opacity-75">
            {mode === 'osm'
              ? `OpenStreetMap · Z${osmZoomInfo.zoom} (${osmZoomInfo.label})`
              : 'Click a pin or Street (OSM) for states & streets'}
          </span>
          <span>
            {pins.length > 0
              ? `${pins.length} ${pins.length === 1 ? 'country' : 'countries'} · ${totalScans.toLocaleString()} scans`
              : 'Waiting for geo-located scans'}
          </span>
        </div>
      </div>

      <div className="relative rounded-xl border border-border bg-[#EEF2EC] dark:bg-[#0B0F0C] overflow-hidden">
        {mode === 'osm' ? (
          <>
            <div className="absolute top-2.5 right-2.5 z-[450] flex items-center gap-1 rounded-lg bg-surface-1/90 backdrop-blur-sm border border-border p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => {
                  const base = osmFocus || { lat: pins[0]?.coords[1] ?? 9.082, lng: pins[0]?.coords[0] ?? 8.6753, zoom: osmZoomInfo.zoom, nonce: 0 };
                  setOsmFocus({ ...base, zoom: Math.min(18, osmZoomInfo.zoom + 1), nonce: Date.now() });
                }}
                aria-label="Zoom in OpenStreetMap"
                className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-surface-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const base = osmFocus || { lat: pins[0]?.coords[1] ?? 9.082, lng: pins[0]?.coords[0] ?? 8.6753, zoom: osmZoomInfo.zoom, nonce: 0 };
                  setOsmFocus({ ...base, zoom: Math.max(2, osmZoomInfo.zoom - 1), nonce: Date.now() });
                }}
                aria-label="Zoom out OpenStreetMap"
                className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-surface-2 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[10px] text-muted-foreground tabular-nums select-none">
                Z{osmZoomInfo.zoom}
              </span>
              <button
                type="button"
                onClick={resetView}
                aria-label="Back to World view"
                title="Back to World view"
                className="h-7 px-2 rounded-md inline-flex items-center gap-1 hover:bg-surface-2 cursor-pointer text-[10.5px] font-semibold text-brand"
              >
                <RotateCcw className="w-3 h-3" />
                <span>World</span>
              </button>
            </div>
            <ScanOsmMap
              pins={osmPins}
              focusTarget={osmFocus}
              onZoomChange={(z, label) => setOsmZoomInfo({ zoom: z, label })}
              onSelectPin={(pin) => {
                setOsmFocus({ lat: pin.lat, lng: pin.lng, zoom: pin.defaultZoom, nonce: Date.now() });
              }}
            />
          </>
        ) : (
          <>
            {/* Zoom Controls */}
            <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 rounded-lg bg-surface-1/90 backdrop-blur-sm border border-border p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => applyZoom(zoom * 1.5)}
                aria-label="Zoom in map"
                className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-surface-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyZoom(zoom / 1.5)}
                disabled={zoom <= MIN_ZOOM + 0.01}
                aria-label="Zoom out map"
                className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-surface-2 disabled:opacity-35 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[10px] text-muted-foreground tabular-nums select-none">
                {zoom.toFixed(1)}×
              </span>
              {zoom > 1.05 && (
                <button
                  type="button"
                  onClick={resetView}
                  aria-label="Reset map zoom"
                  title="Reset view"
                  className="w-7 h-7 rounded-md inline-flex items-center justify-center hover:bg-surface-2 cursor-pointer text-brand"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            <svg
              ref={svgRef}
              viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
              onWheel={handleWheel}
              onDoubleClick={handleDoubleClick}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className={`w-full h-auto block select-none ${
                zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
              }`}
              style={{ touchAction: zoom > 1 ? 'none' : 'auto' }}
              role="img"
              aria-label="Interactive zoomable world map showing QR scan locations"
            >
              <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="transparent" />
              <g>
                {countryPaths.map((c: { id: string; d: string }) => (
                  <path
                    key={c.id}
                    d={c.d}
                    className="fill-[#D5DDD2] dark:fill-[#1A241E] stroke-[#F7F8F5] dark:stroke-[#0B0F0C]"
                    strokeWidth={0.6 / zoom}
                  />
                ))}
              </g>

              {/* Pulsing scan hotspot pins */}
              <g>
                {pins.map((pin) => {
                  const rScaled = pin.r * pinScale;
                  const isSelected = selectedCode === pin.code;
                  return (
                    <g
                      key={pin.code}
                      transform={`translate(${pin.x}, ${pin.y})`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHovered(pin)}
                      onMouseLeave={() => setHovered(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        focusCountryPin(pin);
                      }}
                    >
                      <circle
                        r={rScaled + 5 * pinScale}
                        className={`${isSelected ? 'fill-[#34D399]/35' : 'fill-[#34D399]/20'} animate-pulse`}
                      />
                      <circle
                        r={rScaled}
                        className="fill-[#2F6B4F] dark:fill-[#34D399] stroke-white dark:stroke-[#0B0F0C]"
                        strokeWidth={1.5 * pinScale}
                      />
                      {pin.r >= 9 && (
                        <text
                          textAnchor="middle"
                          dy="0.35em"
                          className="fill-white dark:fill-[#06110C] font-mono font-bold pointer-events-none"
                          fontSize={Math.max(4, rScaled * 0.72)}
                        >
                          {pin.count}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {activeTooltip && (
              <div
                style={{
                  left: `${Math.min(82, Math.max(18, ((activeTooltip.x - viewX) / viewW) * 100))}%`,
                  top: `${Math.min(82, Math.max(14, ((activeTooltip.y - viewY) / viewH) * 100 - 6))}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-10 rounded-xl border border-white/15 bg-[#0D120F]/95 text-white px-3 py-2 shadow-xl text-xs whitespace-nowrap"
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-[#34D399]" />
                  <span>{activeTooltip.label}</span>
                </div>
                <div className="text-[11px] font-mono text-[#A7F3D0]">
                  {activeTooltip.count.toLocaleString()} {activeTooltip.count === 1 ? 'scan' : 'scans'}
                </div>
                {activeTooltip.cities.length > 0 && (
                  <div className="text-[10px] text-white/65 mt-0.5">
                    {activeTooltip.cities.join(', ')}
                  </div>
                )}
              </div>
            )}

            {pins.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="rounded-full bg-surface-1/90 backdrop-blur-sm border border-border px-4 py-1.5 text-xs text-muted-foreground shadow-sm">
                  Pins appear automatically as visitors scan this QR worldwide
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Quick Country & City Jump Chips — fly straight into OpenStreetMap states or streets */}
      {(pins.length > 0 || resolvedCities.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {pins.slice(0, 6).map((p) => {
            const active = selectedCode === p.code;
            return (
              <button
                key={p.code}
                type="button"
                onMouseEnter={() => {
                  if (mode === 'world') setHovered(p);
                }}
                onMouseLeave={() => setHovered(null)}
                onClick={() => focusCountryPin(p)}
                title={`Zoom into ${p.label} states on OpenStreetMap`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-brand/15 border-brand/40 text-brand'
                    : 'bg-surface-2 border-border hover:border-brand/30'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-brand" />
                <span>{p.label}</span>
                <span className="font-mono text-muted-foreground">{p.count}</span>
              </button>
            );
          })}
          {resolvedCities.length > 0 && (
            <>
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mx-1">
                Cities:
              </span>
              {resolvedCities.slice(0, 6).map((city) => (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => openOsmAt(city.lat, city.lng, 12)}
                  title={`Zoom into ${city.label} streets on OpenStreetMap`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-surface-1 hover:border-brand/40 hover:text-brand text-[11px] cursor-pointer transition-colors"
                >
                  <MapPin className="w-2.5 h-2.5 text-brand" />
                  <span>{city.label}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
