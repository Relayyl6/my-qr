'use client';

import React, { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json';
import { Globe, MapPin } from 'lucide-react';
import { resolveCountryPin } from '@/lib/geo/countryCoords';

export interface CountryScanStat {
  country: string;
  count: number;
  cities?: string[];
}

export default function ScanWorldMap({
  locations,
  totalScans,
}: {
  locations: CountryScanStat[];
  totalScans: number;
}) {
  const [hovered, setHovered] = useState<{
    label: string;
    code: string;
    count: number;
    cities: string[];
    x: number;
    y: number;
  } | null>(null);

  const width = 760;
  const height = 380;

  const { countryPaths, projection } = useMemo(() => {
    const topo = worldAtlas as any;
    const fc = feature(topo, topo.objects.countries) as any;
    const proj = geoNaturalEarth1().fitSize([width - 20, height - 20], fc);
    proj.translate([width / 2, height / 2 + 8]);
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
      { code: string; label: string; coords: [number, number]; count: number; cities: Set<string> }
    >();

    for (const loc of locations) {
      const resolved = resolveCountryPin(loc.country);
      if (!resolved) continue;
      const existing = agg.get(resolved.code);
      if (existing) {
        existing.count += loc.count;
        (loc.cities || []).forEach((c) => existing.cities.add(c));
      } else {
        agg.set(resolved.code, {
          code: resolved.code,
          label: resolved.label,
          coords: resolved.coords,
          count: loc.count,
          cities: new Set(loc.cities || []),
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
          cities: Array.from(p.cities).slice(0, 3),
          x: pt[0],
          y: pt[1],
          r: 5 + Math.round((p.count / maxCount) * 11),
        };
      })
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [locations, projection]);

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-brand" />
          <h3 className="text-sm font-semibold">Global Scan Map</h3>
        </div>
        <span className="text-[11px] font-mono text-muted-foreground">
          {pins.length > 0
            ? `${pins.length} ${pins.length === 1 ? 'country' : 'countries'} · ${totalScans.toLocaleString()} scans`
            : 'Waiting for geo-located scans'}
        </span>
      </div>

      <div className="relative rounded-xl border border-border bg-[#EEF2EC] dark:bg-[#0B0F0C] overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Interactive world map showing QR scan locations"
        >
          {/* Subtle graticule lines */}
          <rect x="0" y="0" width={width} height={height} fill="transparent" />
          <g>
            {countryPaths.map((c: { id: string; d: string }) => (
              <path
                key={c.id}
                d={c.d}
                className="fill-[#D5DDD2] dark:fill-[#1A241E] stroke-[#F7F8F5] dark:stroke-[#0B0F0C]"
                strokeWidth={0.6}
              />
            ))}
          </g>

          {/* Pulsing scan hotspot pins */}
          <g>
            {pins.map((pin) => (
              <g
                key={pin.code}
                transform={`translate(${pin.x}, ${pin.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(pin)}
                onMouseLeave={() => setHovered(null)}
              >
                <circle
                  r={pin.r + 5}
                  className="fill-[#34D399]/20 animate-pulse"
                />
                <circle
                  r={pin.r}
                  className="fill-[#2F6B4F] dark:fill-[#34D399] stroke-white dark:stroke-[#0B0F0C]"
                  strokeWidth={1.5}
                />
                {pin.r >= 9 && (
                  <text
                    textAnchor="middle"
                    dy="0.35em"
                    className="fill-white dark:fill-[#06110C] font-mono font-bold pointer-events-none"
                    fontSize={Math.max(8, pin.r * 0.75)}
                  >
                    {pin.count}
                  </text>
                )}
              </g>
            ))}
          </g>
        </svg>

        {hovered && (
          <div
            style={{
              left: `${Math.min(78, Math.max(12, (hovered.x / width) * 100))}%`,
              top: `${Math.min(76, Math.max(8, (hovered.y / height) * 100 - 12))}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-10 rounded-xl border border-white/15 bg-[#0D120F]/95 text-white px-3 py-2 shadow-xl text-xs whitespace-nowrap"
          >
            <div className="font-semibold flex items-center gap-1.5">
              <MapPin className="w-3 h-3 text-[#34D399]" />
              <span>{hovered.label}</span>
            </div>
            <div className="text-[11px] font-mono text-[#A7F3D0]">
              {hovered.count.toLocaleString()} {hovered.count === 1 ? 'scan' : 'scans'}
            </div>
            {hovered.cities.length > 0 && (
              <div className="text-[10px] text-white/60 mt-0.5">
                {hovered.cities.join(', ')}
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
      </div>

      {/* Top Country Quick Chips */}
      {pins.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {pins.slice(0, 8).map((p) => (
            <span
              key={p.code}
              onMouseEnter={() => setHovered(p)}
              onMouseLeave={() => setHovered(null)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-2 border border-border text-[11px] font-medium cursor-default"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-brand" />
              <span>{p.label}</span>
              <span className="font-mono text-muted-foreground">{p.count}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
