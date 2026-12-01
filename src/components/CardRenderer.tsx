import React, { useEffect, useRef, useState } from 'react';
import { ASPECT_RATIO_SIZES, AspectRatio, CardLayer, CardPage } from '../types/cardnews';

interface CardRendererProps {
  page: CardPage;
  aspectRatio: AspectRatio;
  scale: number;
  interactive?: boolean;
  selectedLayerId?: string | null;
  onSelectLayer?: (layerId: string | null) => void;
  onUpdateLayer?: (layerId: string, patch: Partial<CardLayer>, commitHistory?: boolean) => void;
}

type DragMode =
  | { type: 'move'; layerId: string; startClientX: number; startClientY: number; origX: number; origY: number }
  | {
      type: 'resize';
      layerId: string;
      handle: 'nw' | 'ne' | 'sw' | 'se';
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    }
  | {
      type: 'rotate';
      layerId: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      origRot: number;
    };

export const CardRenderer: React.FC<CardRendererProps> = ({
  page,
  aspectRatio,
  scale,
  interactive = false,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
}) => {
  const { width, height } = ASPECT_RATIO_SIZES[aspectRatio];
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragMode, setDragMode] = useState<DragMode | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x?: number; y?: number }>({});

  useEffect(() => {
    if (!dragMode || !interactive || !onUpdateLayer) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (dragMode.type === 'move') {
        const dx = (e.clientX - dragMode.startClientX) / scale;
        const dy = (e.clientY - dragMode.startClientY) / scale;
        let nextX = Math.round(dragMode.origX + dx);
        let nextY = Math.round(dragMode.origY + dy);

        const targetLayer = page.layers.find((l) => l.id === dragMode.layerId);
        const guides: { x?: number; y?: number } = {};
        if (targetLayer) {
          const centerX = nextX + targetLayer.width / 2;
          const centerY = nextY + targetLayer.height / 2;
          if (Math.abs(centerX - width / 2) < 16) {
            nextX = Math.round(width / 2 - targetLayer.width / 2);
            guides.x = width / 2;
          }
          if (Math.abs(centerY - height / 2) < 16) {
            nextY = Math.round(height / 2 - targetLayer.height / 2);
            guides.y = height / 2;
          }
        }
        setSnapGuides(guides);
        onUpdateLayer(dragMode.layerId, { x: nextX, y: nextY }, false);
      } else if (dragMode.type === 'resize') {
        const dx = (e.clientX - dragMode.startClientX) / scale;
        const dy = (e.clientY - dragMode.startClientY) / scale;
        let x = dragMode.origX;
        let y = dragMode.origY;
        let w = dragMode.origW;
        let h = dragMode.origH;

        if (dragMode.handle.includes('e')) w = Math.max(40, Math.round(dragMode.origW + dx));
        if (dragMode.handle.includes('s')) h = Math.max(24, Math.round(dragMode.origH + dy));
        if (dragMode.handle.includes('w')) {
          const nextW = Math.max(40, Math.round(dragMode.origW - dx));
          x = Math.round(dragMode.origX + (dragMode.origW - nextW));
          w = nextW;
        }
        if (dragMode.handle.includes('n')) {
          const nextH = Math.max(24, Math.round(dragMode.origH - dy));
          y = Math.round(dragMode.origY + (dragMode.origH - nextH));
          h = nextH;
        }
        onUpdateLayer(dragMode.layerId, { x, y, width: w, height: h }, false);
      } else if (dragMode.type === 'rotate') {
        const angle =
          (Math.atan2(e.clientY - dragMode.centerY, e.clientX - dragMode.centerX) * 180) / Math.PI;
        const delta = angle - dragMode.startAngle;
        onUpdateLayer(dragMode.layerId, { rotation: Math.round(dragMode.origRot + delta) }, false);
      }
    };

    const handlePointerUp = () => {
      setSnapGuides({});
      // Commit final state to undo history
      const current = page.layers.find((l) => l.id === dragMode.layerId);
      if (current) {
        onUpdateLayer(
          dragMode.layerId,
          { x: current.x, y: current.y, width: current.width, height: current.height, rotation: current.rotation },
          true,
        );
      }
      setDragMode(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragMode, height, interactive, onUpdateLayer, page.layers, scale, width]);

  const sortedLayers = [...page.layers]
    .filter((l) => l.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const bgStyle: React.CSSProperties = {
    width,
    height,
    transform: `scale(${scale})`,
    transformOrigin: 'top left',
    backgroundColor: page.background.color || '#FFFFFF',
    backgroundImage:
      page.background.type === 'gradient' && page.background.gradient
        ? page.background.gradient
        : undefined,
  };

  return (
    <div
      style={{
        width: Math.round(width * scale),
        height: Math.round(height * scale),
        position: 'relative',
      }}
      className="select-none shrink-0"
    >
      <div
        ref={containerRef}
        style={bgStyle}
        onPointerDown={(e) => {
          if (!interactive) return;
          if (e.target === e.currentTarget) {
            setEditingTextId(null);
            onSelectLayer?.(null);
          }
        }}
        className="relative overflow-hidden shadow-[0_8px_30px_rgb(17,24,39,0.08)]"
      >
        {/* Background Image */}
        {page.background.type === 'image' && page.background.imageSrc && (
          <>
            <img
              src={page.background.imageSrc}
              alt="카드 배경"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{
                transform: `scale(${page.background.imageScale ?? 1}) translate(${page.background.imageX ?? 0}%, ${page.background.imageY ?? 0}%)`,
              }}
            />
            {(page.background.overlayOpacity ?? 0) > 0 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundColor: page.background.overlayColor || '#000000',
                  opacity: page.background.overlayOpacity ?? 0.45,
                }}
              />
            )}
          </>
        )}

        {/* Snap guides */}
        {interactive && snapGuides.x !== undefined && (
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-violet-500/70 pointer-events-none z-50"
            style={{ left: snapGuides.x }}
          />
        )}
        {interactive && snapGuides.y !== undefined && (
          <div
            className="absolute left-0 right-0 h-[2px] bg-violet-500/70 pointer-events-none z-50"
            style={{ top: snapGuides.y }}
          />
        )}

        {/* Layers */}
        {sortedLayers.map((layer) => {
          const isSelected = interactive && selectedLayerId === layer.id;
          const isEditing = interactive && editingTextId === layer.id && layer.type === 'text';

          return (
            <div
              key={layer.id}
              onPointerDown={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                onSelectLayer?.(layer.id);
                if (layer.locked || isEditing) return;
                setDragMode({
                  type: 'move',
                  layerId: layer.id,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origX: layer.x,
                  origY: layer.y,
                });
              }}
              onDoubleClick={(e) => {
                if (!interactive || layer.locked || layer.type !== 'text') return;
                e.stopPropagation();
                setEditingTextId(layer.id);
              }}
              style={{
                position: 'absolute',
                left: layer.x,
                top: layer.y,
                width: layer.width,
                height: layer.height,
                opacity: layer.opacity,
                transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
                transformOrigin: 'center center',
                cursor: interactive ? (layer.locked ? 'not-allowed' : isEditing ? 'text' : 'move') : 'default',
              }}
              className={
                isSelected
                  ? 'ring-2 ring-violet-600 ring-offset-0'
                  : interactive && !layer.locked
                    ? 'hover:ring-1 hover:ring-violet-400/70'
                    : ''
              }
            >
              {/* Layer Inner Content */}
              {layer.type === 'shape' && (
                <div
                  className="w-full h-full pointer-events-none"
                  style={{
                    backgroundColor: layer.fill || 'transparent',
                    borderRadius:
                      layer.shapeKind === 'circle' || layer.shapeKind === 'pill'
                        ? 9999
                        : layer.borderRadius,
                    border:
                      layer.stroke && (layer.strokeWidth ?? 0) > 0
                        ? `${layer.strokeWidth}px solid ${layer.stroke}`
                        : undefined,
                  }}
                />
              )}

              {layer.type === 'image' && (
                <div
                  className="w-full h-full overflow-hidden relative bg-slate-100"
                  style={{ borderRadius: layer.borderRadius }}
                >
                  <img
                    src={layer.src}
                    alt={layer.alt || layer.name}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-full h-full pointer-events-none"
                    style={{
                      objectFit: layer.objectFit || 'cover',
                      transform: `scale(${layer.cropScale || 1}) translate(${layer.cropX || 0}%, ${layer.cropY || 0}%)`,
                    }}
                  />
                  {(layer.overlayOpacity ?? 0) > 0 && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundColor: layer.overlayColor || '#000000',
                        opacity: layer.overlayOpacity,
                      }}
                    />
                  )}
                </div>
              )}

              {layer.type === 'logo' && (
                <div className="w-full h-full flex items-center gap-2.5 pointer-events-none">
                  {layer.logoSrc && (
                    <img
                      src={layer.logoSrc}
                      alt={layer.brandText}
                      referrerPolicy="no-referrer"
                      className="h-full w-auto object-contain"
                    />
                  )}
                  <span
                    style={{
                      color: layer.color,
                      fontFamily: layer.fontFamily,
                      fontSize: layer.fontSize,
                      fontWeight: layer.fontWeight,
                      letterSpacing: '0.04em',
                    }}
                  >
                    {layer.brandText}
                  </span>
                </div>
              )}

              {layer.type === 'text' && (
                <div
                  className="w-full h-full flex flex-col"
                  style={{
                    justifyContent:
                      layer.verticalAlign === 'middle'
                        ? 'center'
                        : layer.verticalAlign === 'bottom'
                          ? 'flex-end'
                          : 'flex-start',
                    backgroundColor:
                      layer.backgroundColor && layer.backgroundColor !== 'transparent'
                        ? layer.backgroundColor
                        : undefined,
                    borderRadius: layer.borderRadius ?? 0,
                    padding: layer.padding ?? 0,
                  }}
                >
                  {isEditing ? (
                    <textarea
                      autoFocus
                      value={layer.text}
                      onChange={(e) => onUpdateLayer?.(layer.id, { text: e.target.value }, false)}
                      onBlur={() => {
                        onUpdateLayer?.(layer.id, { text: layer.text }, true);
                        setEditingTextId(null);
                      }}
                      className="w-full h-full bg-transparent outline-none resize-none"
                      style={{
                        color: layer.color,
                        fontFamily: layer.fontFamily,
                        fontSize: layer.fontSize,
                        fontWeight: layer.fontWeight,
                        lineHeight: layer.lineHeight,
                        letterSpacing: `${layer.letterSpacing}px`,
                        textAlign: layer.textAlign,
                      }}
                    />
                  ) : (
                    <div
                      className="w-full whitespace-pre-wrap"
                      style={{
                        color: layer.color,
                        fontFamily: layer.fontFamily,
                        fontSize: layer.fontSize,
                        fontWeight: layer.fontWeight,
                        lineHeight: layer.lineHeight,
                        letterSpacing: `${layer.letterSpacing}px`,
                        textAlign: layer.textAlign,
                        wordBreak: 'keep-all',
                        overflowWrap: 'break-word',
                      }}
                    >
                      {layer.text}
                    </div>
                  )}
                </div>
              )}

              {/* Selection Handles */}
              {isSelected && !layer.locked && !isEditing && (
                <>
                  {(['nw', 'ne', 'sw', 'se'] as const).map((handle) => {
                    const posClass =
                      handle === 'nw'
                        ? '-top-2 -left-2 cursor-nwse-resize'
                        : handle === 'ne'
                          ? '-top-2 -right-2 cursor-nesw-resize'
                          : handle === 'sw'
                            ? '-bottom-2 -left-2 cursor-nesw-resize'
                            : '-bottom-2 -right-2 cursor-nwse-resize';
                    return (
                      <div
                        key={handle}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDragMode({
                            type: 'resize',
                            layerId: layer.id,
                            handle,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: layer.x,
                            origY: layer.y,
                            origW: layer.width,
                            origH: layer.height,
                          });
                        }}
                        className={`absolute w-4 h-4 bg-white border-2 border-violet-600 rounded-sm shadow ${posClass}`}
                      />
                    );
                  })}

                  {/* Rotation handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                      const centerX = rect.left + rect.width / 2;
                      const centerY = rect.top + rect.height / 2;
                      const startAngle =
                        (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) / Math.PI;
                      setDragMode({
                        type: 'rotate',
                        layerId: layer.id,
                        centerX,
                        centerY,
                        startAngle,
                        origRot: layer.rotation,
                      });
                    }}
                    title="드래그하여 회전"
                    className="absolute -top-9 left-1/2 -translate-x-1/2 w-5 h-5 bg-white border-2 border-violet-600 rounded-full cursor-grab flex items-center justify-center shadow"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-violet-600" />
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
