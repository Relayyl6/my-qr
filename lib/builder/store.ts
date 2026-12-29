import { create } from 'zustand';
import { produce, produceWithPatches, enablePatches, Patch, applyPatches, Draft } from 'immer';
import { Doc, Node, Style, Bp, BP, BREAKPOINTS, DocSchema } from './schema';
import { resolveStyle, isOverridden, resetOverride } from './resolve';

// Initialize Immer patches support for undo/redo
enablePatches();

export interface Command {
  label: string;
  run: (draft: Draft<Doc>) => void;
}

export interface BuilderUIState {
  bp: Bp;
  zoom: number; // e.g. 1.0 = 100%, 0.75 = 75%
  selection: string[]; // Node IDs currently selected
  selectedSubpart: string | null; // Optional atomic subpart inside selection[0]
  hoverId?: string;
  hoverSubpart?: string | null;
  mode: 'edit' | 'preview';
  frameWidth: number; // Exact width in px: 390, 820, 1280 or custom
  isRotated: boolean; // For tablet rotation (1180px)
  panels: {
    left: 'layers' | 'add' | 'assets';
    right: 'inspector' | 'ai';
  };
}

export interface HistoryEntry {
  patches: Patch[];
  inversePatches: Patch[];
}

export interface BuilderState {
  doc: Doc;
  ui: BuilderUIState;
  history: {
    past: HistoryEntry[];
    future: HistoryEntry[];
  };
  baseVersion: number;
  isSaving: boolean;
  saveConflict: boolean;

  // Actions
  exec: (cmd: Command) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  // UI Actions
  setBreakpoint: (bp: Bp) => void;
  setFrameWidth: (width: number) => void;
  toggleRotateTablet: () => void;
  setZoom: (zoom: number) => void;
  selectNode: (id: string, multi?: boolean) => void;
  selectSubpart: (nodeId: string, subpart: string | null) => void;
  clearSelection: () => void;
  setHoverId: (id?: string, subpart?: string | null) => void;
  setMode: (mode: 'edit' | 'preview') => void;
  setLeftPanel: (panel: 'layers' | 'add' | 'assets') => void;
  setRightPanel: (panel: 'inspector' | 'ai') => void;

  // Node Editing Commands
  updateNodeProps: (id: string, props: Record<string, unknown>) => void;
  updateNodeStyle: (id: string, bp: Bp, style: Partial<Style>) => void;
  updateSubpartStyle: (id: string, subpart: string, bp: Bp, style: Partial<Style>) => void;
  resetSubpartStyles: (id: string, subpart: string, bp?: Bp) => void;
  nudgeSelection: (dx: number, dy: number) => void;
  resetNodeOverride: (id: string, bp: Bp, key: keyof Style) => void;
  copyStylesToBreakpoint: (id: string, fromBp: Bp, toBp: Bp) => void;
  renameNode: (id: string, name: string) => void;
  toggleLockNode: (id: string) => void;
  toggleHiddenNode: (id: string, bp: Bp) => void;
  reorderNode: (id: string, parentId: string, targetIndex: number) => void;
  placeBeside: (sourceId: string, targetId: string, side: 'left' | 'right') => void;
  splitIntoRow: (nodeId: string, slotSide: 'left' | 'right') => void;
  toggleNodeFreePosition: (id: string, bp: Bp) => void;
  deleteNode: (id: string) => void;
  duplicateNode: (id: string) => void;
  groupNodes: (ids: string[]) => void;
  ungroupNode: (id: string) => void;
  setNodeDimension: (id: string, bp: Bp, dim: 'width' | 'height', mode: 'fill' | 'hug' | 'fixed', px?: number) => void;
}

export const createBuilderStore = (initialDoc: Doc) => {
  return create<BuilderState>((set, get) => ({
    doc: initialDoc,
    ui: {
      bp: 'mobile',
      zoom: 1,
      selection: initialDoc.root ? [initialDoc.root] : [],
      selectedSubpart: null,
      hoverId: undefined,
      hoverSubpart: null,
      mode: 'edit',
      frameWidth: BREAKPOINTS.mobile.frameWidth,
      isRotated: false,
      panels: {
        left: 'layers',
        right: 'inspector',
      },
    },
    history: {
      past: [],
      future: [],
    },
    baseVersion: 1,
    isSaving: false,
    saveConflict: false,

    // Command executor with Immer patch tracking for precise undo/redo
    exec: (cmd: Command) => {
      const { doc, history } = get();
      const [nextDoc, patches, inversePatches] = produceWithPatches(doc, (draft) => {
        cmd.run(draft);
      });

      // No-op if no changes occurred
      if (patches.length === 0) return;

      // Validate invariants: locked destination URL must not be touched
      if (nextDoc.destination.url !== doc.destination.url) {
        console.error('Security invariant violated: destination URL cannot be modified by commands');
        return;
      }

      set({
        doc: nextDoc,
        history: {
          past: [...history.past, { patches, inversePatches }],
          future: [], // New command clears redo stack
        },
      });
    },

    undo: () => {
      const { doc, history } = get();
      if (history.past.length === 0) return;

      const newPast = [...history.past];
      const entry = newPast.pop()!;
      const prevDoc = applyPatches(doc, entry.inversePatches);

      set({
        doc: prevDoc,
        history: {
          past: newPast,
          future: [entry, ...history.future],
        },
      });
    },

    redo: () => {
      const { doc, history } = get();
      if (history.future.length === 0) return;

      const newFuture = [...history.future];
      const entry = newFuture.shift()!;
      const nextDoc = applyPatches(doc, entry.patches);

      set({
        doc: nextDoc,
        history: {
          past: [...history.past, entry],
          future: newFuture,
        },
      });
    },

    canUndo: () => get().history.past.length > 0,
    canRedo: () => get().history.future.length > 0,

    // UI State Setters
    setBreakpoint: (bp: Bp) => {
      const frameWidth =
        bp === 'mobile'
          ? BREAKPOINTS.mobile.frameWidth
          : bp === 'tablet'
          ? BREAKPOINTS.tablet.frameWidth
          : BREAKPOINTS.desktop.frameWidth;

      set((state) => ({
        ui: {
          ...state.ui,
          bp,
          frameWidth,
          isRotated: false,
        },
      }));
    },

    setFrameWidth: (width: number) => {
      // Determine active breakpoint based on width thresholds
      let bp: Bp = 'mobile';
      if (width >= BREAKPOINTS.desktop.minWidth) {
        bp = 'desktop';
      } else if (width >= BREAKPOINTS.tablet.minWidth) {
        bp = 'tablet';
      }

      set((state) => ({
        ui: {
          ...state.ui,
          frameWidth: width,
          bp,
        },
      }));
    },

    toggleRotateTablet: () => {
      set((state) => {
        if (state.ui.bp !== 'tablet' && !state.ui.isRotated) return state;
        const isRotated = !state.ui.isRotated;
        const frameWidth = isRotated ? 1180 : BREAKPOINTS.tablet.frameWidth;
        const bp: Bp = isRotated ? 'desktop' : 'tablet'; // 1180px triggers desktop media queries
        return {
          ui: {
            ...state.ui,
            isRotated,
            frameWidth,
            bp,
          },
        };
      });
    },

    setZoom: (zoom: number) => {
      set((state) => ({
        ui: {
          ...state.ui,
          zoom: Math.max(0.25, Math.min(2.5, zoom)),
        },
      }));
    },

    selectNode: (id: string, multi: boolean = false) => {
      set((state) => {
        // Empty string means deselect all
        if (!id || !state.doc.nodes[id]) {
          return { ui: { ...state.ui, selection: [], selectedSubpart: null } };
        }
        if (multi) {
          const exists = state.ui.selection.includes(id);
          const selection = exists
            ? state.ui.selection.filter((item) => item !== id)
            : [...state.ui.selection, id];
          return { ui: { ...state.ui, selection, selectedSubpart: null } };
        }
        return { ui: { ...state.ui, selection: [id], selectedSubpart: null } };
      });
    },

    selectSubpart: (nodeId: string, subpart: string | null) => {
      set((state) => {
        if (!nodeId || !state.doc.nodes[nodeId]) {
          return { ui: { ...state.ui, selection: [], selectedSubpart: null } };
        }
        return {
          ui: {
            ...state.ui,
            selection: [nodeId],
            selectedSubpart: subpart,
          },
        };
      });
    },

    clearSelection: () => {
      set((state) => ({
        ui: { ...state.ui, selection: [], selectedSubpart: null },
      }));
    },

    setHoverId: (id?: string, subpart?: string | null) => {
      set((state) => ({
        ui: { ...state.ui, hoverId: id, hoverSubpart: subpart ?? null },
      }));
    },

    setMode: (mode: 'edit' | 'preview') => {
      set((state) => ({
        ui: { ...state.ui, mode },
      }));
    },

    setLeftPanel: (panel: 'layers' | 'add' | 'assets') => {
      set((state) => ({
        ui: {
          ...state.ui,
          panels: { ...state.ui.panels, left: panel },
        },
      }));
    },

    setRightPanel: (panel: 'inspector' | 'ai') => {
      set((state) => ({
        ui: {
          ...state.ui,
          panels: { ...state.ui.panels, right: panel },
        },
      }));
    },

    // Node Editing Commands
    updateNodeProps: (id: string, props: Record<string, unknown>) => {
      get().exec({
        label: `Update props for ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node) return;
          // Protect locked node
          if (node.locked && id === 'btn_cta' && props.bind && props.bind !== 'destination') {
            return;
          }
          node.props = { ...node.props, ...props };
          node.placeholder = false; // Editing clears placeholder
        },
      });
    },

    updateNodeStyle: (id: string, bp: Bp, style: Partial<Style>) => {
      get().exec({
        label: `Update ${bp} style for ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node) return;
          const targetStyle = bp === 'mobile' ? node.style.mobile : (node.style[bp] ||= {});
          for (const [k, v] of Object.entries(style)) {
            if (v === undefined) {
              delete (targetStyle as any)[k];
            } else {
              (targetStyle as any)[k] = v;
            }
          }
        },
      });
    },

    updateSubpartStyle: (id: string, subpart: string, bp: Bp, style: Partial<Style>) => {
      get().exec({
        label: `Update ${bp} style for ${id}:${subpart}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node || !subpart) return;
          if (!node.subpartStyles) node.subpartStyles = {};
          if (!node.subpartStyles[subpart]) node.subpartStyles[subpart] = {};
          const targetStyle = (node.subpartStyles[subpart][bp] ||= {});
          for (const [k, v] of Object.entries(style)) {
            if (v === undefined) {
              delete (targetStyle as any)[k];
            } else {
              (targetStyle as any)[k] = v;
            }
          }
        },
      });
    },

    resetSubpartStyles: (id: string, subpart: string, bp?: Bp) => {
      get().exec({
        label: `Reset subpart styles for ${id}:${subpart}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node?.subpartStyles?.[subpart]) return;
          if (bp) {
            delete node.subpartStyles[subpart][bp];
          } else {
            delete node.subpartStyles[subpart];
          }
        },
      });
    },

    nudgeSelection: (dx: number, dy: number) => {
      const { ui, doc } = get();
      const id = ui.selection[0];
      if (!id) return;
      const node = doc.nodes[id];
      if (!node || node.locked) return;
      const bp = ui.bp;

      if (ui.selectedSubpart) {
        const sub = ui.selectedSubpart;
        get().exec({
          label: `Nudge ${id}:${sub}`,
          run: (draft) => {
            const n = draft.nodes[id];
            if (!n) return;
            if (!n.subpartStyles) n.subpartStyles = {};
            if (!n.subpartStyles[sub]) n.subpartStyles[sub] = {};
            const target = (n.subpartStyles[sub][bp] ||= {});
            const baseTx = n.subpartStyles[sub][bp]?.translateX ?? n.subpartStyles[sub].mobile?.translateX ?? 0;
            const baseTy = n.subpartStyles[sub][bp]?.translateY ?? n.subpartStyles[sub].mobile?.translateY ?? 0;
            target.translateX = Math.max(-500, Math.min(500, Math.round(baseTx + dx)));
            target.translateY = Math.max(-500, Math.min(500, Math.round(baseTy + dy)));
          },
        });
        return;
      }

      const parentNode = node.parent ? doc.nodes[node.parent] : null;
      const isFree =
        parentNode?.type === 'free' ||
        node.style[bp]?.position === 'absolute' ||
        node.style.mobile?.position === 'absolute';

      get().exec({
        label: `Nudge ${id}`,
        run: (draft) => {
          const n = draft.nodes[id];
          if (!n) return;
          const target = bp === 'mobile' ? n.style.mobile : (n.style[bp] ||= {});
          if (isFree) {
            const bx = n.style[bp]?.x ?? n.style.mobile?.x ?? 0;
            const by = n.style[bp]?.y ?? n.style.mobile?.y ?? 0;
            target.x = Math.round(bx + dx);
            target.y = Math.round(by + dy);
          } else {
            const btx = n.style[bp]?.translateX ?? n.style.mobile?.translateX ?? 0;
            const bty = n.style[bp]?.translateY ?? n.style.mobile?.translateY ?? 0;
            target.translateX = Math.max(-500, Math.min(500, Math.round(btx + dx)));
            target.translateY = Math.max(-500, Math.min(500, Math.round(bty + dy)));
          }
        },
      });
    },

    resetNodeOverride: (id: string, bp: Bp, key: keyof Style) => {
      get().exec({
        label: `Reset override ${String(key)} on ${bp}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node) return;
          resetOverride(node as any, bp, key);
        },
      });
    },

    copyStylesToBreakpoint: (id: string, fromBp: Bp, toBp: Bp) => {
      get().exec({
        label: `Copy styles from ${fromBp} to ${toBp}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node) return;
          const resolved = resolveStyle(node as any, fromBp);
          if (toBp === 'mobile') {
            node.style.mobile = resolved;
          } else {
            node.style[toBp] = { ...(node.style[toBp] || {}), ...resolved };
          }
        },
      });
    },

    renameNode: (id: string, name: string) => {
      get().exec({
        label: `Rename node ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (node) node.name = name.slice(0, 60);
        },
      });
    },

    toggleLockNode: (id: string) => {
      get().exec({
        label: `Toggle lock on ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (node) node.locked = !node.locked;
        },
      });
    },

    toggleHiddenNode: (id: string, bp: Bp) => {
      get().exec({
        label: `Toggle hidden on ${bp} for ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node) return;
          if (!node.hidden) node.hidden = {};
          node.hidden[bp] = !node.hidden[bp];
        },
      });
    },

    reorderNode: (id: string, parentId: string, targetIndex: number) => {
      get().exec({
        label: `Reorder node ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          const newParent = draft.nodes[parentId];
          if (!node || !newParent) return;

          const oldParentId = node.parent;
          // Remove from old parent
          if (oldParentId && draft.nodes[oldParentId]) {
            const oldParent = draft.nodes[oldParentId];
            oldParent.children = oldParent.children.filter((cid) => cid !== id);

            // Clean up single-child auto-generated row wrappers when an item is dragged back out
            if (
              oldParentId !== parentId &&
              oldParentId.startsWith('row_') &&
              oldParent.parent &&
              draft.nodes[oldParent.parent]
            ) {
              const grandParent = draft.nodes[oldParent.parent];
              const rowIdx = grandParent.children.indexOf(oldParentId);
              if (oldParent.children.length === 1 && rowIdx !== -1) {
                const survivorId = oldParent.children[0];
                const survivor = draft.nodes[survivorId];
                if (survivor) {
                  survivor.parent = grandParent.id;
                  if (survivor.style.mobile) {
                    delete survivor.style.mobile.flexGrow;
                  }
                  grandParent.children.splice(rowIdx, 1, survivorId);
                } else {
                  grandParent.children.splice(rowIdx, 1);
                }
                delete draft.nodes[oldParentId];
              } else if (oldParent.children.length === 0 && rowIdx !== -1) {
                grandParent.children.splice(rowIdx, 1);
                delete draft.nodes[oldParentId];
              }
            }
          }

          // Clear stale row flexGrow if moving back into a column container
          if (newParent.style.mobile?.direction !== 'row' && node.style.mobile?.flexGrow !== undefined) {
            delete node.style.mobile.flexGrow;
          }

          // Insert into new parent at index
          node.parent = parentId;
          const idx = Math.max(0, Math.min(newParent.children.length, targetIndex));
          newParent.children.splice(idx, 0, id);
        },
      });
    },

    placeBeside: (sourceId: string, targetId: string, side: 'left' | 'right') => {
      if (!sourceId || !targetId || sourceId === targetId) return;
      get().exec({
        label: `Place ${sourceId} beside ${targetId}`,
        run: (draft) => {
          const src = draft.nodes[sourceId];
          const tgt = draft.nodes[targetId];
          if (!src || !tgt || !tgt.parent || !draft.nodes[tgt.parent]) return;

          const normalizeIntoRowSlot = (item: typeof src) => {
            for (const bpKey of ['mobile', 'tablet', 'desktop'] as const) {
              const s = item.style[bpKey];
              if (!s) continue;
              delete s.x;
              delete s.y;
              delete s.translateX;
              delete s.translateY;
              delete s.alignSelf;
              if (s.position === 'absolute') s.position = 'static';
              if (s.width === 'fill' || typeof s.width === 'object') delete s.width;
            }
            item.style.mobile = {
              ...item.style.mobile,
              position: 'static',
              flexGrow: 1,
            };
          };

          // Remove source from its previous parent first
          if (src.parent && draft.nodes[src.parent]) {
            draft.nodes[src.parent].children = draft.nodes[src.parent].children.filter((cid) => cid !== sourceId);
          }

          const parent = draft.nodes[tgt.parent];
          const tgtIdx = parent.children.indexOf(targetId);
          if (tgtIdx === -1) return;

          // If target's parent is already a horizontal row, insert beside it cleanly
          if (parent.type === 'stack' && parent.style.mobile?.direction === 'row') {
            src.parent = parent.id;
            parent.style.mobile = { ...parent.style.mobile, wrap: false };
            normalizeIntoRowSlot(src);
            normalizeIntoRowSlot(tgt);
            parent.children.splice(side === 'left' ? tgtIdx : tgtIdx + 1, 0, sourceId);
            return;
          }

          // Normalize container when placing side-by-side inside a grid (grid children inherit flexGrow only inside row wrapper)
          const rowId = `row_${Math.random().toString(36).substring(2, 8)}`;
          const ordered = side === 'left' ? [sourceId, targetId] : [targetId, sourceId];
          draft.nodes[rowId] = {
            id: rowId,
            type: 'stack',
            name: 'Row',
            parent: parent.id,
            children: ordered,
            style: {
              mobile: {
                display: 'flex',
                direction: 'row',
                wrap: false,
                align: 'stretch',
                gap: 10,
                width: 'fill',
              },
            },
            props: {},
          };

          parent.children.splice(tgtIdx, 1, rowId);
          src.parent = rowId;
          tgt.parent = rowId;
          normalizeIntoRowSlot(src);
          normalizeIntoRowSlot(tgt);
        },
      });
    },

    splitIntoRow: (nodeId: string, slotSide: 'left' | 'right') => {
      get().exec({
        label: `Split ${nodeId} into side-by-side row`,
        run: (draft) => {
          const node = draft.nodes[nodeId];
          if (!node || !node.parent || !draft.nodes[node.parent]) return;
          const parent = draft.nodes[node.parent];
          const idx = parent.children.indexOf(nodeId);
          if (idx === -1) return;

          // Clear stale free/absolute coordinates and fixed/fill widths across ALL breakpoints
          // so the node slots neatly into its half of the row without overflowing the canvas.
          for (const bpKey of ['mobile', 'tablet', 'desktop'] as const) {
            const s = node.style[bpKey];
            if (!s) continue;
            delete s.x;
            delete s.y;
            delete s.translateX;
            delete s.translateY;
            delete s.alignSelf;
            if (s.position === 'absolute') s.position = 'static';
            if (s.width === 'fill' || typeof s.width === 'object') delete s.width;
          }

          const slotId = `crd_${Math.random().toString(36).substring(2, 8)}`;
          const slotTextId = `txt_${Math.random().toString(36).substring(2, 8)}`;

          draft.nodes[slotTextId] = {
            id: slotTextId,
            type: 'text',
            name: 'Slot Copy',
            parent: slotId,
            children: [],
            style: {
              mobile: {
                fontSize: 12.5,
                color: 'muted',
                textAlign: 'center',
              },
            },
            props: { text: 'Drop or edit item' },
          };

          draft.nodes[slotId] = {
            id: slotId,
            type: 'card',
            name: 'Empty Slot',
            parent: parent.type === 'stack' && parent.style.mobile?.direction === 'row' ? parent.id : '',
            children: [slotTextId],
            style: {
              mobile: {
                display: 'flex',
                direction: 'column',
                align: 'center',
                justify: 'center',
                flexGrow: 1,
                position: 'static',
                padding: [12, 12, 12, 12],
                radius: 12,
                border: { w: 1, color: 'border' },
                borderStyle: 'dashed',
                bg: 'surface',
              },
            },
            props: {},
          };

          if (parent.type === 'stack' && parent.style.mobile?.direction === 'row') {
            draft.nodes[slotId].parent = parent.id;
            parent.style.mobile = { ...parent.style.mobile, wrap: false };
            node.style.mobile = { ...node.style.mobile, position: 'static', flexGrow: 1 };
            parent.children.splice(slotSide === 'left' ? idx : idx + 1, 0, slotId);
            return;
          }

          const rowId = `row_${Math.random().toString(36).substring(2, 8)}`;
          draft.nodes[slotId].parent = rowId;
          const ordered = slotSide === 'left' ? [slotId, nodeId] : [nodeId, slotId];
          draft.nodes[rowId] = {
            id: rowId,
            type: 'stack',
            name: 'Row',
            parent: parent.id,
            children: ordered,
            style: {
              mobile: {
                display: 'flex',
                direction: 'row',
                wrap: false,
                align: 'stretch',
                gap: 10,
                width: 'fill',
              },
            },
            props: {},
          };

          parent.children.splice(idx, 1, rowId);
          node.parent = rowId;
          node.style.mobile = { ...node.style.mobile, position: 'static', flexGrow: 1 };
        },
      });
    },

    toggleNodeFreePosition: (id: string, bp: Bp) => {
      get().exec({
        label: `Toggle free position on ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node) return;
          const targetStyle = bp === 'mobile' ? node.style.mobile : (node.style[bp] ||= {});
          const currPos = targetStyle.position ?? node.style.mobile?.position;
          if (currPos === 'absolute') {
            targetStyle.position = 'static';
            delete targetStyle.x;
            delete targetStyle.y;
          } else {
            targetStyle.position = 'absolute';
            targetStyle.x = targetStyle.x ?? 0;
            targetStyle.y = targetStyle.y ?? 0;
            if (!targetStyle.width || targetStyle.width === 'fill') {
              targetStyle.width = { u: 'px', v: 220 };
            }
          }
        },
      });
    },

    deleteNode: (id: string) => {
      get().exec({
        label: `Delete node ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node || node.locked || id === draft.root) return;

          // Remove from parent
          if (node.parent && draft.nodes[node.parent]) {
            const parent = draft.nodes[node.parent];
            parent.children = parent.children.filter((cid) => cid !== id);
          }

          // Recursively delete children
          const deleteRecursive = (nid: string) => {
            const curr = draft.nodes[nid];
            if (!curr) return;
            curr.children.forEach(deleteRecursive);
            delete draft.nodes[nid];
          };
          deleteRecursive(id);
        },
      });
    },

    duplicateNode: (id: string) => {
      get().exec({
        label: `Duplicate node ${id}`,
        run: (draft) => {
          const source = draft.nodes[id];
          if (!source || !source.parent || !draft.nodes[source.parent]) return;

          const cloneSubtree = (srcId: string, newParentId: string): string => {
            const src = draft.nodes[srcId];
            if (!src) return '';
            const newId = `${src.type.slice(0, 3)}_${Math.random().toString(36).substring(2, 8)}`;
            const clonedChildren = src.children.map((cid) => cloneSubtree(cid, newId)).filter(Boolean);

            draft.nodes[newId] = {
              ...JSON.parse(JSON.stringify(src)),
              id: newId,
              name: src.name ? `${src.name} (Copy)` : undefined,
              parent: newParentId,
              children: clonedChildren,
              locked: false, // Duplicates are unlocked
            };
            return newId;
          };

          const parent = draft.nodes[source.parent];
          const newRootId = cloneSubtree(id, source.parent);
          const srcIdx = parent.children.indexOf(id);
          parent.children.splice(srcIdx + 1, 0, newRootId);
        },
      });
    },

    groupNodes: (ids: string[]) => {
      get().exec({
        label: `Group nodes into stack`,
        run: (draft) => {
          if (ids.length === 0) return;
          const firstNode = draft.nodes[ids[0]];
          if (!firstNode || !firstNode.parent || !draft.nodes[firstNode.parent]) return;

          const parent = draft.nodes[firstNode.parent];
          const stackId = `stk_${Math.random().toString(36).substring(2, 8)}`;
          const insertIdx = parent.children.indexOf(ids[0]);

          // Create new stack node
          draft.nodes[stackId] = {
            id: stackId,
            type: 'stack',
            name: 'Group Stack',
            parent: firstNode.parent,
            children: [...ids],
            style: {
              mobile: {
                display: 'flex',
                direction: 'column',
                gap: 12,
                width: 'fill',
              },
            },
            props: {},
          };

          // Reparent selected nodes and remove from original parent
          parent.children = parent.children.filter((cid) => !ids.includes(cid));
          parent.children.splice(insertIdx, 0, stackId);

          ids.forEach((nid) => {
            if (draft.nodes[nid]) {
              draft.nodes[nid].parent = stackId;
            }
          });
        },
      });
    },

    ungroupNode: (id: string) => {
      get().exec({
        label: `Ungroup node ${id}`,
        run: (draft) => {
          const container = draft.nodes[id];
          if (!container || !container.parent || !draft.nodes[container.parent]) return;
          if (container.children.length === 0) return;

          const parent = draft.nodes[container.parent];
          const insertIdx = parent.children.indexOf(id);

          // Move children into parent
          parent.children.splice(insertIdx, 1, ...container.children);
          container.children.forEach((cid) => {
            if (draft.nodes[cid]) {
              draft.nodes[cid].parent = container.parent;
            }
          });

          delete draft.nodes[id];
        },
      });
    },

    setNodeDimension: (id: string, bp: Bp, dim: 'width' | 'height', mode: 'fill' | 'hug' | 'fixed', px?: number) => {
      get().exec({
        label: `Set ${dim} ${mode} on ${id}`,
        run: (draft) => {
          const node = draft.nodes[id];
          if (!node) return;
          const targetStyle = bp === 'mobile' ? node.style.mobile : (node.style[bp] ||= {});

          if (mode === 'fill') {
            targetStyle[dim] = 'fill';
          } else if (mode === 'hug') {
            targetStyle[dim] = 'hug';
          } else if (mode === 'fixed' && px !== undefined) {
            targetStyle[dim] = { u: 'px', v: Math.max(1, Math.round(px)) };
          }
        },
      });
    },
  }));
};
