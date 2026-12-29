'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Doc, Bp, NodeType } from '@/lib/builder/schema';
import { calculateDropTarget, DropTarget } from '@/lib/builder/drag-drop';
import { getSubpartLabel } from '@/lib/builder/subparts';

interface CanvasOverlayProps {
  doc: Doc;
  bp: Bp;
  selection: string[];
  selectedSubpart?: string | null;
  hoverId?: string;
  zoom: number;
  mode: 'edit' | 'preview';
  iframeRef: React.RefObject<HTMLIFrameElement>;
  onSelectNode: (id: string, multi?: boolean) => void;
  onSelectSubpart?: (nodeId: string, subpart: string | null) => void;
  onHoverNode: (id?: string, subpart?: string | null) => void;
  onCommitResize?: (nodeId: string, dims: { width?: number; height?: number }) => void;
  onResetDimensionToHug?: (nodeId: string, dims: { width?: boolean; height?: boolean }) => void;
  onReorderNode?: (id: string, parentId: string, targetIndex: number) => void;
  onPlaceBeside?: (sourceId: string, targetId: string, side: 'left' | 'right') => void;
  onSplitIntoRow?: (nodeId: string, slotSide: 'left' | 'right') => void;
  onMoveFreeNode?: (id: string, x: number, y: number) => void;
  onMoveSubpart?: (nodeId: string, subpart: string, translateX: number, translateY: number) => void;
  onCommitSubpartResize?: (nodeId: string, subpart: string, dims: { width?: number; height?: number }) => void;
  onResetSubpartDimension?: (nodeId: string, subpart: string, dims: { width?: boolean; height?: boolean }) => void;
  activePaletteDragType?: NodeType | null;
  palettePlacementMode?: 'flow' | 'free';
  gridSnapEnabled?: boolean;
  gridSize?: number;
  onDropPaletteNode?: (
    type: NodeType,
    target: { containerId?: string; index?: number; freeX?: number; freeY?: number; isFree: boolean }
  ) => void;
}

interface NodeRect {
  id: string;
  type: NodeType;
  name?: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

type ResizeHandleType = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface ResizeState {
  handle: ResizeHandleType;
  nodeId: string;
  startPointerX: number;
  startPointerY: number;
  startWidth: number;
  startHeight: number;
  aspectRatio: number;
  currentWidth: number;
  currentHeight: number;
}

interface DragMoveState {
  nodeId: string;
  isFree: boolean;
  startPointerX: number;
  startPointerY: number;
  initialNodeX: number;
  initialNodeY: number;
  currentDeltaX: number;
  currentDeltaY: number;
  dropTarget: DropTarget | null;
  hasMoved: boolean;
}

export function CanvasOverlay({
  doc,
  bp,
  selection,
  selectedSubpart = null,
  hoverId,
  zoom,
  mode,
  iframeRef,
  onSelectNode,
  onSelectSubpart,
  onHoverNode,
  onCommitResize,
  onResetDimensionToHug,
  onReorderNode,
  onPlaceBeside,
  onSplitIntoRow,
  onMoveFreeNode,
  onMoveSubpart,
  onCommitSubpartResize,
  onResetSubpartDimension,
  activePaletteDragType = null,
  palettePlacementMode = 'flow',
  gridSnapEnabled = true,
  gridSize = 8,
  onDropPaletteNode,
}: CanvasOverlayProps) {
  const snapCoord = (value: number, bypass: boolean) => {
    if (!gridSnapEnabled || bypass || gridSize <= 1) return Math.round(value);
    return Math.round(value / gridSize) * gridSize;
  };
  const [rects, setRects] = useState<Record<string, NodeRect>>({});
  const [subpartRects, setSubpartRects] = useState<Record<string, { top: number; left: number; width: number; height: number; nodeId: string; subpart: string }>>({});
  const [resizeState, setResizeState] = useState<ResizeState | null>(null);
  const [dragMoveState, setDragMoveState] = useState<DragMoveState | null>(null);
  const [subpartDragState, setSubpartDragState] = useState<{
    nodeId: string;
    subpart: string;
    startPointerX: number;
    startPointerY: number;
    initialTx: number;
    initialTy: number;
    deltaX: number;
    deltaY: number;
  } | null>(null);
  const [subpartResizeState, setSubpartResizeState] = useState<{
    handle: 'e' | 'w' | 's' | 'n' | 'se' | 'sw';
    nodeId: string;
    subpart: string;
    startPointerX: number;
    startPointerY: number;
    startWidth: number;
    startHeight: number;
    currentWidth: number;
    currentHeight: number;
  } | null>(null);
  const [paletteDropState, setPaletteDropState] = useState<{
    nodeType: NodeType;
    relX: number;
    relY: number;
    dropTarget: DropTarget | null;
    isFree: boolean;
  } | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const dragCandidateRef = useRef<{
    startX: number;
    startY: number;
    hitNodeIds: string[];
    hitSubpart: { nodeId: string; subpart: string } | null;
    shiftKey: boolean;
    pointerId: number;
  } | null>(null);

  // Scan iframe DOM for exact node bounding rects in iframe unscaled coordinates
  const updateRects = useCallback(() => {
    if (mode === 'preview') return;
    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentDocument) return;

    const iframeDoc = iframe.contentDocument;
    const elements = iframeDoc.querySelectorAll<HTMLElement>(
      '[class*="n_"], [data-node-id], section, main, h1, h2, h3, p, a, div, img, button, footer'
    );
    const newRects: Record<string, NodeRect> = {};

    elements.forEach((el) => {
      // Find matching node ID from className n_<id> or data-node-id
      const match = el.className?.match?.(/\bn_([a-z0-9_-]+)\b/);
      const nodeId = match ? match[1] : el.getAttribute('data-node-id');
      if (!nodeId || !doc.nodes[nodeId]) return;

      const r = el.getBoundingClientRect();
      const node = doc.nodes[nodeId];

      // Exact pixel coordinates relative to iframe document viewport
      newRects[nodeId] = {
        id: nodeId,
        type: node.type,
        name: node.name,
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      };
    });

    // Also measure every atomic [data-subpart] element for sub-node precision selection
    const newSubRects: Record<string, { top: number; left: number; width: number; height: number; nodeId: string; subpart: string }> = {};
    const subEls = iframeDoc.querySelectorAll<HTMLElement>('[data-subpart]');
    subEls.forEach((subEl) => {
      const part = subEl.getAttribute('data-subpart');
      if (!part) return;
      const host = subEl.closest('[class*="n_"]') as HTMLElement | null;
      const match = host?.className?.match?.(/\bn_([a-z0-9_-]+)\b/);
      const nodeId = match ? match[1] : null;
      if (!nodeId || !doc.nodes[nodeId]) return;
      const key = `${nodeId}:${part}`;
      if (newSubRects[key]) return; // keep first occurrence for repeated chips/rows
      const sr = subEl.getBoundingClientRect();
      if (sr.width < 1 && sr.height < 1) return;
      newSubRects[key] = {
        top: sr.top,
        left: sr.left,
        width: Math.max(8, sr.width),
        height: Math.max(8, sr.height),
        nodeId,
        subpart: part,
      };
    });

    setRects(newRects);
    setSubpartRects(newSubRects);
  }, [doc.nodes, iframeRef, mode]);

  // Keep rects synchronized with layout changes, scroll, resize, and DOM mutations
  useEffect(() => {
    updateRects();
    const interval = setInterval(updateRects, 200);

    const iframe = iframeRef.current;
    const cw = iframe?.contentWindow;
    const cd = iframe?.contentDocument;

    if (cw) {
      cw.addEventListener('scroll', updateRects, { passive: true });
      cw.addEventListener('resize', updateRects, { passive: true });
    }
    if (cd) {
      cd.addEventListener('scroll', updateRects, { passive: true });
    }

    let observer: MutationObserver | null = null;
    if (cd?.body) {
      observer = new MutationObserver(() => updateRects());
      observer.observe(cd.body, { attributes: true, childList: true, subtree: true });
    }

    // Global cancel/clear handler for drag indicators on Escape or window blur
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDragMoveState(null);
        setResizeState(null);
        dragCandidateRef.current = null;
      }
    };
    const handleGlobalBlur = () => {
      setDragMoveState(null);
      setResizeState(null);
      dragCandidateRef.current = null;
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    window.addEventListener('blur', handleGlobalBlur);

    return () => {
      clearInterval(interval);
      window.removeEventListener('keydown', handleGlobalKeyDown);
      window.removeEventListener('blur', handleGlobalBlur);
      if (cw) {
        cw.removeEventListener('scroll', updateRects);
        cw.removeEventListener('resize', updateRects);
      }
      if (cd) {
        cd.removeEventListener('scroll', updateRects);
      }
      observer?.disconnect();
    };
  }, [updateRects, iframeRef]);

  // Unified pointer down: record start point, hit-tested nodes, and capture pointer
  const handlePointerDown = (e: React.PointerEvent) => {
    if (mode === 'preview' || resizeState) return;
    if (e.button !== 0) return; // Only primary mouse button

    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentDocument) return;

    const iframeRect = iframe.getBoundingClientRect();
    const relX = (e.clientX - iframeRect.left) / zoom;
    const relY = (e.clientY - iframeRect.top) / zoom;

    const elements = iframe.contentDocument.elementsFromPoint(relX, relY);
    const hitNodeIds: string[] = [];
    let hitSubpart: { nodeId: string; subpart: string } | null = null;
    for (const el of elements) {
      if (!hitSubpart) {
        const subEl = (el as HTMLElement).closest?.('[data-subpart]') as HTMLElement | null;
        if (subEl) {
          const part = subEl.getAttribute('data-subpart');
          const host = subEl.closest?.('[class*="n_"]') as HTMLElement | null;
          const hm = host?.className?.match?.(/\bn_([a-z0-9_-]+)\b/);
          if (part && hm && doc.nodes[hm[1]]) {
            hitSubpart = { nodeId: hm[1], subpart: part };
          }
        }
      }
      const match = el.className?.match?.(/\bn_([a-z0-9_-]+)\b/);
      const nodeId = match ? match[1] : el.getAttribute('data-node-id');
      if (nodeId && doc.nodes[nodeId] && !hitNodeIds.includes(nodeId)) {
        hitNodeIds.push(nodeId);
      }
    }

    try {
      (overlayRef.current as HTMLElement)?.setPointerCapture(e.pointerId);
    } catch {}

    dragCandidateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      hitNodeIds,
      hitSubpart,
      shiftKey: e.shiftKey,
      pointerId: e.pointerId,
    };
  };

  // Active drag move calculation for free frames and auto-layout drop targets
  const handleActiveDragMove = (e: React.PointerEvent) => {
    if (!dragMoveState) return;

    const deltaX = (e.clientX - dragMoveState.startPointerX) / zoom;
    const deltaY = (e.clientY - dragMoveState.startPointerY) / zoom;

    if (dragMoveState.isFree) {
      const snappedDx = snapCoord(dragMoveState.initialNodeX + deltaX, e.altKey) - dragMoveState.initialNodeX;
      const snappedDy = snapCoord(dragMoveState.initialNodeY + deltaY, e.altKey) - dragMoveState.initialNodeY;
      setDragMoveState((prev) =>
        prev
          ? {
              ...prev,
              hasMoved: true,
              currentDeltaX: snappedDx,
              currentDeltaY: snappedDy,
            }
          : null
      );
    } else {
      const iframe = iframeRef.current;
      if (iframe?.contentDocument) {
        const iframeRect = iframe.getBoundingClientRect();
        const relX = (e.clientX - iframeRect.left) / zoom;
        const relY = (e.clientY - iframeRect.top) / zoom;

        const elementsAtPoint = Array.from(
          iframe.contentDocument.elementsFromPoint(relX, relY)
        );

        const drop = calculateDropTarget({
          doc,
          source: {
            type: 'canvas',
            nodeType: doc.nodes[dragMoveState.nodeId]?.type || 'stack',
            nodeId: dragMoveState.nodeId,
          },
          relX,
          relY,
          zoom: 1, // relX and relY are in unscaled iframe coordinates
          elementsAtPoint,
          nodeRects: rects,
        });

        setDragMoveState((prev) =>
          prev
            ? {
                ...prev,
                hasMoved: true,
                currentDeltaX: deltaX,
                currentDeltaY: deltaY,
                dropTarget: drop,
              }
            : null
        );
      }
    }
  };

  // Unified pointer move: handles resize, active drag, drag threshold initiation, or hover
  const handlePointerMove = (e: React.PointerEvent) => {
    if (mode === 'preview') return;
    if (resizeState) {
      handleResizePointerMove(e);
      return;
    }

    if (subpartResizeState) {
      const dx = (e.clientX - subpartResizeState.startPointerX) / zoom;
      const dy = (e.clientY - subpartResizeState.startPointerY) / zoom;
      const h = subpartResizeState.handle;
      let nextW = subpartResizeState.startWidth;
      let nextH = subpartResizeState.startHeight;
      if (h === 'e' || h === 'se') nextW += dx;
      if (h === 'w' || h === 'sw') nextW -= dx;
      if (h === 's' || h === 'se' || h === 'sw') nextH += dy;
      if (h === 'n') nextH -= dy;
      const snapResize = gridSnapEnabled && !e.altKey;
      nextW = Math.max(24, snapResize ? Math.round(nextW / gridSize) * gridSize : Math.round(nextW));
      nextH = Math.max(16, snapResize ? Math.round(nextH / gridSize) * gridSize : Math.round(nextH));
      setSubpartResizeState((prev) => (prev ? { ...prev, currentWidth: nextW, currentHeight: nextH } : null));
      return;
    }

    if (subpartDragState) {
      const rawDx = (e.clientX - subpartDragState.startPointerX) / zoom;
      const rawDy = (e.clientY - subpartDragState.startPointerY) / zoom;
      // Snap to 8px design grid by default; hold Alt (or turn off Grid Snap) for 1px free placement
      const bypassSnap = e.altKey || !gridSnapEnabled;
      const deltaX = bypassSnap
        ? Math.round(rawDx)
        : snapCoord(subpartDragState.initialTx + rawDx, false) - subpartDragState.initialTx;
      const deltaY = bypassSnap
        ? Math.round(rawDy)
        : snapCoord(subpartDragState.initialTy + rawDy, false) - subpartDragState.initialTy;
      setSubpartDragState((prev) => (prev ? { ...prev, deltaX, deltaY } : null));
      return;
    }

    if (dragMoveState) {
      handleActiveDragMove(e);
      return;
    }

    if (dragCandidateRef.current) {
      const dx = e.clientX - dragCandidateRef.current.startX;
      const dy = e.clientY - dragCandidateRef.current.startY;
      if (Math.hypot(dx, dy) > 3) {
        // If user drags an already-selected atomic subpart, nudge it freely via translateX/Y
        if (selectedSubpart && selection[0]) {
          const spNode = doc.nodes[selection[0]];
          const spStyle = spNode?.subpartStyles?.[selectedSubpart];
          const initTx = spStyle?.[bp]?.translateX ?? spStyle?.mobile?.translateX ?? 0;
          const initTy = spStyle?.[bp]?.translateY ?? spStyle?.mobile?.translateY ?? 0;
          setSubpartDragState({
            nodeId: selection[0],
            subpart: selectedSubpart,
            startPointerX: dragCandidateRef.current.startX,
            startPointerY: dragCandidateRef.current.startY,
            initialTx: initTx,
            initialTy: initTy,
            deltaX: Math.round(dx / zoom),
            deltaY: Math.round(dy / zoom),
          });
          return;
        }
        // Pointer moved > 3px: initiate node dragging!
        const { hitNodeIds } = dragCandidateRef.current;
        const selectedHit = hitNodeIds.find((id) => selection.includes(id));
        const dragTargetId = selectedHit || hitNodeIds[0];

        if (dragTargetId) {
          const node = doc.nodes[dragTargetId];
          if (node && !node.locked) {
            if (!selection.includes(dragTargetId)) {
              onSelectNode(dragTargetId, false);
            }
            const parentNode = node.parent ? doc.nodes[node.parent] : null;
            const isFree =
              parentNode?.type === 'free' ||
              node.style[bp]?.position === 'absolute' ||
              node.style.mobile?.position === 'absolute' ||
              e.altKey;

            const nodeRect = rects[dragTargetId];
            const parentRect = node.parent && rects[node.parent] ? rects[node.parent] : null;
            const currentComputedX = parentRect && nodeRect
              ? Math.round(nodeRect.left - parentRect.left)
              : Math.round(nodeRect?.left ?? 0);
            const currentComputedY = parentRect && nodeRect
              ? Math.round(nodeRect.top - parentRect.top)
              : Math.round(nodeRect?.top ?? 0);

            const initialX = node.style[bp]?.x ?? node.style.mobile?.x ?? currentComputedX;
            const initialY = node.style[bp]?.y ?? node.style.mobile?.y ?? currentComputedY;

            setDragMoveState({
              nodeId: dragTargetId,
              isFree,
              startPointerX: dragCandidateRef.current.startX,
              startPointerY: dragCandidateRef.current.startY,
              initialNodeX: initialX,
              initialNodeY: initialY,
              currentDeltaX: dx / zoom,
              currentDeltaY: dy / zoom,
              dropTarget: null,
              hasMoved: true,
            });
            return;
          }
        }
      }
      return;
    }

    // Hover hit-testing
    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentDocument) return;

    const iframeRect = iframe.getBoundingClientRect();
    const relX = (e.clientX - iframeRect.left) / zoom;
    const relY = (e.clientY - iframeRect.top) / zoom;

    const elements = iframe.contentDocument.elementsFromPoint(relX, relY);
    for (const el of elements) {
      const match = el.className?.match?.(/\bn_([a-z0-9_-]+)\b/);
      const nodeId = match ? match[1] : el.getAttribute('data-node-id');
      if (nodeId && doc.nodes[nodeId]) {
        onHoverNode(nodeId);
        return;
      }
    }
    onHoverNode(undefined);
  };

  // Unified pointer up: handles resize completion, drag drop commit, or click selection cycling
  const handlePointerUp = (e: React.PointerEvent) => {
    if (resizeState) {
      handleResizePointerUp(e);
      return;
    }

    if (subpartResizeState) {
      e.stopPropagation();
      try {
        (overlayRef.current as HTMLElement)?.releasePointerCapture(e.pointerId);
      } catch {}
      const { handle, nodeId, subpart, currentWidth, currentHeight } = subpartResizeState;
      const hasW = handle === 'e' || handle === 'w' || handle === 'se' || handle === 'sw';
      const hasH = handle === 's' || handle === 'n' || handle === 'se' || handle === 'sw';
      onCommitSubpartResize?.(nodeId, subpart, {
        width: hasW ? currentWidth : undefined,
        height: hasH ? currentHeight : undefined,
      });
      setSubpartResizeState(null);
      dragCandidateRef.current = null;
      return;
    }

    if (dragCandidateRef.current) {
      const { pointerId, hitNodeIds, hitSubpart, shiftKey } = dragCandidateRef.current;
      try {
        (overlayRef.current as HTMLElement)?.releasePointerCapture(pointerId);
      } catch {}

      if (subpartDragState) {
        const finalTx = Math.max(-500, Math.min(500, Math.round(subpartDragState.initialTx + subpartDragState.deltaX)));
        const finalTy = Math.max(-500, Math.min(500, Math.round(subpartDragState.initialTy + subpartDragState.deltaY)));
        onMoveSubpart?.(subpartDragState.nodeId, subpartDragState.subpart, finalTx, finalTy);
        setSubpartDragState(null);
        dragCandidateRef.current = null;
        return;
      }

      if (dragMoveState && dragMoveState.hasMoved) {
        // Commit drag gesture — support free move (snapped to grid unless Alt held), side-by-side placement, row split, and reorder
        if (dragMoveState.isFree) {
          const finalX = snapCoord(dragMoveState.initialNodeX + dragMoveState.currentDeltaX, e.altKey);
          const finalY = snapCoord(dragMoveState.initialNodeY + dragMoveState.currentDeltaY, e.altKey);
          onMoveFreeNode?.(dragMoveState.nodeId, finalX, finalY);
        } else if (
          dragMoveState.dropTarget &&
          dragMoveState.dropTarget.isValid &&
          (dragMoveState.dropTarget.placement === 'beside-left' || dragMoveState.dropTarget.placement === 'beside-right') &&
          dragMoveState.dropTarget.targetSiblingId
        ) {
          onPlaceBeside?.(
            dragMoveState.nodeId,
            dragMoveState.dropTarget.targetSiblingId,
            dragMoveState.dropTarget.placement === 'beside-left' ? 'left' : 'right'
          );
        } else if (
          Math.abs(dragMoveState.currentDeltaX) > 64 &&
          Math.abs(dragMoveState.currentDeltaY) < 42 &&
          onSplitIntoRow
        ) {
          // Dragged clearly left/right in a column container -> open a companion slot right beside it!
          const slotSide: 'left' | 'right' = dragMoveState.currentDeltaX > 0 ? 'left' : 'right';
          onSplitIntoRow(dragMoveState.nodeId, slotSide);
        } else if (dragMoveState.dropTarget && dragMoveState.dropTarget.isValid) {
          onReorderNode?.(
            dragMoveState.nodeId,
            dragMoveState.dropTarget.containerId,
            dragMoveState.dropTarget.index
          );
        }
      } else {
        // Pointer moved <= 3px: IT IS A CLICK!
        if (hitNodeIds.length === 0) {
          // Empty canvas click clears selection
          onSelectNode('', false);
        } else if (hitSubpart && !shiftKey && onSelectSubpart) {
          // If clicking an already-selected subpart, step up to its parent node
          if (selection[0] === hitSubpart.nodeId && selectedSubpart === hitSubpart.subpart) {
            onSelectSubpart(hitSubpart.nodeId, null);
          } else {
            onSelectSubpart(hitSubpart.nodeId, hitSubpart.subpart);
          }
        } else {
          const deepest = hitNodeIds[0];
          const currentSelected = selection[0];

          if (shiftKey) {
            onSelectNode(deepest, true);
          } else if (!currentSelected || !hitNodeIds.includes(currentSelected)) {
            // Select the deepest child under cursor
            onSelectNode(deepest, false);
          } else {
            const currentIndex = hitNodeIds.indexOf(currentSelected);
            if (currentIndex !== 0) {
              // An ancestor was selected and user clicked a child: select the deepest child
              onSelectNode(deepest, false);
            } else {
              // Deepest child was already selected: cycle to parent
              const nextIndex = (currentIndex + 1) % hitNodeIds.length;
              onSelectNode(hitNodeIds[nextIndex], false);
            }
          }
        }
      }

      dragCandidateRef.current = null;
      setDragMoveState(null);
    }
  };

  // Double click container to select first child (spec 6.3)
  const handleDoubleClick = (e: React.MouseEvent) => {
    if (mode === 'preview') return;
    const currentSelected = selection[0];
    if (!currentSelected) return;
    const node = doc.nodes[currentSelected];
    if (node && node.children && node.children.length > 0) {
      onSelectNode(node.children[0], false);
    }
  };

  // --- 1. RESIZE HANDLERS ---
  const handleResizePointerDown = (
    e: React.PointerEvent,
    nodeId: string,
    handle: ResizeHandleType,
    rect: NodeRect
  ) => {
    e.stopPropagation();
    try {
      (overlayRef.current as HTMLElement)?.setPointerCapture(e.pointerId);
    } catch {}

    const safeWidth = Math.max(1, rect.width);
    const safeHeight = Math.max(1, rect.height);
    setResizeState({
      handle,
      nodeId,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startWidth: safeWidth,
      startHeight: safeHeight,
      aspectRatio: safeWidth / safeHeight,
      currentWidth: Math.round(safeWidth),
      currentHeight: Math.round(safeHeight),
    });
  };

  const handleResizePointerMove = (e: React.PointerEvent) => {
    if (!resizeState) return;
    e.stopPropagation();

    const deltaX = (e.clientX - resizeState.startPointerX) / zoom;
    const deltaY = (e.clientY - resizeState.startPointerY) / zoom;

    const hasE = ['e', 'se', 'ne'].includes(resizeState.handle);
    const hasW = ['w', 'sw', 'nw'].includes(resizeState.handle);
    const hasS = ['s', 'se', 'sw'].includes(resizeState.handle);
    const hasN = ['n', 'ne', 'nw'].includes(resizeState.handle);

    let newWidth = resizeState.startWidth;
    let newHeight = resizeState.startHeight;

    if (hasE) newWidth = resizeState.startWidth + deltaX;
    if (hasW) newWidth = resizeState.startWidth - deltaX;
    if (hasS) newHeight = resizeState.startHeight + deltaY;
    if (hasN) newHeight = resizeState.startHeight - deltaY;

    // Shift-drag locks aspect ratio
    if (e.shiftKey) {
      if ((hasE || hasW) && (hasS || hasN)) {
        const scale = Math.max(newWidth / resizeState.startWidth, newHeight / resizeState.startHeight);
        newWidth = Math.round(resizeState.startWidth * scale);
        newHeight = Math.round(resizeState.startHeight * scale);
      } else if (hasE || hasW) {
        newHeight = Math.round(newWidth / resizeState.aspectRatio);
      } else if (hasS || hasN) {
        newWidth = Math.round(newHeight * resizeState.aspectRatio);
      }
    }

    const targetNode = doc.nodes[resizeState.nodeId];
    const minW =
      targetNode && ['priceItem', 'card', 'contact', 'button', 'linkRow'].includes(targetNode.type)
        ? 120
        : targetNode && ['heading', 'text'].includes(targetNode.type)
        ? 64
        : 24;
    const minH = 24;
    const snapResize = gridSnapEnabled && !e.altKey;
    newWidth = Math.max(minW, snapResize ? Math.round(newWidth / gridSize) * gridSize : Math.round(newWidth));
    newHeight = Math.max(minH, snapResize ? Math.round(newHeight / gridSize) * gridSize : Math.round(newHeight));

    setResizeState((prev) =>
      prev ? { ...prev, currentWidth: newWidth, currentHeight: newHeight } : null
    );
  };

  const handleResizePointerUp = (e: React.PointerEvent) => {
    if (!resizeState) return;
    e.stopPropagation();
    try {
      (overlayRef.current as HTMLElement)?.releasePointerCapture(e.pointerId);
    } catch {}

    const { handle, nodeId, currentWidth, currentHeight } = resizeState;
    const hasHoriz = ['e', 'w', 'se', 'sw', 'ne', 'nw'].includes(handle);
    const hasVert = ['s', 'n', 'se', 'sw', 'ne', 'nw'].includes(handle);
    const resizedNode = doc.nodes[nodeId];
    const isFlowTextNode =
      resizedNode && ['heading', 'text', 'priceItem', 'card', 'contact'].includes(resizedNode.type);

    // Commit as ONE undo step on pointer up; keep natural height for horizontal resizes of text-flow blocks
    onCommitResize?.(nodeId, {
      width: hasHoriz ? currentWidth : undefined,
      height: hasVert && !(isFlowTextNode && !['s', 'n'].includes(handle)) ? currentHeight : undefined,
    });

    setResizeState(null);
  };

  const handleDoubleClickHandle = (
    e: React.MouseEvent,
    nodeId: string,
    handle: ResizeHandleType
  ) => {
    e.stopPropagation();
    const hasHoriz = ['e', 'w', 'se', 'sw', 'ne', 'nw'].includes(handle);
    const hasVert = ['s', 'n', 'se', 'sw', 'ne', 'nw'].includes(handle);

    // Double-clicking a handle returns dimension to 'hug'
    onResetDimensionToHug?.(nodeId, {
      width: hasHoriz,
      height: hasVert,
    });
  };

  // HTML5 Drag & Drop handlers for inserting elements directly from LeftPanel onto any canvas position
  const handleCanvasDragOver = (e: React.DragEvent) => {
    if (mode === 'preview') return;
    const hasCustomMime = e.dataTransfer.types.includes('application/x-builder-node-type');
    const nodeType = activePaletteDragType || (hasCustomMime ? 'heading' : null);
    if (!nodeType) return;

    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';

    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentDocument) return;

    const iframeRect = iframe.getBoundingClientRect();
    const relX = (e.clientX - iframeRect.left) / zoom;
    const relY = (e.clientY - iframeRect.top) / zoom;

    const elementsAtPoint = Array.from(iframe.contentDocument.elementsFromPoint(relX, relY));
    const drop = calculateDropTarget({
      doc,
      source: { type: 'palette', nodeType },
      relX,
      relY,
      zoom: 1,
      elementsAtPoint,
      nodeRects: rects,
    });

    const targetIsFreeFrame = drop?.containerId ? doc.nodes[drop.containerId]?.type === 'free' : false;
    const isFree = (palettePlacementMode === 'free' || e.altKey || targetIsFreeFrame) && nodeType !== 'section';

    setPaletteDropState({
      nodeType,
      relX,
      relY,
      dropTarget: drop,
      isFree,
    });
  };

  const handleCanvasDragLeave = (e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (!overlayRef.current || (related && overlayRef.current.contains(related))) return;
    setPaletteDropState(null);
  };

  const handleCanvasDrop = (e: React.DragEvent) => {
    if (mode === 'preview') return;
    const mimeType = e.dataTransfer.getData('application/x-builder-node-type') as NodeType;
    const nodeType = (mimeType || activePaletteDragType) as NodeType | null;
    setPaletteDropState(null);
    if (!nodeType) return;

    e.preventDefault();
    e.stopPropagation();

    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentDocument) {
      onDropPaletteNode?.(nodeType, { isFree: false });
      return;
    }

    const iframeRect = iframe.getBoundingClientRect();
    const relX = (e.clientX - iframeRect.left) / zoom;
    const relY = (e.clientY - iframeRect.top) / zoom;

    const elementsAtPoint = Array.from(iframe.contentDocument.elementsFromPoint(relX, relY));
    const drop = calculateDropTarget({
      doc,
      source: { type: 'palette', nodeType },
      relX,
      relY,
      zoom: 1,
      elementsAtPoint,
      nodeRects: rects,
    });

    const targetIsFreeFrame = drop?.containerId ? doc.nodes[drop.containerId]?.type === 'free' : false;
    const isFree = (palettePlacementMode === 'free' || e.altKey || targetIsFreeFrame) && nodeType !== 'section';

    const containerRect = drop?.containerId ? rects[drop.containerId] : undefined;
    const freeX = Math.max(0, Math.round(containerRect ? relX - containerRect.left : relX));
    const freeY = Math.max(0, Math.round(containerRect ? relY - containerRect.top : relY));

    onDropPaletteNode?.(nodeType, {
      containerId: drop?.containerId,
      index: drop?.index,
      freeX,
      freeY,
      isFree,
    });
  };

  if (mode === 'preview') return null;

  return (
    <div
      ref={overlayRef}
      onPointerMove={resizeState ? handleResizePointerMove : handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerDown={handlePointerDown}
      onDoubleClick={handleDoubleClick}
      onDragOver={handleCanvasDragOver}
      onDragLeave={handleCanvasDragLeave}
      onDrop={handleCanvasDrop}
      onWheel={(e) => {
        // Forward trackpad/mousewheel scroll into iframe
        const iframe = iframeRef.current;
        if (iframe && iframe.contentWindow) {
          iframe.contentWindow.scrollBy({
            top: e.deltaY,
            left: e.deltaX,
            behavior: 'auto',
          });
          updateRects();
        }
      }}
      onPointerLeave={() => {
        // Clear drag candidate if pointer leaves window or overlay without moving
        if (!dragMoveState?.hasMoved && !resizeState) {
          setDragMoveState(null);
          dragCandidateRef.current = null;
        }
      }}
      className="absolute inset-0 pointer-events-auto z-20 select-none overflow-hidden"
    >
      {/* 00. Design Grid Overlay (visible whenever dragging/resizing with Grid Snap active so elements conform cleanly) */}
      {gridSnapEnabled && (dragMoveState?.hasMoved || subpartDragState || resizeState || subpartResizeState || paletteDropState) && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(16,185,129,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.16) 1px, transparent 1px)',
            backgroundSize: `${gridSize * 2}px ${gridSize * 2}px`,
          }}
        >
          {/* Center vertical axis guide */}
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-px bg-emerald-400/35" />
          {/* 3-column guide lines */}
          <div className="absolute top-0 bottom-0 left-1/3 -translate-x-1/2 w-px bg-emerald-400/15" />
          <div className="absolute top-0 bottom-0 left-2/3 -translate-x-1/2 w-px bg-emerald-400/15" />
        </div>
      )}

      {/* 0. Palette Drag-Over Preview Indicator */}
      {paletteDropState && (
        <>
          {paletteDropState.dropTarget?.highlightRect && (
            <div
              className="absolute border-2 border-dashed border-emerald-400 bg-emerald-500/10 pointer-events-none rounded-lg z-30"
              style={{
                top: `${paletteDropState.dropTarget.highlightRect.top}px`,
                left: `${paletteDropState.dropTarget.highlightRect.left}px`,
                width: `${paletteDropState.dropTarget.highlightRect.width}px`,
                height: `${paletteDropState.dropTarget.highlightRect.height}px`,
              }}
            />
          )}
          {!paletteDropState.isFree && paletteDropState.dropTarget?.lineRect && (
            <div
              className="absolute bg-emerald-400 rounded-full z-40 pointer-events-none shadow-md animate-pulse"
              style={{
                top: `${paletteDropState.dropTarget.lineRect.top}px`,
                left: `${paletteDropState.dropTarget.lineRect.left}px`,
                width: `${paletteDropState.dropTarget.lineRect.width}px`,
                height: `${paletteDropState.dropTarget.lineRect.height}px`,
              }}
            />
          )}
          <div
            className="absolute z-50 pointer-events-none px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10.5px] font-mono font-bold shadow-lg whitespace-nowrap"
            style={{
              left: `${Math.max(8, paletteDropState.relX)}px`,
              top: `${Math.max(8, paletteDropState.relY - 26)}px`,
            }}
          >
            + Drop {paletteDropState.nodeType} {paletteDropState.isFree ? '@ X/Y' : 'here'}
          </div>
        </>
      )}
      {/* 1. Drop Target Container Highlight */}
      {dragMoveState?.hasMoved && dragMoveState.dropTarget?.highlightRect && (
        <div
          className="absolute border-2 border-dashed border-blue-400 bg-blue-500/10 pointer-events-none rounded-lg z-30 transition-all duration-75"
          style={{
            top: `${dragMoveState.dropTarget.highlightRect.top}px`,
            left: `${dragMoveState.dropTarget.highlightRect.left}px`,
            width: `${dragMoveState.dropTarget.highlightRect.width}px`,
            height: `${dragMoveState.dropTarget.highlightRect.height}px`,
          }}
        />
      )}

      {/* 2. Drop Target Insertion Line / Side-by-Side Ghost Slot Indicator */}
      {dragMoveState?.hasMoved && dragMoveState.dropTarget?.lineRect && (() => {
        const dt = dragMoveState.dropTarget;
        const isBeside = dt.placement === 'beside-left' || dt.placement === 'beside-right';
        const cRect = rects[dt.containerId];
        const sibRect = dt.targetSiblingId ? rects[dt.targetSiblingId] : undefined;
        let ghostSlot: { top: number; left: number; width: number; height: number } | null = null;
        if (isBeside && sibRect) {
          const halfW = cRect ? Math.max(72, Math.round((cRect.width - 10) / 2)) : Math.max(72, Math.round(sibRect.width / 2));
          if (dt.placement === 'beside-right') {
            const avail = cRect ? cRect.left + cRect.width - (sibRect.left + sibRect.width + 8) : halfW;
            const slotW = avail >= 56 ? avail : halfW;
            const slotLeft = avail >= 56 ? sibRect.left + sibRect.width + 8 : sibRect.left + sibRect.width - halfW;
            ghostSlot = { top: sibRect.top, left: slotLeft, width: slotW, height: sibRect.height };
          } else {
            const avail = cRect ? sibRect.left - 8 - cRect.left : halfW;
            const slotW = avail >= 56 ? avail : halfW;
            const slotLeft = avail >= 56 ? cRect!.left : sibRect.left;
            ghostSlot = { top: sibRect.top, left: slotLeft, width: slotW, height: sibRect.height };
          }
        }
        return (
          <>
            {ghostSlot && (
              <div
                className="absolute z-30 pointer-events-none rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-500/18 flex items-center justify-center"
                style={{
                  top: `${ghostSlot.top}px`,
                  left: `${ghostSlot.left}px`,
                  width: `${ghostSlot.width}px`,
                  height: `${ghostSlot.height}px`,
                }}
              >
                <span className="px-2 py-0.5 rounded bg-emerald-600/95 text-white text-[9.5px] font-mono font-bold shadow whitespace-nowrap">
                  Drop beside
                </span>
              </div>
            )}
            <div
              className={`absolute rounded-full z-40 pointer-events-none shadow-md animate-pulse ${
                isBeside ? 'bg-emerald-400' : 'bg-blue-500'
              }`}
              style={{
                top: `${dt.lineRect!.top}px`,
                left: `${dt.lineRect!.left}px`,
                width: `${dt.lineRect!.width}px`,
                height: `${dt.lineRect!.height}px`,
              }}
            />
            {isBeside && (
              <div
                className="absolute z-50 pointer-events-none px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9.5px] font-mono font-bold shadow-lg whitespace-nowrap"
                style={{
                  top: `${Math.max(4, dt.lineRect!.top - 22)}px`,
                  left: `${Math.max(4, Math.min(dt.lineRect!.left - 34, (cRect?.left ?? 0) + (cRect?.width ?? 360) - 108))}px`,
                }}
              >
                {dt.placement === 'beside-left' ? '← Place beside' : 'Place beside →'}
              </div>
            )}
          </>
        );
      })()}

      {/* 2B. Horizontal Drag-to-Split-Row Hint (anchored cleanly above the active container edge) */}
      {dragMoveState?.hasMoved &&
        !dragMoveState.isFree &&
        Math.abs(dragMoveState.currentDeltaX) > 64 &&
        Math.abs(dragMoveState.currentDeltaY) < 42 &&
        dragMoveState.dropTarget?.placement !== 'beside-left' &&
        dragMoveState.dropTarget?.placement !== 'beside-right' &&
        rects[dragMoveState.nodeId] && (
          <div
            className="absolute z-50 pointer-events-none px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-bold shadow-lg whitespace-nowrap"
            style={{
              top: `${Math.max(8, rects[dragMoveState.nodeId].top + rects[dragMoveState.nodeId].height + 6)}px`,
              left: `${Math.max(6, Math.min(rects[dragMoveState.nodeId].left, 180))}px`,
            }}
          >
            {dragMoveState.currentDeltaX > 0 ? 'Split row · slot on left →' : '← Split row · slot on right'}
          </div>
        )}

      {/* 3. Hover Box Outline */}
      {hoverId && rects[hoverId] && !selection.includes(hoverId) && !resizeState && !dragMoveState?.hasMoved && (
        <div
          className="absolute border border-blue-400/80 bg-blue-500/5 pointer-events-none transition-all duration-75 rounded-xs"
          style={{
            top: `${rects[hoverId].top}px`,
            left: `${rects[hoverId].left}px`,
            width: `${rects[hoverId].width}px`,
            height: `${rects[hoverId].height}px`,
          }}
        >
          <div
            className="absolute px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-mono leading-none flex items-center gap-1 shadow-xs pointer-events-none"
            style={{
              top: rects[hoverId].top < 20 ? '0px' : '-20px',
              left: '0px',
            }}
          >
            <span>{rects[hoverId].type}</span>
          </div>
        </div>
      )}

      {/* 4. Selected Node Boxes & Interactive Handles */}
      {selection.map((id) => {
        const r = rects[id];
        if (!r) return null;
        const node = doc.nodes[id];
        if (!node) return null;

        const isResizing = resizeState?.nodeId === id;
        const isDragging = dragMoveState?.nodeId === id && dragMoveState.hasMoved;

        const boxWidth = isResizing ? resizeState.currentWidth : r.width;
        const boxHeight = isResizing ? resizeState.currentHeight : r.height;

        let boxLeft = r.left;
        let boxTop = r.top;

        if (isDragging) {
          boxLeft += dragMoveState.currentDeltaX;
          boxTop += dragMoveState.currentDeltaY;
        }

        return (
          <div
            key={id}
            className={`absolute border-2 border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-500/5 rounded-xs select-none pointer-events-none ${
              isDragging ? 'opacity-80 shadow-2xl z-40' : 'z-30'
            }`}
            style={{
              top: `${boxTop}px`,
              left: `${boxLeft}px`,
              width: `${boxWidth}px`,
              height: `${boxHeight}px`,
            }}
          >
            {/* Selection Label Chip — compact single-line so it never obscures the drop zone or clips past right edge */}
            <div
              className="absolute px-2 py-0.5 rounded-t-md bg-emerald-600 text-white text-[10px] font-semibold font-mono leading-tight flex items-center gap-1 shadow-sm pointer-events-none whitespace-nowrap max-w-[180px] overflow-hidden"
              style={{
                top: r.top < 24 ? '0px' : '-21px',
                ...(boxLeft + 180 > (rects[doc.root]?.width ?? 390) ? { right: '0px' } : { left: '0px' }),
              }}
            >
              <span className="capitalize shrink-0">{r.type}</span>
              {r.name && <span className="opacity-75 font-normal truncate">({r.name})</span>}
              {node.locked && <span className="text-[9px] opacity-90 font-bold shrink-0">🔒</span>}
            </div>

            {/* Live Size Pill During Resize */}
            {isResizing && (
              <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-black/90 text-white text-[10.5px] font-mono whitespace-nowrap shadow-md pointer-events-none z-50">
                {boxWidth} × {boxHeight} px
              </div>
            )}

            {/* Live Free Coordinate Pill During Drag */}
            {isDragging && dragMoveState.isFree && (
              <div className="absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-black/90 text-white text-[10.5px] font-mono whitespace-nowrap shadow-md pointer-events-none z-50">
                X: {Math.round(dragMoveState.initialNodeX + dragMoveState.currentDeltaX)}px, Y: {Math.round(dragMoveState.initialNodeY + dragMoveState.currentDeltaY)}px · {gridSnapEnabled ? '8px Grid (Alt=Free)' : 'Free'}
              </div>
            )}

            {/* Interactive Corner and Edge Resize Handles (Only for unlocked nodes) */}
            {!node.locked && (
              <>
                {/* NW Corner */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 'nw', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 'nw')}
                  className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-nwse-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize (Shift for aspect ratio, double-click to hug)"
                />

                {/* N Edge */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 'n', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 'n')}
                  className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-ns-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize height (double-click to hug)"
                />

                {/* NE Corner */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 'ne', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 'ne')}
                  className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-nesw-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize (Shift for aspect ratio, double-click to hug)"
                />

                {/* E Edge */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 'e', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 'e')}
                  className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-ew-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize width (double-click to hug)"
                />

                {/* SE Corner */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 'se', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 'se')}
                  className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-nwse-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize (Shift for aspect ratio, double-click to hug)"
                />

                {/* S Edge */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 's', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 's')}
                  className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-ns-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize height (double-click to hug)"
                />

                {/* SW Corner */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 'sw', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 'sw')}
                  className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-nesw-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize (Shift for aspect ratio, double-click to hug)"
                />

                {/* W Edge */}
                <div
                  onPointerDown={(e) => handleResizePointerDown(e, id, 'w', r)}
                  onPointerMove={resizeState ? handleResizePointerMove : undefined}
                  onPointerUp={resizeState ? handleResizePointerUp : undefined}
                  onDoubleClick={(e) => handleDoubleClickHandle(e, id, 'w')}
                  className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-3 bg-white border-2 border-emerald-600 rounded-xs cursor-ew-resize hover:scale-125 transition-transform z-40 shadow-xs pointer-events-auto"
                  title="Drag to resize width (double-click to hug)"
                />
              </>
            )}
          </div>
        );
      })}

      {/* 5. Atomic Subpart Precision Highlight, Drag-Nudge & Live Resize Handles */}
      {selection[0] && selectedSubpart && (() => {
        const key = `${selection[0]}:${selectedSubpart}`;
        const sr = subpartRects[key];
        const parentNode = doc.nodes[selection[0]];
        if (!sr || !parentNode) return null;
        const isDraggingSub = subpartDragState?.nodeId === selection[0] && subpartDragState.subpart === selectedSubpart;
        const isResizingSub = subpartResizeState?.nodeId === selection[0] && subpartResizeState.subpart === selectedSubpart;
        const top = sr.top + (isDraggingSub ? subpartDragState.deltaY : 0);
        const left = sr.left + (isDraggingSub ? subpartDragState.deltaX : 0);
        const boxW = isResizingSub ? subpartResizeState.currentWidth : sr.width;
        const boxH = isResizingSub ? subpartResizeState.currentHeight : sr.height;
        const nextTx = isDraggingSub ? Math.round(subpartDragState.initialTx + subpartDragState.deltaX) : null;
        const nextTy = isDraggingSub ? Math.round(subpartDragState.initialTy + subpartDragState.deltaY) : null;

        const startSubResize = (e: React.PointerEvent, handle: 'e' | 'w' | 's' | 'n' | 'se' | 'sw') => {
          e.stopPropagation();
          try {
            (overlayRef.current as HTMLElement)?.setPointerCapture(e.pointerId);
          } catch {}
          setSubpartResizeState({
            handle,
            nodeId: selection[0],
            subpart: selectedSubpart,
            startPointerX: e.clientX,
            startPointerY: e.clientY,
            startWidth: Math.max(24, sr.width),
            startHeight: Math.max(16, sr.height),
            currentWidth: Math.round(sr.width),
            currentHeight: Math.round(sr.height),
          });
        };

        return (
          <div
            className="absolute border-2 border-violet-400 bg-violet-500/12 ring-2 ring-violet-400/25 rounded-[3px] pointer-events-none z-50"
            style={{
              top: `${top - 2}px`,
              left: `${left - 2}px`,
              width: `${boxW + 4}px`,
              height: `${boxH + 4}px`,
            }}
          >
            <div
              className="absolute px-1.5 py-0.5 rounded bg-violet-600 text-white text-[9.5px] font-mono font-semibold whitespace-nowrap shadow-md flex items-center gap-1"
              style={{
                top: top < 22 ? `${boxH + 6}px` : '-20px',
                left: '0px',
              }}
            >
              <span>{parentNode.type}</span>
              <span className="opacity-60">›</span>
              <span>{getSubpartLabel(parentNode.type, selectedSubpart)}</span>
            </div>

            {isResizingSub && (
              <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-black/90 text-violet-200 text-[9.5px] font-mono whitespace-nowrap shadow-md">
                {boxW} × {boxH} px
              </div>
            )}
            {isDraggingSub && nextTx !== null && nextTy !== null && (
              <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-black/90 text-violet-200 text-[9.5px] font-mono whitespace-nowrap shadow-md">
                ΔX {nextTx >= 0 ? `+${nextTx}` : nextTx}px · ΔY {nextTy >= 0 ? `+${nextTy}` : nextTy}px
              </div>
            )}

            {/* Direct interactive resize handles on every atomic subpart */}
            <div
              onPointerDown={(e) => startSubResize(e, 'e')}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onResetSubpartDimension?.(selection[0], selectedSubpart, { width: true });
              }}
              title="Drag to resize width (double-click to reset)"
              className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-3.5 bg-white border-2 border-violet-500 rounded-xs cursor-ew-resize pointer-events-auto shadow-xs hover:scale-125 transition-transform"
            />
            <div
              onPointerDown={(e) => startSubResize(e, 'w')}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onResetSubpartDimension?.(selection[0], selectedSubpart, { width: true });
              }}
              title="Drag to resize width (double-click to reset)"
              className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-3.5 bg-white border-2 border-violet-500 rounded-xs cursor-ew-resize pointer-events-auto shadow-xs hover:scale-125 transition-transform"
            />
            <div
              onPointerDown={(e) => startSubResize(e, 's')}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onResetSubpartDimension?.(selection[0], selectedSubpart, { height: true });
              }}
              title="Drag to resize height (double-click to reset)"
              className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3.5 h-2.5 bg-white border-2 border-violet-500 rounded-xs cursor-ns-resize pointer-events-auto shadow-xs hover:scale-125 transition-transform"
            />
            <div
              onPointerDown={(e) => startSubResize(e, 'se')}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onResetSubpartDimension?.(selection[0], selectedSubpart, { width: true, height: true });
              }}
              title="Drag to resize width & height (double-click to reset)"
              className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border-2 border-violet-500 rounded-xs cursor-nwse-resize pointer-events-auto shadow-xs hover:scale-125 transition-transform"
            />
          </div>
        );
      })()}

      {/* 6. Active Hierarchy Breadcrumb Strip */}
      {selection[0] && doc.nodes[selection[0]] && (() => {
        const chain: Array<{ id: string; label: string }> = [];
        let cursor: string | null = selection[0];
        let guard = 0;
        while (cursor && doc.nodes[cursor] && guard < 8) {
          const n: Doc['nodes'][string] = doc.nodes[cursor];
          chain.unshift({ id: n.id, label: n.name || n.type });
          cursor = n.parent;
          guard++;
        }
        return (
          <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1 pointer-events-none z-50 overflow-hidden">
            <div className="pointer-events-auto inline-flex items-center gap-1 max-w-full overflow-x-auto scrollbar-none px-2 py-1 rounded-lg bg-[#0C100E]/90 backdrop-blur-md border border-white/15 text-[10px] font-mono text-white/75 shadow-lg">
              {chain.map((item, idx) => {
                const isLast = idx === chain.length - 1 && !selectedSubpart;
                return (
                  <React.Fragment key={item.id}>
                    {idx > 0 && <span className="opacity-35">›</span>}
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(item.id, false);
                      }}
                      className={`whitespace-nowrap px-1 py-0.5 rounded cursor-pointer transition-colors ${
                        isLast
                          ? 'bg-emerald-500/25 text-emerald-300 font-bold'
                          : 'hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  </React.Fragment>
                );
              })}
              {selectedSubpart && (
                <>
                  <span className="opacity-35">›</span>
                  <span className="whitespace-nowrap px-1 py-0.5 rounded bg-violet-500/25 text-violet-200 font-bold">
                    {getSubpartLabel(doc.nodes[selection[0]].type, selectedSubpart)}
                  </span>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
