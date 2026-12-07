import { useState, useRef, useCallback, useEffect } from 'react';
import { Layer, ResizeHandle, Artboard } from '../../types';
import { useStore } from '../../store/useStore';
import { isLayerSoftLockedByOther } from '../../store/slices/collaborationSlice';
import { collaborationService } from '../../services/collaborationService';
import { haptics } from '../../utils/haptics';
import {
  shouldLockAspectRatio,
  snapRotationAngle,
  normalizeAngle,
  TransformHudInfo,
} from '../../utils/transformGeometry';

interface InitialChildSnapshot {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  type: Layer['type'];
  fontSize?: number;
}

interface TransformationState {
  type: 'resize' | 'rotate';
  handle?: ResizeHandle;
  layerId: string;
  startX: number;
  startY: number;
  initialX: number;
  initialY: number;
  initialWidth: number;
  initialHeight: number;
  initialRotation: number;
  initialFontSize?: number;
  aspectRatio: number;
  // For rotation: angle from layer center to initial mouse position
  initialAngle?: number;
  initialChildren?: InitialChildSnapshot[];
}

interface UseLayerTransformationProps {
  layers: Layer[];
  selectedLayerIds: string[];
  zoom: number;
  onUpdateLayers: (updates: Record<string, Partial<Layer>>) => void;
  onPreviewLayers: (updates: Record<string, Partial<Layer>>) => void;
  panOffset: { x: number; y: number };
  viewportRef: React.RefObject<HTMLDivElement>;
  activeArtboard?: Artboard;
}

function collectGroupDescendants(rootIds: string[], allLayers: Layer[]): InitialChildSnapshot[] {
  const result: InitialChildSnapshot[] = [];
  const visited = new Set<string>();

  const snapshot = (l: Layer): InitialChildSnapshot => ({
    id: l.id,
    x: l.x,
    y: l.y,
    width: l.width || 0,
    height: l.height || 0,
    rotation: l.rotation || 0,
    type: l.type,
    fontSize: l.type === 'text' ? (l as any).fontSize : undefined,
  });

  const walk = (parentId: string) => {
    for (const l of allLayers) {
      if (l.groupId === parentId && !visited.has(l.id)) {
        visited.add(l.id);
        result.push(snapshot(l));
        walk(l.id);
      }
    }
  };

  for (const rid of rootIds) {
    walk(rid);
  }
  return result;
}

function collectProxyChildren(selectedIds: string[], allLayers: Layer[]): InitialChildSnapshot[] {
  const selectedSet = new Set(selectedIds);
  const result: InitialChildSnapshot[] = [];
  const visited = new Set<string>();

  const addWithDescendants = (layer: Layer) => {
    if (visited.has(layer.id)) {
      return;
    }
    visited.add(layer.id);
    result.push({
      id: layer.id,
      x: layer.x,
      y: layer.y,
      width: layer.width || 0,
      height: layer.height || 0,
      rotation: layer.rotation || 0,
      type: layer.type,
      fontSize: layer.type === 'text' ? (layer as any).fontSize : undefined,
    });
    for (const child of allLayers) {
      if (child.groupId === layer.id) {
        addWithDescendants(child);
      }
    }
  };

  for (const l of allLayers) {
    if (selectedSet.has(l.id)) {
      addWithDescendants(l);
    }
  }
  return result;
}

export const useLayerTransformation = ({
  layers,
  selectedLayerIds,
  zoom,
  onUpdateLayers,
  onPreviewLayers,
  panOffset,
  viewportRef,
  activeArtboard,
}: UseLayerTransformationProps) => {
  const [transformState, setTransformState] = useState<TransformationState | null>(null);
  const [transformHud, setTransformHud] = useState<TransformHudInfo | null>(null);

  const transformStateRef = useRef<TransformationState | null>(transformState);
  const transformPreviewRef = useRef<Record<string, Partial<Layer>>>({});
  const transformRafIdRef = useRef<number | null>(null);
  const layersRef = useRef(layers);
  const selectedLayerIdsRef = useRef(selectedLayerIds);
  const zoomRef = useRef(zoom);
  const panOffsetRef = useRef(panOffset);
  const activeArtboardRef = useRef(activeArtboard);
  const activeLockIdsRef = useRef<string[]>([]);
  const wasRotationSnappedRef = useRef(false);
  const lastPointerRef = useRef<{ clientX: number; clientY: number; shiftKey: boolean; altKey: boolean } | null>(null);

  layersRef.current = layers;
  selectedLayerIdsRef.current = selectedLayerIds;
  zoomRef.current = zoom;
  panOffsetRef.current = panOffset;
  activeArtboardRef.current = activeArtboard;

  useEffect(() => {
    return () => {
      if (transformRafIdRef.current !== null) {
        cancelAnimationFrame(transformRafIdRef.current);
      }
      if (activeLockIdsRef.current.length > 0) {
        const st = useStore.getState();
        for (const id of activeLockIdsRef.current) {
          collaborationService.broadcastLayerUnlock(id);
          st.releaseLayerLock?.(id, st.user?.id);
        }
        activeLockIdsRef.current = [];
      }
    };
  }, []);

  useEffect(() => {
    transformStateRef.current = transformState;
  }, [transformState]);

  const handleResizeStart = useCallback((e: React.MouseEvent, layer: Layer, handle: ResizeHandle) => {
    e.stopPropagation();

    const storeState = useStore.getState();
    const targetIdsToLock = layer.id === 'group_proxy' ? selectedLayerIdsRef.current : [layer.id];
    for (const tid of targetIdsToLock) {
      const lock = isLayerSoftLockedByOther(storeState.layerLocks, tid, storeState.user?.id);
      if (lock) {
        storeState.addToast?.(`Locked by ${lock.userName} (${lock.action})`, 'warning');
        return;
      }
    }
    const acquiredIds: string[] = [];
    for (const tid of targetIdsToLock) {
      const localLock = collaborationService.broadcastLayerLock(tid, 'resizing');
      if (localLock) {
        storeState.acquireLayerLock?.(localLock);
        acquiredIds.push(tid);
      }
    }
    activeLockIdsRef.current = acquiredIds;

    let initialChildren: InitialChildSnapshot[] | undefined;
    if (layer.id === 'group_proxy') {
      initialChildren = collectProxyChildren(selectedLayerIdsRef.current, layersRef.current);
    } else if (layer.isGroup || layer.type === 'group') {
      initialChildren = collectGroupDescendants([layer.id], layersRef.current);
    }

    const safeW = Math.max(1, layer.width || 1);
    const safeH = Math.max(1, layer.height || 1);

    const nextState: TransformationState = {
      type: 'resize',
      handle,
      layerId: layer.id,
      startX: e.clientX,
      startY: e.clientY,
      initialX: layer.x,
      initialY: layer.y,
      initialWidth: layer.width || 0,
      initialHeight: layer.height || 0,
      initialRotation: layer.rotation || 0,
      initialFontSize: layer.type === 'text' ? (layer as any).fontSize || 40 : undefined,
      aspectRatio: safeW / safeH,
      initialChildren,
    };

    lastPointerRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      shiftKey: Boolean(e.shiftKey),
      altKey: Boolean(e.altKey),
    };
    transformStateRef.current = nextState;
    setTransformState(nextState);
    setTransformHud({
      type: 'resize',
      clientX: e.clientX,
      clientY: e.clientY,
      width: Math.round(layer.width || 0),
      height: Math.round(layer.height || 0),
      x: Math.round(layer.x),
      y: Math.round(layer.y),
      rotation: layer.rotation || 0,
      handle,
      aspectLocked: shouldLockAspectRatio(layer, layer.id === 'group_proxy', handle, Boolean(e.shiftKey)),
    });
  }, []);

  const handleRotateStart = useCallback(
    (e: React.MouseEvent, layer: Layer) => {
      e.stopPropagation();

      const storeState = useStore.getState();
      const targetIdsToLock = layer.id === 'group_proxy' ? selectedLayerIdsRef.current : [layer.id];
      for (const tid of targetIdsToLock) {
        const lock = isLayerSoftLockedByOther(storeState.layerLocks, tid, storeState.user?.id);
        if (lock) {
          storeState.addToast?.(`Locked by ${lock.userName} (${lock.action})`, 'warning');
          return;
        }
      }
      const acquiredIds: string[] = [];
      for (const tid of targetIdsToLock) {
        const localLock = collaborationService.broadcastLayerLock(tid, 'resizing');
        if (localLock) {
          storeState.acquireLayerLock?.(localLock);
          acquiredIds.push(tid);
        }
      }
      activeLockIdsRef.current = acquiredIds;

      const width = layer.width || 0;
      const height = layer.height || 0;
      const artboardX = activeArtboardRef.current?.x || 0;
      const artboardY = activeArtboardRef.current?.y || 0;
      const centerX = artboardX + layer.x + width / 2;
      const centerY = artboardY + layer.y + height / 2;

      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }

      const mouseCanvasX = (e.clientX - rect.left - panOffsetRef.current.x) / zoomRef.current;
      const mouseCanvasY = (e.clientY - rect.top - panOffsetRef.current.y) / zoomRef.current;
      const initialAngle = Math.atan2(mouseCanvasY - centerY, mouseCanvasX - centerX);

      let initialChildren: InitialChildSnapshot[] | undefined;
      if (layer.id === 'group_proxy') {
        initialChildren = collectProxyChildren(selectedLayerIdsRef.current, layersRef.current);
      } else if (layer.isGroup || layer.type === 'group') {
        initialChildren = collectGroupDescendants([layer.id], layersRef.current);
      }

      wasRotationSnappedRef.current = false;
      const nextState: TransformationState = {
        type: 'rotate',
        layerId: layer.id,
        startX: e.clientX,
        startY: e.clientY,
        initialX: layer.x,
        initialY: layer.y,
        initialWidth: width,
        initialHeight: height,
        initialRotation: layer.rotation || 0,
        aspectRatio: 1,
        initialAngle,
        initialChildren,
      };

      lastPointerRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        shiftKey: Boolean(e.shiftKey),
        altKey: Boolean(e.altKey),
      };
      transformStateRef.current = nextState;
      setTransformState(nextState);
      setTransformHud({
        type: 'rotate',
        clientX: e.clientX,
        clientY: e.clientY,
        rotation: normalizeAngle(layer.rotation || 0),
        snapped: false,
      });
    },
    [viewportRef]
  );

  const computeAndApplyTransformation = useCallback(
    (clientX: number, clientY: number, isShift: boolean, isAlt: boolean) => {
      const state = transformStateRef.current;
      if (!state) {
        return;
      }

      const isGroupProxy = state.layerId === 'group_proxy';
      const targetLayer = isGroupProxy ? undefined : layersRef.current.find((l) => l.id === state.layerId);
      if (!isGroupProxy && !targetLayer) {
        return;
      }

      const dx = (clientX - state.startX) / zoomRef.current;
      const dy = (clientY - state.startY) / zoomRef.current;

      const updates: Record<string, Partial<Layer>> = {};
      const partial: any = {};
      let nextHud: TransformHudInfo | null = null;

      if (state.type === 'resize' && state.handle) {
        const { initialX, initialY, initialWidth, initialHeight, aspectRatio } = state;

        // Rotate screen delta into layer's local coordinate space
        const rad = (-state.initialRotation * Math.PI) / 180;
        const rdx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const rdy = dx * Math.sin(rad) + dy * Math.cos(rad);

        let newWidth = initialWidth;
        let newHeight = initialHeight;

        const deltaMult = isAlt ? 2 : 1;
        const handle = state.handle;

        if (handle.includes('e')) {
          newWidth = initialWidth + rdx * deltaMult;
        }
        if (handle.includes('w')) {
          newWidth = initialWidth - rdx * deltaMult;
        }
        if (handle.includes('s')) {
          newHeight = initialHeight + rdy * deltaMult;
        }
        if (handle.includes('n')) {
          newHeight = initialHeight - rdy * deltaMult;
        }

        // Constrain minimum size
        newWidth = Math.max(1, newWidth);
        newHeight = Math.max(1, newHeight);

        // Aspect lock: images, groups, multi-selections, text, circles, stars lock by default
        // on corners (Shift toggles free scale); other shapes free-scale by default (Shift locks).
        const isProportional = shouldLockAspectRatio(targetLayer, isGroupProxy, handle, isShift);

        if (isProportional && handle.length === 2) {
          const safeInitW = Math.max(1, initialWidth);
          const safeInitH = Math.max(1, initialHeight);
          const relDeltaW = Math.abs(newWidth - safeInitW) / safeInitW;
          const relDeltaH = Math.abs(newHeight - safeInitH) / safeInitH;

          if (relDeltaW >= relDeltaH) {
            newHeight = Math.max(1, newWidth / aspectRatio);
            newWidth = newHeight * aspectRatio;
          } else {
            newWidth = Math.max(1, newHeight * aspectRatio);
            newHeight = newWidth / aspectRatio;
          }
        }

        partial.width = newWidth;
        partial.height = newHeight;

        // Dynamic bounding-box font scaling for text layers on corner drag
        if (targetLayer?.type === 'text' && handle.length === 2 && state.initialFontSize) {
          const safeInitW = Math.max(1, initialWidth);
          const safeInitH = Math.max(1, initialHeight);
          const scaleFactor = Math.min(newWidth / safeInitW, newHeight / safeInitH);
          partial.fontSize = Math.max(4, state.initialFontSize * scaleFactor);
        }

        // Image Cropping: Adjust crop values when resizing from a single edge handle (n, s, e, w)
        if (targetLayer?.type === 'image' && handle.length === 1) {
          const imgLayer = targetLayer as any;
          const naturalW = imgLayer.naturalWidth || imgLayer.width;
          const naturalH = imgLayer.naturalHeight || imgLayer.height;
          const oldCrop = imgLayer.crop || { x: 0, y: 0, width: naturalW, height: naturalH };
          const S = initialWidth / (oldCrop.width || 1);
          const newCrop = { ...oldCrop };

          if (isAlt) {
            if (handle === 'e' || handle === 'w') {
              const dw = newWidth - initialWidth;
              newCrop.width = newWidth / S;
              newCrop.x = Math.max(0, oldCrop.x - dw / S / 2);
            } else if (handle === 's' || handle === 'n') {
              const dh = newHeight - initialHeight;
              newCrop.height = newHeight / S;
              newCrop.y = Math.max(0, oldCrop.y - dh / S / 2);
            }
          } else {
            if (handle === 'e') {
              newCrop.width = newWidth / S;
            } else if (handle === 'w') {
              const dw = initialWidth - newWidth;
              newCrop.x = Math.max(0, oldCrop.x + dw / S);
              newCrop.width = newWidth / S;
            } else if (handle === 's') {
              newCrop.height = newHeight / S;
            } else if (handle === 'n') {
              const dh = initialHeight - newHeight;
              newCrop.y = Math.max(0, oldCrop.y + dh / S);
              newCrop.height = newHeight / S;
            }
          }
          partial.crop = newCrop;
        }

        if (isAlt) {
          // Alt/Option symmetrical scaling from center
          const initialCenterX = initialX + initialWidth / 2;
          const initialCenterY = initialY + initialHeight / 2;
          partial.x = initialCenterX - newWidth / 2;
          partial.y = initialCenterY - newHeight / 2;
        } else {
          // Keep opposite anchor edge/corner fixed even when layer is rotated
          const dw = newWidth - initialWidth;
          const dh = newHeight - initialHeight;

          let shiftLocalX = 0;
          let shiftLocalY = 0;
          if (handle.includes('e')) {
            shiftLocalX = dw / 2;
          }
          if (handle.includes('w')) {
            shiftLocalX = -dw / 2;
          }
          if (handle.includes('s')) {
            shiftLocalY = dh / 2;
          }
          if (handle.includes('n')) {
            shiftLocalY = -dh / 2;
          }

          const trad = (state.initialRotation * Math.PI) / 180;
          const shiftWorldX = shiftLocalX * Math.cos(trad) - shiftLocalY * Math.sin(trad);
          const shiftWorldY = shiftLocalX * Math.sin(trad) + shiftLocalY * Math.cos(trad);

          const centerX = initialX + initialWidth / 2 + shiftWorldX;
          const centerY = initialY + initialHeight / 2 + shiftWorldY;

          partial.x = centerX - newWidth / 2;
          partial.y = centerY - newHeight / 2;
        }

        nextHud = {
          type: 'resize',
          clientX,
          clientY,
          width: Math.round(newWidth),
          height: Math.round(newHeight),
          x: Math.round(partial.x),
          y: Math.round(partial.y),
          rotation: state.initialRotation,
          handle,
          aspectLocked: isProportional,
        };
      } else if (state.type === 'rotate') {
        const width = state.initialWidth;
        const height = state.initialHeight;
        const artboardX = activeArtboardRef.current?.x || 0;
        const artboardY = activeArtboardRef.current?.y || 0;
        const centerX = artboardX + state.initialX + width / 2;
        const centerY = artboardY + state.initialY + height / 2;

        const rect = viewportRef.current?.getBoundingClientRect();
        if (!rect) {
          return;
        }
        const mouseCanvasX = (clientX - rect.left - panOffsetRef.current.x) / zoomRef.current;
        const mouseCanvasY = (clientY - rect.top - panOffsetRef.current.y) / zoomRef.current;

        const currentAngle = Math.atan2(mouseCanvasY - centerY, mouseCanvasX - centerX);
        const angleDelta = currentAngle - (state.initialAngle || 0);
        const angleDeltaDeg = (angleDelta * 180) / Math.PI;
        const rawRotation = state.initialRotation + angleDeltaDeg;

        const snapResult = snapRotationAngle(rawRotation, isShift);
        partial.rotation = snapResult.angle;

        if (snapResult.snapped && !wasRotationSnappedRef.current) {
          haptics.snap();
        }
        wasRotationSnappedRef.current = snapResult.snapped;

        nextHud = {
          type: 'rotate',
          clientX,
          clientY,
          rotation: snapResult.angle,
          snapped: snapResult.snapped,
        };
      }

      if (!isGroupProxy) {
        updates[state.layerId] = partial;
      }

      // Propagate scaling & orbit rotation to group / multi-selection children
      if ((isGroupProxy || targetLayer?.isGroup || targetLayer?.type === 'group') && state.initialChildren) {
        const gInitialCenterX = state.initialX + state.initialWidth / 2;
        const gInitialCenterY = state.initialY + state.initialHeight / 2;
        const gCurrentX = partial.x ?? state.initialX;
        const gCurrentY = partial.y ?? state.initialY;
        const gCurrentW = partial.width ?? state.initialWidth;
        const gCurrentH = partial.height ?? state.initialHeight;
        const gCurrentRot = partial.rotation ?? state.initialRotation;

        const safeInitW = Math.max(1, state.initialWidth);
        const safeInitH = Math.max(1, state.initialHeight);
        const scaleX = gCurrentW / safeInitW;
        const scaleY = gCurrentH / safeInitH;
        const dRot = gCurrentRot - state.initialRotation;

        state.initialChildren.forEach((child) => {
          const childUpdate: any = {};

          if (state.type === 'resize') {
            const relX = child.x - state.initialX;
            const relY = child.y - state.initialY;
            childUpdate.x = gCurrentX + relX * scaleX;
            childUpdate.y = gCurrentY + relY * scaleY;
            childUpdate.width = Math.max(1, child.width * scaleX);
            childUpdate.height = Math.max(1, child.height * scaleY);
            if (child.type === 'text' && child.fontSize) {
              childUpdate.fontSize = Math.max(4, child.fontSize * Math.min(scaleX, scaleY));
            }
          } else if (state.type === 'rotate') {
            const trad = (dRot * Math.PI) / 180;
            const relX = child.x + child.width / 2 - gInitialCenterX;
            const relY = child.y + child.height / 2 - gInitialCenterY;

            const rx = relX * Math.cos(trad) - relY * Math.sin(trad);
            const ry = relX * Math.sin(trad) + relY * Math.cos(trad);

            childUpdate.x = gInitialCenterX + rx - child.width / 2;
            childUpdate.y = gInitialCenterY + ry - child.height / 2;
            childUpdate.rotation = normalizeAngle(child.rotation + dRot);
          }

          updates[child.id] = { ...(updates[child.id] || {}), ...childUpdate };
        });
      }

      transformPreviewRef.current = updates;
      if (nextHud) {
        setTransformHud(nextHud);
      }

      if (transformRafIdRef.current === null) {
        transformRafIdRef.current = requestAnimationFrame(() => {
          onPreviewLayers(transformPreviewRef.current);
          transformRafIdRef.current = null;
        });
      }
    },
    [onPreviewLayers, viewportRef]
  );

  // Instant mid-transform modifier feedback (Shift toggles 15-deg rotate snap / aspect lock,
  // Alt toggles symmetrical center resize even while the pointer is held still).
  useEffect(() => {
    const isShiftKey = (e: KeyboardEvent) => e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight';
    const isAltKey = (e: KeyboardEvent) => e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight';

    const onKeyDown = (e: KeyboardEvent) => {
      if (!transformStateRef.current || !lastPointerRef.current) {
        return;
      }
      if (isShiftKey(e) && !lastPointerRef.current.shiftKey) {
        lastPointerRef.current.shiftKey = true;
        computeAndApplyTransformation(
          lastPointerRef.current.clientX,
          lastPointerRef.current.clientY,
          true,
          lastPointerRef.current.altKey
        );
      } else if (isAltKey(e) && !lastPointerRef.current.altKey) {
        e.preventDefault();
        lastPointerRef.current.altKey = true;
        computeAndApplyTransformation(
          lastPointerRef.current.clientX,
          lastPointerRef.current.clientY,
          lastPointerRef.current.shiftKey,
          true
        );
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!transformStateRef.current || !lastPointerRef.current) {
        return;
      }
      if (isShiftKey(e) && lastPointerRef.current.shiftKey) {
        lastPointerRef.current.shiftKey = false;
        computeAndApplyTransformation(
          lastPointerRef.current.clientX,
          lastPointerRef.current.clientY,
          false,
          lastPointerRef.current.altKey
        );
      } else if (isAltKey(e) && lastPointerRef.current.altKey) {
        e.preventDefault();
        lastPointerRef.current.altKey = false;
        computeAndApplyTransformation(
          lastPointerRef.current.clientX,
          lastPointerRef.current.clientY,
          lastPointerRef.current.shiftKey,
          false
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [computeAndApplyTransformation]);

  const updateTransformation = useCallback(
    (e: MouseEvent) => {
      if (!transformStateRef.current) {
        return;
      }
      const shiftKey = Boolean(e.shiftKey);
      const altKey = Boolean(e.altKey);
      lastPointerRef.current = { clientX: e.clientX, clientY: e.clientY, shiftKey, altKey };
      computeAndApplyTransformation(e.clientX, e.clientY, shiftKey, altKey);
    },
    [computeAndApplyTransformation]
  );

  const finalizeTransformation = useCallback(() => {
    if (transformRafIdRef.current !== null) {
      cancelAnimationFrame(transformRafIdRef.current);
      transformRafIdRef.current = null;
    }
    const finalUpdates = { ...transformPreviewRef.current };
    if (Object.keys(finalUpdates).length > 0) {
      useStore.getState().saveToHistory?.();
      onUpdateLayers(finalUpdates);
      transformPreviewRef.current = {};
      for (const [id, data] of Object.entries(finalUpdates)) {
        collaborationService.broadcastLayerChange({ type: 'update', layerId: id, data });
      }
    }
    if (activeLockIdsRef.current.length > 0) {
      const st = useStore.getState();
      for (const lockId of activeLockIdsRef.current) {
        collaborationService.broadcastLayerUnlock(lockId);
        st.releaseLayerLock?.(lockId, st.user?.id);
      }
      activeLockIdsRef.current = [];
    }
    lastPointerRef.current = null;
    wasRotationSnappedRef.current = false;
    transformStateRef.current = null;
    setTransformState(null);
    setTransformHud(null);
  }, [onUpdateLayers]);

  const cancelTransformation = useCallback(() => {
    if (!transformStateRef.current) {
      return;
    }
    if (transformRafIdRef.current !== null) {
      cancelAnimationFrame(transformRafIdRef.current);
      transformRafIdRef.current = null;
    }
    transformPreviewRef.current = {};
    onPreviewLayers({});
    if (activeLockIdsRef.current.length > 0) {
      const st = useStore.getState();
      for (const lockId of activeLockIdsRef.current) {
        collaborationService.broadcastLayerUnlock(lockId);
        st.releaseLayerLock?.(lockId, st.user?.id);
      }
      activeLockIdsRef.current = [];
    }
    lastPointerRef.current = null;
    wasRotationSnappedRef.current = false;
    transformStateRef.current = null;
    setTransformState(null);
    setTransformHud(null);
  }, [onPreviewLayers]);

  return {
    transformState,
    transformHud,
    handleResizeStart,
    handleRotateStart,
    updateTransformation,
    finalizeTransformation,
    cancelTransformation,
  };
};
