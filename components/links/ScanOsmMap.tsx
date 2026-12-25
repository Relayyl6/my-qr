'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface OsmMapPin {
  id: string;
  label: string;
  subtitle?: string;
  count: number;
  lat: number;
  lng: number;
  kind: 'country' | 'city';
  defaultZoom: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function zoomStageLabel(zoom: number): string {
  if (zoom >= 13) return 'Streets';
  if (zoom >= 10) return 'City';
  if (zoom >= 6) return 'States';
  return 'Region';
}

export default function ScanOsmMap({
  pins,
  focusTarget,
  zoomCommand,
  onZoomChange,
  onSelectPin,
  onExitToWorld,
}: {
  pins: OsmMapPin[];
  focusTarget: { lat: number; lng: number; zoom: number; nonce: number } | null;
  zoomCommand?: { dir: 'in' | 'out'; nonce: number } | null;
  onZoomChange?: (zoom: number, label: string) => void;
  onSelectPin?: (pin: OsmMapPin) => void;
  onExitToWorld?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onZoomChangeRef = useRef(onZoomChange);
  const onSelectPinRef = useRef(onSelectPin);
  const onExitToWorldRef = useRef(onExitToWorld);
  onZoomChangeRef.current = onZoomChange;
  onSelectPinRef.current = onSelectPin;
  onExitToWorldRef.current = onExitToWorld;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialLat = focusTarget?.lat ?? pins[0]?.lat ?? 9.082;
    const initialLng = focusTarget?.lng ?? pins[0]?.lng ?? 8.6753;
    const initialZoom = focusTarget?.zoom ?? (pins.length > 0 ? 6 : 4);

    const map = L.map(el, {
      center: [initialLat, initialLng],
      zoom: initialZoom,
      minZoom: 3,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      crossOrigin: true,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layer;

    onZoomChangeRef.current?.(map.getZoom(), zoomStageLabel(map.getZoom()));
    map.on('zoomend', () => {
      const z = map.getZoom();
      if (z <= 3) {
        onExitToWorldRef.current?.();
        return;
      }
      onZoomChangeRef.current?.(z, zoomStageLabel(z));
    });

    const raf = window.requestAnimationFrame(() => map.invalidateSize());
    const t = window.setTimeout(() => map.invalidateSize(), 220);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real imperative zoomIn / zoomOut so + / - buttons respond immediately
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !zoomCommand) return;
    if (zoomCommand.dir === 'in') {
      map.zoomIn(1);
    } else if (map.getZoom() <= 4) {
      onExitToWorldRef.current?.();
    } else {
      map.zoomOut(1);
    }
  }, [zoomCommand]);

  // Smooth flyTo when a country or city chip is clicked
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lng], Math.max(4, focusTarget.zoom), {
      duration: 0.7,
      easeLinearity: 0.25,
    });
  }, [focusTarget]);

  // Render crisp pulsing brand-green cluster/city pins
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const maxCount = Math.max(1, ...pins.map((p) => p.count));
    for (const pin of pins) {
      const size = pin.kind === 'city'
        ? Math.max(22, Math.min(32, 20 + Math.round((pin.count / maxCount) * 10)))
        : Math.max(28, Math.min(44, 26 + Math.round((pin.count / maxCount) * 16)));
      const halo = size + 12;

      const icon = L.divIcon({
        className: 'dqr-osm-pin-wrap',
        iconSize: [halo, halo],
        iconAnchor: [halo / 2, halo / 2],
        html: `
          <div style="position:relative;width:${halo}px;height:${halo}px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(52,211,153,0.26);" class="animate-pulse"></span>
            <span style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:#2F6B4F;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(13,18,15,0.28);display:flex;align-items:center;justify-content:center;color:#ffffff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;font-size:${size >= 34 ? 12 : 10.5}px;">
              ${escapeHtml(pin.count.toLocaleString())}
            </span>
          </div>
        `,
      });

      const marker = L.marker([pin.lat, pin.lng], { icon });
      const subtitleHtml = pin.subtitle
        ? `<div style="font-size:10px;color:rgba(255,255,255,0.68);margin-top:2px;">${escapeHtml(pin.subtitle)}</div>`
        : '';
      marker.bindTooltip(
        `<div style="font-weight:600;display:flex;align-items:center;gap:5px;">
          <span style="display:inline-block;width:7px;height:7px;border-radius:9999px;background:#34D399;"></span>
          <span>${escapeHtml(pin.label)}</span>
        </div>
        <div style="font-family:ui-monospace,monospace;font-size:11px;color:#A7F3D0;margin-top:1px;">
          ${pin.count.toLocaleString()} ${pin.count === 1 ? 'scan' : 'scans'}
        </div>${subtitleHtml}`,
        {
          direction: 'top',
          offset: [0, -(size / 2 + 4)],
          className: 'dqr-osm-tooltip',
          opacity: 1,
        }
      );

      marker.on('click', () => {
        onSelectPinRef.current?.(pin);
        const map = mapRef.current;
        if (map) {
          const targetZoom = Math.max(map.getZoom(), pin.defaultZoom);
          const nextZoom = map.getZoom() >= pin.defaultZoom ? Math.min(16, map.getZoom() + 2) : targetZoom;
          map.flyTo([pin.lat, pin.lng], nextZoom, { duration: 0.6 });
        }
      });

      marker.addTo(layer);
    }
  }, [pins]);

  return (
    <div className="relative w-full h-[360px] sm:h-[420px] dqr-osm-map">
      <div ref={containerRef} className="w-full h-full z-0" />
    </div>
  );
}
