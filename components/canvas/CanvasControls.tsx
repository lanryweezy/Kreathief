import React, { useMemo } from 'react';
import { Artboard, Layer } from '../../types';
import { MultiSelectionHandles } from './MultiSelectionHandles';
import { AlignmentPalette } from './AlignmentPalette';
import { FloatingLayerToolbar } from './FloatingLayerToolbar';
import { ContextMenu } from '../ContextMenu';
import { CanvasContextMenu } from '../CanvasContextMenu';

interface CanvasControlsProps {
  selectedLayerIds: string[];
  selectedLayers: Layer[];
  activeArtboard?: Artboard;
  interactionPreviewUpdates?: Record<string, Partial<Layer>>;
  isInteracting?: boolean;
  zoom: number;
  handleResizeStart: (e: React.MouseEvent, layer: Layer, handle: any) => void;
  handleRotateStart: (e: React.MouseEvent, layer: Layer) => void;
  contextMenu: { x: number; y: number; layerId: string } | null;
  setContextMenu: (menu: { x: number; y: number; layerId: string } | null) => void;
}

export const CanvasControls: React.FC<CanvasControlsProps> = React.memo(
  ({
    selectedLayerIds,
    selectedLayers,
    activeArtboard,
    interactionPreviewUpdates,
    isInteracting = false,
    zoom,
    handleResizeStart,
    handleRotateStart,
    contextMenu,
    setContextMenu,
  }) => {
    const effectiveSelectedLayers = useMemo(() => {
      if (!interactionPreviewUpdates || Object.keys(interactionPreviewUpdates).length === 0) {
        return selectedLayers;
      }
      return selectedLayers.map((l) =>
        interactionPreviewUpdates[l.id] ? ({ ...l, ...interactionPreviewUpdates[l.id] } as Layer) : l
      );
    }, [selectedLayers, interactionPreviewUpdates]);

    const artboardOffset = useMemo(
      () => ({
        x: activeArtboard?.x || 0,
        y: activeArtboard?.y || 0,
      }),
      [activeArtboard?.x, activeArtboard?.y]
    );

    const hasPreview = Boolean(interactionPreviewUpdates && Object.keys(interactionPreviewUpdates).length > 0);
    const hideFloatingChrome = isInteracting || hasPreview;

    return (
      <>
        {/* Floating Contextual Toolbar above any active selection (fades cleanly out while interacting) */}
        {selectedLayerIds.length > 0 && effectiveSelectedLayers.length > 0 && (
          <div className="absolute inset-0 pointer-events-none z-[82]">
            <FloatingLayerToolbar
              selectedLayerIds={selectedLayerIds}
              selectedLayers={effectiveSelectedLayers}
              zoom={zoom}
              artboardOffset={artboardOffset}
              isInteracting={hideFloatingChrome}
            />
          </div>
        )}

        {/* Global Multi-selection handles & floating alignment toolbar */}
        {selectedLayerIds.length > 1 && (
          <div className="absolute inset-0 pointer-events-none z-[80]">
            <MultiSelectionHandles
              layers={effectiveSelectedLayers}
              zoom={zoom}
              artboardOffset={artboardOffset}
              onResize={handleResizeStart}
              onRotate={handleRotateStart}
            />
            {!hideFloatingChrome && (
              <AlignmentPalette selectedLayerIds={selectedLayerIds} layers={effectiveSelectedLayers} zoom={zoom} />
            )}
          </div>
        )}

        {/* Context Menu */}
        {contextMenu &&
          (contextMenu.layerId === '__canvas__' ? (
            <CanvasContextMenu x={contextMenu.x} y={contextMenu.y} onClose={() => setContextMenu(null)} />
          ) : (
            <ContextMenu
              x={contextMenu.x}
              y={contextMenu.y}
              layerId={contextMenu.layerId}
              onClose={() => setContextMenu(null)}
            />
          ))}
      </>
    );
  }
);
CanvasControls.displayName = 'CanvasControls';
