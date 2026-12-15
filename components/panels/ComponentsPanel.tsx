import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../store/useStore';
import { Icons } from '../../constants';
import { Layer, Artboard, ShapeLayer, TextLayer, ImageLayer, Gradient } from '../../types';
import { getShapeDefinition } from '../../utils/layers/shapeRegistry';
import { EmptyState } from '../EmptyState';
import { PanelHeader } from './PanelHeader';

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(255,255,255,0.04) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.04) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.04) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.04) 75%)',
  backgroundSize: '12px 12px',
  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
};

function buildGradientCss(gradient?: Gradient): string | undefined {
  if (!gradient || gradient.enabled === false || !gradient.colors?.length) {
    return undefined;
  }
  const stops = gradient.colors.map((c) => `${c.color} ${c.position}%`).join(', ');
  if (gradient.type === 'radial') {
    return `radial-gradient(circle, ${stops})`;
  }
  const angle = typeof gradient.angle === 'number' ? gradient.angle : 135;
  return `linear-gradient(${angle}deg, ${stops})`;
}

const LayerMiniPreview: React.FC<{ layer: Layer; childLayers?: Layer[] }> = ({ layer, childLayers }) => {
  const imageSrc = layer.type === 'image' ? (layer as ImageLayer).src : undefined;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  // Group composite thumbnail
  if (layer.isGroup && childLayers && childLayers.length > 0) {
    const visibleChildren = childLayers.filter((c) => c.visible !== false).slice(0, 8);
    if (visibleChildren.length > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const c of visibleChildren) {
        const w = Math.max(1, c.width || 100);
        const h = Math.max(1, c.height || 100);
        minX = Math.min(minX, c.x || 0);
        minY = Math.min(minY, c.y || 0);
        maxX = Math.max(maxX, (c.x || 0) + w);
        maxY = Math.max(maxY, (c.y || 0) + h);
      }
      const boxW = Math.max(1, maxX - minX);
      const boxH = Math.max(1, maxY - minY);
      return (
        <div className="relative w-full h-full overflow-hidden">
          {visibleChildren.map((child) => {
            const left = (((child.x || 0) - minX) / boxW) * 100;
            const top = (((child.y || 0) - minY) / boxH) * 100;
            const width = (Math.max(1, child.width || 100) / boxW) * 100;
            const height = (Math.max(1, child.height || 100) / boxH) * 100;
            return (
              <div
                key={child.id}
                className="absolute overflow-hidden flex items-center justify-center"
                style={{
                  left: `${left}%`,
                  top: `${top}%`,
                  width: `${Math.max(8, width)}%`,
                  height: `${Math.max(8, height)}%`,
                  opacity: child.opacity ?? 1,
                  transform: child.rotation ? `rotate(${child.rotation}deg)` : undefined,
                }}
              >
                <LayerMiniPreview layer={child} />
              </div>
            );
          })}
        </div>
      );
    }
  }

  // Image thumbnail
  if (layer.type === 'image') {
    const imgLayer = layer as ImageLayer;
    if (imgLayer.src && !imgFailed) {
      const flipTransform = [imgLayer.flipX ? 'scaleX(-1)' : '', imgLayer.flipY ? 'scaleY(-1)' : '']
        .filter(Boolean)
        .join(' ');
      return (
        <img
          src={imgLayer.src}
          alt={imgLayer.name || 'Image asset'}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain pointer-events-none select-none"
          style={{
            opacity: imgLayer.opacity ?? 1,
            transform: flipTransform || undefined,
            borderRadius: imgLayer.cornerRadius ? `${Math.min(imgLayer.cornerRadius, 12)}px` : undefined,
          }}
        />
      );
    }
    return <Icons.Image className="w-6 h-6 text-brand-400" />;
  }

  // Text thumbnail
  if (layer.type === 'text') {
    const textLayer = layer as TextLayer;
    const sampleText = (textLayer.text || textLayer.name || 'Aa').trim() || 'Aa';
    const hasGradient = Boolean(textLayer.gradient?.enabled);
    const textStyle: React.CSSProperties = {
      fontFamily: textLayer.fontFamily || 'Inter, sans-serif',
      fontWeight: textLayer.fontWeight || '700',
      fontStyle: textLayer.fontStyle || 'normal',
      textTransform: textLayer.textTransform || 'none',
      textAlign: textLayer.textAlign || 'center',
      color: hasGradient ? 'transparent' : textLayer.color || '#ffffff',
      backgroundImage: hasGradient
        ? `linear-gradient(${textLayer.gradient?.angle ?? 90}deg, ${textLayer.gradient?.startColor || '#ffffff'}, ${textLayer.gradient?.endColor || '#a855f7'})`
        : undefined,
      WebkitBackgroundClip: hasGradient ? 'text' : undefined,
      backgroundClip: hasGradient ? 'text' : undefined,
      WebkitTextStroke:
        textLayer.textStroke && textLayer.textStroke.width > 0
          ? `${Math.min(1.5, textLayer.textStroke.width * 0.25)}px ${textLayer.textStroke.color}`
          : undefined,
      textShadow: textLayer.neonGlow?.enabled
        ? `0 0 8px ${textLayer.neonGlow.color || textLayer.color || '#a855f7'}`
        : textLayer.textShadow
          ? `${Math.round(textLayer.textShadow.offsetX * 0.3)}px ${Math.round(textLayer.textShadow.offsetY * 0.3)}px ${Math.round(textLayer.textShadow.blur * 0.3)}px ${textLayer.textShadow.color}`
          : undefined,
      opacity: textLayer.opacity ?? 1,
    };

    return (
      <div className="w-full h-full flex items-center justify-center p-1.5 overflow-hidden">
        <span
          className="text-[13px] leading-tight line-clamp-3 break-words w-full select-none pointer-events-none"
          style={textStyle}
        >
          {sampleText}
        </span>
      </div>
    );
  }

  // Shape / Vector path thumbnail
  const shapeLayer = layer as ShapeLayer;
  if (shapeLayer.pathData) {
    const fill = shapeLayer.color || '#a855f7';
    return (
      <svg
        viewBox={shapeLayer.viewBox || '0 0 100 100'}
        className="w-full h-full p-1 pointer-events-none select-none"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d={shapeLayer.pathData}
          fill={fill}
          stroke={shapeLayer.stroke?.color}
          strokeWidth={shapeLayer.stroke?.width ? Math.max(1, shapeLayer.stroke.width * 0.5) : undefined}
          opacity={shapeLayer.opacity ?? 1}
        />
      </svg>
    );
  }

  const clipPath = getShapeDefinition(shapeLayer.type);
  const gradientBg = buildGradientCss(shapeLayer.gradient || shapeLayer.backgroundGradient);
  const fillImage = shapeLayer.imageFill?.src || shapeLayer.backgroundImage || shapeLayer.patternFill?.src;
  const aspect =
    shapeLayer.width && shapeLayer.height && shapeLayer.height > 0
      ? Math.max(0.35, Math.min(2.6, shapeLayer.width / shapeLayer.height))
      : 1;
  const previewWidthPct = aspect >= 1 ? 82 : Math.round(82 * aspect);
  const previewHeightPct = aspect >= 1 ? Math.round(82 / aspect) : 82;

  return (
    <div className="w-full h-full flex items-center justify-center p-1.5">
      <div
        className="pointer-events-none select-none"
        style={{
          width: `${previewWidthPct}%`,
          height: `${previewHeightPct}%`,
          backgroundColor: shapeLayer.color || '#7c3aed',
          backgroundImage: fillImage ? `url("${fillImage}")` : gradientBg,
          backgroundSize: fillImage ? 'cover' : undefined,
          backgroundPosition: fillImage ? 'center' : undefined,
          clipPath: clipPath && shapeLayer.type !== 'circle' ? clipPath : undefined,
          borderRadius:
            shapeLayer.type === 'circle'
              ? '9999px'
              : shapeLayer.cornerRadius
                ? `${Math.min(14, Math.max(2, Math.round(shapeLayer.cornerRadius * 0.35)))}px`
                : '3px',
          border:
            shapeLayer.stroke && shapeLayer.stroke.width > 0 && !clipPath
              ? `${Math.min(3, Math.max(1, Math.round(shapeLayer.stroke.width * 0.4)))}px solid ${shapeLayer.stroke.color}`
              : undefined,
          opacity: shapeLayer.opacity ?? 1,
        }}
      />
    </div>
  );
};

export const ComponentsPanel: React.FC = () => {
  const artboards = useStore((state) => state.artboards);
  const selectedLayerIds = useStore((state) => state.selectedLayerIds);
  const convertToComponent = useStore((state) => state.convertToComponent);
  const instantiateComponent = useStore((state) => state.instantiateComponent);
  const activeArtboardId = useStore((state) => state.activeArtboardId);

  // Find all Master Components along with any child layers for grouped components
  const masterComponents = useMemo(() => {
    const masters: Array<{ layer: Layer; children: Layer[] }> = [];
    artboards.forEach((a: Artboard) => {
      a.layers.forEach((l: Layer) => {
        if (l.componentId) {
          const children = l.isGroup ? a.layers.filter((c) => c.groupId === l.id && c.id !== l.id) : [];
          masters.push({ layer: l, children });
        }
      });
    });
    return masters;
  }, [artboards]);

  // Find selected layer to offer "Create Component" action
  const activeArtboard = artboards.find((a) => a.id === activeArtboardId);

  // O(1) Set lookup inside useMemo
  const selectedLayer = useMemo(() => {
    if (!activeArtboard || selectedLayerIds.length === 0) {
      return undefined;
    }
    const selectedIdsSet = new Set(selectedLayerIds);
    for (const layer of activeArtboard.layers) {
      if (selectedIdsSet.has(layer.id)) {
        return layer;
      }
    }
    return undefined;
  }, [activeArtboard, selectedLayerIds]);

  const canCreateComponent = selectedLayer && !selectedLayer.componentId && !selectedLayer.masterId;

  const handleCreateComponent = () => {
    if (selectedLayer) {
      convertToComponent(selectedLayer.id);
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-dark-2 overflow-hidden">
      <PanelHeader
        title="Asset Library"
        icon={<Icons.LayoutGrid className="w-5 h-5 text-brand-600" />}
        action={
          <span className="text-[10px] text-gray-500 font-mono bg-gray-800 px-1.5 py-0.5 rounded">
            {masterComponents.length} Components
          </span>
        }
      />
      {canCreateComponent && (
        <div className="p-4 border-b border-white/5 shrink-0">
          <button
            onClick={handleCreateComponent}
            className="w-full bg-brand-600 hover:bg-[#6b23c5] text-white text-xs font-bold py-2 rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-brand-600/20"
          >
            <Icons.Plus className="w-4 h-4" />
            Create Component from Selection
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {masterComponents.length === 0 ? (
          <EmptyState
            icon={Icons.LayoutGrid}
            title="No Components Yet"
            description="Convert any layer or group into a Master Component to reuse it across your project with global style syncing."
          />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {masterComponents.map(({ layer: master, children }) => (
              <div
                key={master.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('componentId', master.componentId!);
                }}
                onClick={() => instantiateComponent(master.componentId!)}
                className="group relative bg-[#1c1f24] border border-gray-800 rounded-xl p-2 cursor-pointer hover:border-brand-600 hover:bg-[#25282e] transition-all flex flex-col gap-1.5 overflow-hidden aspect-square shadow-sm"
                title={`Add ${master.name || 'Component'} to canvas`}
              >
                {/* Live Asset Thumbnail */}
                <div
                  className="flex-1 min-h-0 w-full rounded-lg bg-surface-dark-1/90 border border-white/[0.06] flex items-center justify-center overflow-hidden p-1.5 group-hover:scale-[1.03] transition-transform"
                  style={CHECKERBOARD_STYLE}
                >
                  <LayerMiniPreview layer={master} childLayers={children} />
                </div>

                <span className="text-[10px] text-gray-300 font-bold truncate w-full text-center group-hover:text-white px-0.5 shrink-0">
                  {master.name || 'Component'}
                </span>

                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-black/70 border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Icons.Plus className="w-3 h-3 text-white" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-4 bg-surface-dark-2 border-t border-gray-800">
        <p className="text-[10px] text-gray-500 leading-relaxed italic">
          Tip: Instances preserve text/image overrides but sync colors, shadows, and effects from the Master.
        </p>
      </div>
    </div>
  );
};

export default ComponentsPanel;
