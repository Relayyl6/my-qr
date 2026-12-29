'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Doc, Bp, NodeType } from '@/lib/builder/schema';
import { createBuilderStore } from '@/lib/builder/store';
import { CanvasFrame } from './CanvasFrame';
import { CanvasOverlay } from './CanvasOverlay';
import { LeftPanel } from './LeftPanel';
import { RightInspector } from './RightInspector';
import { runBuilderAICopilotAction } from '@/lib/builder/ai-actions';
import {
  Smartphone,
  Tablet,
  Monitor,
  Undo2,
  Redo2,
  Eye,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Loader2,
  Layers,
  SlidersHorizontal,
  Grid3x3,
} from 'lucide-react';
import Link from 'next/link';
import { evaluatePublishRequirements } from '@/lib/plans';
import { savePendingDraft, loadPendingDraft, clearPendingDraft } from '@/lib/drafts';
import { FeatureUpgradeModal } from '@/components/PublishDraftBar';

interface BuilderShellProps {
  initialDoc: Doc;
  pageId: string;
  userTier?: string;
  isAdmin?: boolean;
  onSave?: (doc: Doc, publish?: boolean, preservePublishedStatus?: boolean) => Promise<void>;
}

export function BuilderShell({
  initialDoc,
  pageId,
  userTier = 'free',
  isAdmin = false,
  onSave,
}: BuilderShellProps) {
  // Initialize zustand store ONCE per pageId so revalidation never wipes active edits
  const storeRef = React.useRef<{ pageId: string; store: ReturnType<typeof createBuilderStore> } | null>(null);
  if (!storeRef.current || storeRef.current.pageId !== pageId) {
    storeRef.current = { pageId, store: createBuilderStore(initialDoc) };
  }
  const useStore = storeRef.current.store;

  const doc = useStore((s) => s.doc);
  const ui = useStore((s) => s.ui);
  const canUndo = useStore((s) => s.canUndo());
  const canRedo = useStore((s) => s.canRedo());
  const hydratedDraftRef = useRef<string | null>(null);
  const lastSavedJsonRef = useRef<string>('');
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Hydrate any unsaved v3 local draft for this pageId once on mount
  useEffect(() => {
    if (hydratedDraftRef.current === pageId) return;
    hydratedDraftRef.current = pageId;
    const saved = loadPendingDraft<Doc>('landing_page', pageId);
    if (saved?.payload && saved.payload.schemaVersion === 3 && saved.payload.nodes && saved.payload.root) {
      const savedJson = JSON.stringify(saved.payload);
      const initialJson = JSON.stringify(initialDoc);
      lastSavedJsonRef.current = initialJson;
      if (savedJson !== initialJson) {
        useStore.setState({ doc: saved.payload });
        setSaveBanner('Restored your latest unsaved Canvas Editor edits.');
        setTimeout(() => setSaveBanner(null), 4000);
      }
    } else {
      lastSavedJsonRef.current = JSON.stringify(initialDoc);
    }
  }, [pageId, initialDoc, useStore]);

  // Debounced persistence: immediately caches v3 edits in localStorage and syncs spec to DB
  useEffect(() => {
    if (!hydratedDraftRef.current || hydratedDraftRef.current !== pageId) return;
    const currentJson = JSON.stringify(doc);
    if (!lastSavedJsonRef.current) {
      lastSavedJsonRef.current = currentJson;
      return;
    }
    if (currentJson === lastSavedJsonRef.current) return;

    const localTimer = window.setTimeout(() => {
      savePendingDraft({
        tool: 'landing_page',
        itemId: pageId,
        section: 'links',
        payload: doc,
      });
    }, 350);

    const dbTimer = window.setTimeout(async () => {
      if (!onSave || pageId === 'demo') {
        lastSavedJsonRef.current = currentJson;
        setAutosaveStatus('saved');
        return;
      }
      setAutosaveStatus('saving');
      try {
        await onSave(doc, false, true);
        lastSavedJsonRef.current = currentJson;
        setAutosaveStatus('saved');
      } catch {
        setAutosaveStatus('error');
      }
    }, 1500);

    return () => {
      window.clearTimeout(localTimer);
      window.clearTimeout(dbTimer);
    };
  }, [doc, pageId, onSave]);

  const {
    undo,
    redo,
    setBreakpoint,
    setFrameWidth,
    toggleRotateTablet,
    setZoom,
    selectNode,
    selectSubpart,
    clearSelection,
    setHoverId,
    setMode,
    setLeftPanel,
    setRightPanel,
    updateNodeProps,
    updateNodeStyle,
    updateSubpartStyle,
    resetSubpartStyles,
    nudgeSelection,
    resetNodeOverride,
    copyStylesToBreakpoint,
    renameNode,
    toggleLockNode,
    toggleHiddenNode,
    reorderNode,
    placeBeside,
    splitIntoRow,
    toggleNodeFreePosition,
    deleteNode,
    duplicateNode,
    exec,
  } = useStore();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [activeInspectorTab, setActiveInspectorTab] = useState<'content' | 'layout' | 'style' | 'responsive' | 'ai'>('content');
  const [mobilePane, setMobilePane] = useState<'canvas' | 'layers' | 'inspector'>('canvas');
  const [paletteDragType, setPaletteDragType] = useState<NodeType | null>(null);
  const [palettePlacementMode, setPalettePlacementMode] = useState<'flow' | 'free'>('flow');
  const [gridSnapEnabled, setGridSnapEnabled] = useState(true);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isPrompting, setIsPrompting] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [modalTitle, setModalTitle] = useState<string | undefined>(undefined);
  const [modalDescription, setModalDescription] = useState<string | undefined>(undefined);

  const publishEvaluation = evaluatePublishRequirements({
    userTier,
    isAdmin,
    features: ['visual_studio'],
  });

  // Auto-fit zoom cleanly when viewport is smaller than device frame + bezel
  const fitCanvasToViewport = React.useCallback(
    (targetWidth?: number) => {
      if (typeof window === 'undefined') return;
      const w = targetWidth ?? useStore.getState().ui.frameWidth;
      const totalBezel = w + 32;
      const containerW = workspaceRef.current?.clientWidth || window.innerWidth;
      const availW = Math.max(240, containerW - 24);
      const nextZoom = Math.min(1.0, Math.max(0.24, +(availW / totalBezel).toFixed(2)));
      setZoom(nextZoom);
    },
    [setZoom, useStore]
  );

  // Automatically fit canvas on narrow screens (< 1024px) when mounting or switching breakpoints
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 1024 && mobilePane === 'canvas') {
      const raf = requestAnimationFrame(() => fitCanvasToViewport(ui.frameWidth));
      return () => cancelAnimationFrame(raf);
    }
  }, [ui.bp, ui.frameWidth, mobilePane, fitCanvasToViewport]);

  const handleRunPrompt = async (promptToRun?: string) => {
    const query = (promptToRun || aiPrompt).trim();
    if (!query) return;
    setIsPrompting(true);
    setSaveBanner('✨ AI Copilot is designing and applying updates...');
    try {
      const res = await runBuilderAICopilotAction({
        prompt: query,
        doc,
        selectedId: ui.selection[0],
        bp: ui.bp,
        destinationUrl: (doc.tokens as any)?.destinationUrl,
      });
      if (res.doc) {
        exec({
          label: `AI Copilot: ${query.slice(0, 30)}`,
          run: (draft) => {
            draft.tokens = res.doc.tokens;
            draft.nodes = res.doc.nodes;
            draft.root = res.doc.root;
          },
        });
        setSaveBanner(`✨ ${res.summary}`);
        setAiPrompt('');
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setMobilePane('canvas');
        }
        setTimeout(() => setSaveBanner(null), 5000);
      }
    } catch (err: any) {
      console.error('[AI Copilot Error]:', err);
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('upgrade') || msg.toLowerCase().includes('requires')) {
        setModalTitle('AI Copilot Requires an Upgrade');
        setModalDescription(msg);
        setShowUpgradeModal(true);
      } else {
        setSaveBanner(`AI Notice: ${msg || 'Failed to apply design'}`);
        setTimeout(() => setSaveBanner(null), 6000);
      }
    } finally {
      setIsPrompting(false);
    }
  };

  const handleUpdateDocTokens = React.useCallback(
    (tokens: Partial<Doc['tokens']>) => {
      exec({
        label: 'Update page tokens',
        run: (draft) => {
          if (!draft.tokens) draft.tokens = {} as any;
          if (tokens.colors) {
            draft.tokens.colors = { ...draft.tokens.colors, ...tokens.colors };
          }
          if (tokens.fonts) {
            draft.tokens.fonts = { ...draft.tokens.fonts, ...tokens.fonts };
          }
        },
      });
    },
    [exec]
  );

  // Trackpad pinch-to-zoom & Ctrl+mousewheel non-passive listener
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const currentZoom = useStore.getState().ui.zoom;
        const newZoom = Math.min(2.5, Math.max(0.3, +(currentZoom - e.deltaY * 0.005).toFixed(2)));
        setZoom(newZoom);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [setZoom, useStore]);

  const handleCommitResize = React.useCallback(
    (nodeId: string, dims: { width?: number; height?: number }) => {
      exec({
        label: `Resize element`,
        run: (draft) => {
          const target = draft.nodes[nodeId];
          if (!target) return;
          const targetStyle = ui.bp === 'mobile' ? target.style.mobile : (target.style[ui.bp] ||= {});
          if (dims.width !== undefined) {
            targetStyle.width = { u: 'px', v: dims.width };
          }
          if (dims.height !== undefined) {
            targetStyle.height = { u: 'px', v: dims.height };
          }
        },
      });
    },
    [exec, ui.bp]
  );

  const handleResetDimensionToHug = React.useCallback(
    (nodeId: string, dims: { width?: boolean; height?: boolean }) => {
      exec({
        label: `Reset dimension to hug`,
        run: (draft) => {
          const target = draft.nodes[nodeId];
          if (!target) return;
          const targetStyle = ui.bp === 'mobile' ? target.style.mobile : (target.style[ui.bp] ||= {});
          if (dims.width) targetStyle.width = 'hug';
          if (dims.height) targetStyle.height = 'hug';
        },
      });
    },
    [exec, ui.bp]
  );

  const handleMoveFreeNode = React.useCallback(
    (id: string, x: number, y: number) => {
      exec({
        label: `Move element`,
        run: (draft) => {
          const target = draft.nodes[id];
          if (!target) return;
          const targetStyle = ui.bp === 'mobile' ? target.style.mobile : (target.style[ui.bp] ||= {});
          targetStyle.position = 'absolute';
          targetStyle.x = Math.round(x);
          targetStyle.y = Math.round(y);
        },
      });
    },
    [exec, ui.bp]
  );

  // Keyboard shortcuts (1, 2, 3, Ctrl+Z, Undo, Redo, Delete)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input, textarea, select, or contenteditable
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(targetEl.tagName) || targetEl.isContentEditable)
      ) {
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '1') {
        e.preventDefault();
        setBreakpoint('mobile');
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '2') {
        e.preventDefault();
        setBreakpoint('tablet');
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '3') {
        e.preventDefault();
        setBreakpoint('desktop');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && ui.selection.length > 0) {
        e.preventDefault();
        duplicateNode(ui.selection[0]);
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) &&
        ui.selection.length > 0
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowLeft') nudgeSelection(-step, 0);
        if (e.key === 'ArrowRight') nudgeSelection(step, 0);
        if (e.key === 'ArrowUp') nudgeSelection(0, -step);
        if (e.key === 'ArrowDown') nudgeSelection(0, step);
      } else if (e.key === 'Escape') {
        if (ui.selectedSubpart && ui.selection[0]) {
          selectSubpart(ui.selection[0], null);
        } else {
          clearSelection();
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && ui.selection.length > 0) {
        e.preventDefault();
        ui.selection.forEach(deleteNode);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [clearSelection, deleteNode, duplicateNode, nudgeSelection, redo, selectSubpart, setBreakpoint, ui.selectedSubpart, ui.selection, undo]);

  const handleAddNode = (
    type: NodeType,
    initialProps?: Record<string, unknown>,
    dropOverride?: { containerId?: string; index?: number; freeX?: number; freeY?: number; isFree?: boolean }
  ) => {
    let createdId: string | null = null;
    exec({
      label: `Add ${type} node`,
      run: (draft) => {
        const newId = `${type.slice(0, 3)}_${Math.random().toString(36).substring(2, 8)}`;
        createdId = newId;

        const defaultPropsMap: Partial<Record<NodeType, Record<string, unknown>>> = {
          heading: { text: 'New Heading', level: 2 },
          text: { text: 'New text block for your page description.' },
          button: { label: 'Click Here', variant: 'primary', bind: 'destination' },
          badge: { text: 'Featured' },
          linkRow: { label: 'New Link', href: 'https://' },
          priceItem: { name: 'Item Name', price: '₦5,000', desc: 'Item description' },
          image: { mediaId: 'img_' + Math.random().toString(36).substring(2, 8), alt: 'Image', fit: 'cover', urlFallback: '' },
          testimonial: { quote: 'Seamless mobile experience that turned scans into paying customers.', name: 'Alex Morgan', role: 'Founder' },
          accordion: { items: [{ question: 'How does this work?', answer: 'Scan the code anytime for instant updates.' }] },
          spacer: { height: 24 },
          divider: {},
        };
        const defaultProps: Record<string, unknown> = {
          ...(defaultPropsMap[type] || {}),
          ...(initialProps || {}),
        };

        const isFreeDrop = Boolean(dropOverride?.isFree && type !== 'section');
        const mobileStyle: Record<string, any> = isFreeDrop
          ? {
              position: 'absolute',
              x: dropOverride?.freeX ?? 24,
              y: dropOverride?.freeY ?? 24,
              width: ['card', 'stack', 'grid'].includes(type) ? { u: 'px', v: 220 } : 'hug',
              padding: [8, 12, 8, 12] as [number, number, number, number],
              zIndex: 15,
            }
          : {
              width: 'fill' as const,
              padding: [8, 8, 8, 8] as [number, number, number, number],
            };

        if (type === 'free') {
          mobileStyle.display = 'block';
          mobileStyle.minHeight = { u: 'px', v: 220 };
          mobileStyle.bg = 'surface';
          mobileStyle.radius = 16;
          mobileStyle.border = { w: 1, color: 'border' };
        }

        const newNode = {
          id: newId,
          type,
          name: `New ${type}`,
          parent: '',
          children: [] as string[],
          style: {
            mobile: mobileStyle,
          },
          props: defaultProps,
        };

        const containerTypes = ['section', 'stack', 'grid', 'card', 'free'];
        const selectedId = ui.selection[0];
        const selectedNode = selectedId ? draft.nodes[selectedId] : null;

        let targetParentId = draft.root;
        let insertIndex = -1; // -1 means append

        if (dropOverride?.containerId && draft.nodes[dropOverride.containerId]) {
          targetParentId = dropOverride.containerId;
          insertIndex = dropOverride.index ?? -1;
        } else if (type === 'section') {
          // Sections can ONLY go into root
          targetParentId = draft.root;
          if (selectedNode && selectedNode.type === 'section') {
            const rootChildren = draft.nodes[draft.root]?.children || [];
            const idx = rootChildren.indexOf(selectedId);
            insertIndex = idx !== -1 ? idx + 1 : -1;
          }
        } else if (selectedNode) {
          if (containerTypes.includes(selectedNode.type)) {
            // Selected element is a container: add inside it
            targetParentId = selectedId;
            insertIndex = -1;
          } else {
            // Selected element is a leaf node: insert immediately after it inside parent
            const parentId = selectedNode.parent || draft.root;
            const parentNode = draft.nodes[parentId];
            if (parentNode) {
              targetParentId = parentId;
              const idx = parentNode.children.indexOf(selectedId);
              insertIndex = idx !== -1 ? idx + 1 : -1;
            }
          }
        } else {
          // Nothing selected: append into primary section or stack
          const rootNode = draft.nodes[draft.root];
          const firstSectionId = rootNode?.children.find((cid) => draft.nodes[cid]?.type === 'section');
          if (firstSectionId) {
            const sectionNode = draft.nodes[firstSectionId];
            const firstStackId = sectionNode?.children.find((cid) => draft.nodes[cid]?.type === 'stack');
            if (firstStackId) {
              targetParentId = firstStackId;
            } else {
              targetParentId = firstSectionId;
            }
          } else {
            targetParentId = draft.root;
          }
        }

        const parentNode = draft.nodes[targetParentId];
        if (parentNode) {
          newNode.parent = targetParentId;
          draft.nodes[newId] = newNode;
          if (insertIndex >= 0 && insertIndex <= parentNode.children.length) {
            parentNode.children.splice(insertIndex, 0, newId);
          } else {
            parentNode.children.push(newId);
          }
        }
      },
    });

    if (createdId) {
      selectNode(createdId);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePane('canvas');
      }
    }
  };

  const handleDropPaletteNode = (
    type: NodeType,
    target: { containerId?: string; index?: number; freeX?: number; freeY?: number; isFree: boolean }
  ) => {
    setPaletteDragType(null);
    handleAddNode(type, undefined, target);
  };

  const handleInsertImage = (url: string, name?: string) => {
    const selectedId = ui.selection[0];
    const selectedNode = selectedId ? doc.nodes[selectedId] : null;

    if (selectedNode && selectedNode.type === 'image') {
      updateNodeProps(selectedId, {
        urlFallback: url,
        alt: name || (selectedNode.props.alt as string) || 'Image',
      });
      setSaveBanner('✨ Updated selected image element!');
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobilePane('canvas');
      }
      setTimeout(() => setSaveBanner(null), 3000);
    } else {
      handleAddNode('image', {
        urlFallback: url,
        alt: name || 'Uploaded image',
        fit: 'cover',
      });
      setSaveBanner('✨ Inserted media asset into canvas!');
      setTimeout(() => setSaveBanner(null), 3000);
    }
  };

  const handleSaveDraft = async () => {
    setIsPublishing(true);
    setSaveBanner(null);
    try {
      savePendingDraft({
        tool: 'landing_page',
        itemId: pageId,
        section: 'links',
        payload: doc,
      });
      if (onSave) {
        await onSave(doc, false);
      }
      lastSavedJsonRef.current = JSON.stringify(doc);
      setAutosaveStatus('saved');
      setSaveBanner('Draft saved! Publish anytime.');
    } catch (err: any) {
      setSaveBanner(err.message || 'Failed to save draft.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleSavePublish = async () => {
    if (!publishEvaluation.allowed) {
      savePendingDraft({
        tool: 'landing_page',
        itemId: pageId,
        section: 'links',
        payload: doc,
      });
      setModalTitle(undefined);
      setModalDescription('Save your visual canvas as a draft now, or upgrade to Plus to publish it live.');
      setShowUpgradeModal(true);
      return;
    }

    setIsPublishing(true);
    setSaveBanner(null);
    try {
      if (onSave) {
        await onSave(doc, true);
      }
      lastSavedJsonRef.current = JSON.stringify(doc);
      clearPendingDraft('landing_page', pageId);
      setAutosaveStatus('saved');
      setSaveBanner('Page published successfully!');
    } catch (err: any) {
      setSaveBanner(err.message || 'Failed to publish.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-[#0E110F] text-white overflow-hidden select-none">
      {/* 1. TOP NAVIGATION BAR (Responsive on mobile, tablet & desktop) */}
      <header className="h-13 sm:h-14 bg-[#141815] border-b border-white/10 px-2.5 sm:px-4 flex items-center justify-between gap-2 z-30 flex-shrink-0 overflow-x-auto no-scrollbar">
        {/* Left: Brand & Return */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            href="/#workspace"
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition-colors shrink-0"
            title="Return to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-[13.5px] sm:text-[14.5px] text-emerald-400 truncate">
              <span className="sm:hidden">Visual Builder</span>
              <span className="hidden sm:inline">DynamicQR Visual Builder</span>
            </span>
            <span className="hidden xl:inline-flex text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold uppercase shrink-0">
              Page Studio v3
            </span>
          </div>
        </div>

        {/* Center: Breakpoint Switcher & Frame Controls (Desktop >= 1024px) */}
        <div className="hidden lg:flex items-center gap-2 xl:gap-3">
          {/* Breakpoint Switcher Buttons */}
          <div className="flex items-center bg-[#1D221F] border border-white/10 rounded-xl p-1 gap-1 shadow-inner">
            {[
              { bp: 'mobile', label: 'Mobile', width: 390, icon: Smartphone, hotkey: '1' },
              { bp: 'tablet', label: 'Tablet', width: 820, icon: Tablet, hotkey: '2' },
              { bp: 'desktop', label: 'Desktop', width: 1280, icon: Monitor, hotkey: '3' },
            ].map(({ bp, label, width, icon: Icon, hotkey }) => (
              <button
                key={bp}
                onClick={() => setBreakpoint(bp as Bp)}
                className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                  ui.bp === bp
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
                title={`Switch to ${label} (${width}px) — Key ${hotkey}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
                <span className="hidden xl:inline text-[10px] opacity-40 font-mono">[{hotkey}]</span>
              </button>
            ))}
          </div>

          {/* Width Badge */}
          <span className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 font-mono text-[11px] text-white/70">
            {ui.frameWidth}px
          </span>

          {/* Tablet Rotation Indicator */}
          {ui.bp === 'tablet' && (
            <button
              onClick={toggleRotateTablet}
              className="px-2.5 py-1 rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-300 hover:bg-blue-500/30 font-mono text-[11px] flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Rotate tablet orientation"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden xl:inline">{ui.isRotated ? '1180px: desktop styles apply' : 'Rotate to 1180px'}</span>
            </button>
          )}

          {/* Grid Snap / Free Off-Grid Toggle */}
          <button
            type="button"
            onClick={() => setGridSnapEnabled((prev) => !prev)}
            title={
              gridSnapEnabled
                ? 'Grid snap active (8px). Click to allow free off-grid placement, or hold Alt while dragging.'
                : 'Off-grid free placement active. Click to snap elements back to the 8px design grid.'
            }
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              gridSnapEnabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5 shrink-0" />
            <span>{gridSnapEnabled ? 'Grid' : 'Off-Grid'}</span>
          </button>

          {/* Zoom Controls */}
          <div className="flex items-center bg-[#1D221F] border border-white/10 rounded-xl p-1 gap-1 text-[11px] font-mono">
            <button
              onClick={() => setZoom(ui.zoom - 0.1)}
              className="p-1 hover:bg-white/10 rounded cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5">{Math.round(ui.zoom * 100)}%</span>
            <button
              onClick={() => setZoom(ui.zoom + 0.1)}
              className="p-1 hover:bg-white/10 rounded cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => fitCanvasToViewport()}
              className="px-1.5 py-0.5 hover:bg-white/10 rounded font-semibold text-[10px] cursor-pointer"
              title="Fit viewport to screen"
            >
              Fit
            </button>
          </div>
        </div>

        {/* Right: Undo/Redo, Mode & Save/Publish */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Undo / Redo */}
          <div className="flex items-center bg-[#1D221F] border border-white/10 rounded-xl p-0.5">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="p-1.5 hover:bg-white/10 disabled:opacity-30 rounded-lg cursor-pointer transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="p-1.5 hover:bg-white/10 disabled:opacity-30 rounded-lg cursor-pointer transition-colors"
              title="Redo (Ctrl+Shift+Z)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Preview Mode Toggle */}
          <button
            onClick={() => setMode(ui.mode === 'edit' ? 'preview' : 'edit')}
            className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl border text-[11.5px] sm:text-[12px] font-semibold transition-colors cursor-pointer ${
              ui.mode === 'preview'
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'border-white/10 bg-[#1D221F] text-white/70 hover:text-white'
            }`}
            title={ui.mode === 'preview' ? 'Return to edit mode' : 'Preview interactive page'}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline">{ui.mode === 'preview' ? 'Edit' : 'Preview'}</span>
          </button>

          {/* Save to Draft & Publish */}
          {autosaveStatus !== 'idle' && (
            <span
              className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-mono ${
                autosaveStatus === 'saving'
                  ? 'bg-white/8 text-white/60'
                  : autosaveStatus === 'error'
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {autosaveStatus === 'saving'
                ? 'Saving…'
                : autosaveStatus === 'error'
                ? 'Saved locally'
                : 'Saved'}
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={isPublishing}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 min-h-[38px] rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white font-medium text-[11.5px] sm:text-[12px] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            onClick={handleSavePublish}
            disabled={isPublishing}
            className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11.5px] sm:text-[12.5px] transition-all shadow-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isPublishing ? (
              <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            )}
            <span>{isPublishing ? 'Saving...' : 'Publish'}</span>
          </button>

          <FeatureUpgradeModal
            open={showUpgradeModal}
            onClose={() => setShowUpgradeModal(false)}
            evaluation={publishEvaluation}
            title={modalTitle}
            description={modalDescription}
            onSaveDraft={handleSaveDraft}
            returnTo={`/builder/${encodeURIComponent(pageId)}`}
          />
        </div>
      </header>

      {/* 1B. MOBILE / TABLET VIEWPORT & ZOOM TOOLBAR (< 1024px) */}
      <div className="lg:hidden bg-[#101411] border-b border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0 overflow-x-auto scrollbar-none z-20">
        <div className="flex items-center bg-[#1D221F] border border-white/10 rounded-lg p-0.5 gap-0.5 shrink-0">
          {[
            { bp: 'mobile', label: 'Mobile', icon: Smartphone },
            { bp: 'tablet', label: 'Tablet', icon: Tablet },
            { bp: 'desktop', label: 'Desktop', icon: Monitor },
          ].map(({ bp, label, icon: Icon }) => (
            <button
              key={bp}
              type="button"
              onClick={() => {
                setBreakpoint(bp as Bp);
                setMobilePane('canvas');
              }}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                ui.bp === bp ? 'bg-emerald-600 text-white shadow-xs' : 'text-white/60 hover:text-white'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {ui.bp === 'tablet' && (
            <button
              type="button"
              onClick={toggleRotateTablet}
              className="px-2 py-1 rounded-lg bg-blue-500/20 border border-blue-500/30 text-blue-300 font-mono text-[10.5px] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{ui.isRotated ? 'Land.' : 'Port.'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setGridSnapEnabled((prev) => !prev)}
            className={`px-2 py-1 rounded-lg border text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer ${
              gridSnapEnabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            <Grid3x3 className="w-3 h-3" />
            <span>{gridSnapEnabled ? 'Grid' : 'Free'}</span>
          </button>
          <div className="flex items-center bg-[#1D221F] border border-white/10 rounded-lg p-0.5 gap-0.5 text-[10.5px] font-mono">
            <button type="button" onClick={() => setZoom(ui.zoom - 0.1)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
              <ZoomOut className="w-3 h-3" />
            </button>
            <span className="px-1">{Math.round(ui.zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom(ui.zoom + 0.1)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
              <ZoomIn className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => fitCanvasToViewport()}
              className="px-1.5 py-0.5 bg-white/10 hover:bg-white/20 rounded text-[10px] font-semibold cursor-pointer"
            >
              Fit
            </button>
          </div>
        </div>
      </div>

      {/* Save Status Banner */}
      {saveBanner && (
        <div className="bg-emerald-600 text-white px-3 sm:px-4 py-1.5 text-[11.5px] sm:text-[12px] font-semibold text-center z-40 shrink-0 truncate">
          {saveBanner}
        </div>
      )}

      {/* 2. ADAPTIVE THREE-PANE MAIN STUDIO BODY */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Left Panel: Layers / Add / Assets */}
        <LeftPanel
          doc={doc}
          bp={ui.bp}
          selection={ui.selection}
          selectedSubpart={ui.selectedSubpart}
          activePanel={ui.panels.left}
          onSelectPanel={setLeftPanel}
          onSelectNode={selectNode}
          onSelectSubpart={(nodeId, sp) => {
            selectSubpart(nodeId, sp);
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setMobilePane('inspector');
            }
          }}
          onRenameNode={renameNode}
          onToggleLock={toggleLockNode}
          onToggleHidden={toggleHiddenNode}
          onDeleteNode={deleteNode}
          onAddNode={handleAddNode}
          onInsertImage={handleInsertImage}
          onPaletteDragStart={setPaletteDragType}
          onPaletteDragEnd={() => setPaletteDragType(null)}
          placementMode={palettePlacementMode}
          onPlacementModeChange={setPalettePlacementMode}
          className={`${
            mobilePane === 'layers' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-[275px] h-full bg-[#11140F] lg:border-r border-white/10 flex-col text-white select-none flex-shrink-0 min-h-0`}
        />

        {/* Center Canvas Workspace */}
        <div
          ref={workspaceRef}
          className={`${
            mobilePane === 'canvas' ? 'flex' : 'hidden'
          } lg:flex flex-1 bg-[#171B18] overflow-y-auto overflow-x-auto relative flex-col min-h-0 pt-4 sm:pt-6 pb-24 lg:pb-28 px-3 sm:px-6 scroll-smooth`}
        >
          <div className="relative shrink-0 mx-auto my-auto">
            <CanvasFrame
              doc={doc}
              bp={ui.bp}
              frameWidth={ui.frameWidth}
              zoom={ui.zoom}
              isRotated={ui.isRotated}
              mode={ui.mode}
              onWidthChange={setFrameWidth}
              onRotateTablet={toggleRotateTablet}
              iframeRef={iframeRef}
            >
              {/* Selection and interaction overlay anchored directly over the iframe inside the device frame */}
              <CanvasOverlay
                doc={doc}
                bp={ui.bp}
                selection={ui.selection}
                selectedSubpart={ui.selectedSubpart}
                hoverId={ui.hoverId}
                zoom={ui.zoom}
                mode={ui.mode}
                iframeRef={iframeRef}
                onSelectNode={selectNode}
                onSelectSubpart={selectSubpart}
                onHoverNode={setHoverId}
                onCommitResize={handleCommitResize}
                onResetDimensionToHug={handleResetDimensionToHug}
                onReorderNode={reorderNode}
                onPlaceBeside={placeBeside}
                onSplitIntoRow={splitIntoRow}
                onMoveFreeNode={handleMoveFreeNode}
                onMoveSubpart={(nodeId, subpart, tx, ty) =>
                  updateSubpartStyle(nodeId, subpart, ui.bp, { translateX: tx, translateY: ty })
                }
                onCommitSubpartResize={(nodeId, subpart, dims) => {
                  const patch: Record<string, unknown> = {};
                  if (dims.width !== undefined) patch.width = { u: 'px', v: dims.width };
                  if (dims.height !== undefined) patch.height = { u: 'px', v: dims.height };
                  updateSubpartStyle(nodeId, subpart, ui.bp, patch);
                }}
                onResetSubpartDimension={(nodeId, subpart, dims) => {
                  const patch: Record<string, unknown> = {};
                  if (dims.width) patch.width = undefined;
                  if (dims.height) patch.height = undefined;
                  updateSubpartStyle(nodeId, subpart, ui.bp, patch);
                }}
                activePaletteDragType={paletteDragType}
                palettePlacementMode={palettePlacementMode}
                gridSnapEnabled={gridSnapEnabled}
                gridSize={8}
                onDropPaletteNode={handleDropPaletteNode}
              />
            </CanvasFrame>
          </div>

          {/* Floating AI Command Bar (Docked cleanly above bottom nav on mobile, floating center on desktop) */}
          <div className="fixed bottom-[64px] lg:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-lg pointer-events-auto">
            <div className="bg-[#11140F]/95 backdrop-blur-md border border-emerald-500/35 rounded-2xl p-1.5 sm:p-2 shadow-2xl flex items-center gap-1.5 sm:gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400 ml-2 flex-shrink-0 animate-pulse" />
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRunPrompt();
                  }
                }}
                disabled={isPrompting}
                placeholder="Ask AI to edit layout, theme, or copy..."
                className="flex-1 min-w-0 bg-transparent border-0 text-[12px] sm:text-[12.5px] text-white placeholder:text-white/40 focus:outline-hidden disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => handleRunPrompt()}
                disabled={isPrompting || !aiPrompt.trim()}
                className="px-3 sm:px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] sm:text-[11.5px] transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs shrink-0"
              >
                {isPrompting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span className="hidden xs:inline">Thinking...</span>
                  </>
                ) : (
                  <span>Prompt</span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Inspector Panel */}
        <div
          className={`${
            mobilePane === 'inspector' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-[280px] h-full shrink-0 min-h-0`}
        >
          <RightInspector
            doc={doc}
            selectedId={ui.selection[0]}
            selectedSubpart={ui.selectedSubpart}
            bp={ui.bp}
            activeTab={activeInspectorTab}
            onSelectTab={setActiveInspectorTab}
            onUpdateProps={updateNodeProps}
            onUpdateStyle={updateNodeStyle}
            onUpdateSubpartStyle={updateSubpartStyle}
            onResetSubpartStyles={resetSubpartStyles}
            onSelectSubpart={selectSubpart}
            onNudge={nudgeSelection}
            onDuplicateNode={duplicateNode}
            onSplitIntoRow={splitIntoRow}
            onToggleFreePosition={toggleNodeFreePosition}
            onResetOverride={resetNodeOverride}
            onCopyStyles={copyStylesToBreakpoint}
            onSelectNode={(id) => (id ? selectNode(id) : clearSelection())}
            onUpdateTokens={handleUpdateDocTokens}
            onRunPrompt={handleRunPrompt}
            isPrompting={isPrompting}
          />
        </div>
      </div>

      {/* 3. MOBILE / TABLET BOTTOM STUDIO DOCK (< 1024px) */}
      <nav className="lg:hidden h-14 bg-[#141815] border-t border-white/10 grid grid-cols-3 shrink-0 z-40">
        <button
          type="button"
          onClick={() => setMobilePane('layers')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            mobilePane === 'layers' ? 'text-emerald-400 bg-white/[0.04]' : 'text-white/60 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Layers &amp; Add</span>
        </button>

        <button
          type="button"
          onClick={() => setMobilePane('canvas')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
            mobilePane === 'canvas' ? 'text-emerald-400 bg-white/[0.04]' : 'text-white/60 hover:text-white'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Canvas</span>
        </button>

        <button
          type="button"
          onClick={() => setMobilePane('inspector')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer relative ${
            mobilePane === 'inspector' ? 'text-emerald-400 bg-white/[0.04]' : 'text-white/60 hover:text-white'
          }`}
        >
          <div className="relative">
            <SlidersHorizontal className="w-4 h-4" />
            {ui.selection.length > 0 && (
              <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </div>
          <span>Inspect &amp; AI</span>
        </button>
      </nav>
    </div>
  );
}
