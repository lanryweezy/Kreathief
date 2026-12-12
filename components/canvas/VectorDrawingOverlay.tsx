import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useStore } from '../../store/useStore';
import { VectorPath, ShapeLayer } from '../../types';
import { VectorUtils } from '../../utils/vectorUtils';
import { generateLayerId } from '../../utils/layers/layerUtils';
import { buildCommittedVectorLayerPayload, PenStyleOptions } from '../../utils/penGeometry';
import { PathEditorOverlay } from '../VectorEditor/PathEditorOverlay';

interface VectorDrawingOverlayProps {
  isDrawing: boolean;
  brushType: string;
  brushColor: string;
  zoom: number;
  panOffset: { x: number; y: number };
  isSpacePanning?: boolean;
  onClosePenMode?: () => void;
}

export const VectorDrawingOverlay: React.FC<VectorDrawingOverlayProps> = ({
  isDrawing,
  brushType,
  brushColor,
  zoom,
  panOffset,
  isSpacePanning = false,
  onClosePenMode,
}) => {
  const [activeVectorPath, setActiveVectorPath] = useState<VectorPath | null>(null);
  const activeVectorPathRef = useRef<VectorPath | null>(null);
  activeVectorPathRef.current = activeVectorPath;
  const brushColorRef = useRef(brushColor);
  brushColorRef.current = brushColor;
  const [selectedVectorPointIndices, setSelectedVectorPointIndices] = useState<number[]>([]);
  const penStyleRef = useRef<PenStyleOptions | null>(null);
  const handleStyleChange = useCallback((style: PenStyleOptions) => {
    penStyleRef.current = style;
  }, []);

  useEffect(() => {
    const currentPath = activeVectorPathRef.current;
    if (isDrawing && brushType === 'vector_pencil') {
      if (!currentPath) {
        setActiveVectorPath({
          points: [],
          isClosed: false,
        });
      }
    } else if (!isDrawing) {
      if (currentPath && currentPath.points.length > 1) {
        const { artboards, activeArtboardId, addLayer } = useStore.getState();
        const targetBoard = artboards.find((a) => a.id === activeArtboardId) || artboards[0];
        const payload = buildCommittedVectorLayerPayload(
          currentPath,
          { x: targetBoard?.x ?? 0, y: targetBoard?.y ?? 0 },
          penStyleRef.current ?? undefined,
          brushColorRef.current
        );

        const newLayer: ShapeLayer = {
          id: generateLayerId('path'),
          type: 'path',
          name: 'Vector Path',
          x: payload.x,
          y: payload.y,
          width: payload.width,
          height: payload.height,
          rotation: 0,
          opacity: 1,
          locked: false,
          visible: true,
          color: payload.color,
          stroke: payload.stroke,
          cornerRadius: 0,
          viewBox: payload.viewBox,
          vectorPath: payload.vectorPath,
          pathData: VectorUtils.serializePath(payload.vectorPath),
          filters: {
            brightness: 100,
            contrast: 100,
            saturation: 100,
            grayscale: 0,
            sepia: 0,
            blur: 0,
            hueRotate: 0,
            vignette: 0,
            opacity: 1,
          },
          blendMode: 'normal',
          skewX: 0,
          skewY: 0,
          perspective: 0,
          rotateX: 0,
          rotateY: 0,
        };
        addLayer(newLayer);
      }
      setActiveVectorPath((prev) => (prev === null ? prev : null));
      setSelectedVectorPointIndices((prev) => (prev.length === 0 ? prev : []));
    }
  }, [isDrawing, brushType]);

  const handleUpdateVectorPath = (pathData: VectorPath) => {
    setActiveVectorPath(pathData);
  };

  const handleClose = () => {
    useStore.getState().setPenMode(false);
    if (onClosePenMode) {
      onClosePenMode();
    }
  };

  if (!(isDrawing && brushType === 'vector_pencil' && activeVectorPath)) {
    return null;
  }

  return (
    <div className="absolute inset-0 z-modal pointer-events-none">
      <PathEditorOverlay
        path={activeVectorPath}
        zoom={zoom}
        panOffset={panOffset}
        isSpacePanning={isSpacePanning}
        initialStrokeColor={brushColor}
        onStyleChange={handleStyleChange}
        onUpdate={handleUpdateVectorPath}
        onSelectPoint={setSelectedVectorPointIndices}
        selectedPointIndices={selectedVectorPointIndices}
        onClose={handleClose}
      />
    </div>
  );
};
