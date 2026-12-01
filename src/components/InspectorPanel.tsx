import React, { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  Shapes,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Unlock,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ASPECT_RATIO_SIZES,
  AspectRatio,
  CardBackground,
  CardLayer,
  CardPage,
  ImageLayer,
  LogoLayer,
  ShapeLayer,
  TextLayer,
} from '../types/cardnews';
import { FONT_OPTIONS, TEMPLATE_IMAGES } from '../data/templates';
import { safeFetchJson } from '../utils/api';
import { buildPageImagePrompt, pickContrastSafeBgOverlay } from '../utils/imagePrompt';

interface InspectorPanelProps {
  page: CardPage;
  projectTitle?: string;
  aspectRatio: AspectRatio;
  selectedLayer: CardLayer | null;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, patch: Partial<CardLayer>, commitHistory?: boolean) => void;
  onAddLayer: (type: CardLayer['type'], extra?: Partial<CardLayer>) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onReorderLayer: (id: string, direction: 'up' | 'down') => void;
  onUpdateBackground: (bg: Partial<CardBackground>, commitHistory?: boolean) => void;
  onRefreshEngineStatus?: () => void;
}

const SOLID_SWATCHES = [
  '#FFFFFF',
  '#FAF9F6',
  '#F5F3FF',
  '#F3F6FA',
  '#F7F3EC',
  '#111827',
  '#0F1115',
  '#1E1633',
  '#06281E',
  '#0F2547',
];

const GRADIENT_PRESETS = [
  { label: '소프트 라벤더', value: 'linear-gradient(155deg, #FFFFFF 0%, #EDE9FE 100%)' },
  { label: '딥 바이올렛', value: 'linear-gradient(160deg, #1E1633 0%, #3B236E 100%)' },
  { label: '옵시디언 다크', value: 'linear-gradient(155deg, #0F1115 0%, #1E2430 100%)' },
  { label: '웜 트래버틴', value: 'linear-gradient(150deg, #FAF7F2 0%, #EFE6D8 100%)' },
  { label: '에메랄드 딥', value: 'linear-gradient(150deg, #042118 0%, #0C3B2E 100%)' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  page,
  projectTitle,
  aspectRatio,
  selectedLayer,
  onSelectLayer,
  onUpdateLayer,
  onAddLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onReorderLayer,
  onUpdateBackground,
  onRefreshEngineStatus,
}) => {
  const [tab, setTab] = useState<'props' | 'layers' | 'bg' | 'ai'>('props');
  const { width: canvasW, height: canvasH } = ASPECT_RATIO_SIZES[aspectRatio];

  // Cloudflare FLUX.1 Schnell states
  const [fluxPrompt, setFluxPrompt] = useState('');
  const [fluxTarget, setFluxTarget] = useState<'layer' | 'background'>('layer');
  const [fluxLoading, setFluxLoading] = useState(false);
  const [fluxError, setFluxError] = useState<string | null>(null);

  useEffect(() => {
    setFluxPrompt(page.imagePrompt || '');
    setFluxError(null);
  }, [page.id, page.imagePrompt]);

  // AI Image Gen/Edit & Omni Video states
  const [aiImgPrompt, setAiImgPrompt] = useState('');
  const [aiImgLoading, setAiImgLoading] = useState(false);
  const [aiImgError, setAiImgError] = useState<string | null>(null);

  const [videoSourceDataUrl, setVideoSourceDataUrl] = useState<string>('');
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('9:16');
  const [videoPrompt, setVideoPrompt] = useState(
    'Subtle cinematic camera push-in with natural light movement.',
  );
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'layer' | 'new-layer' | 'background' | 'video-source',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      if (target === 'layer' && selectedLayer?.type === 'image') {
        onUpdateLayer(selectedLayer.id, { src: dataUrl }, true);
      } else if (target === 'new-layer') {
        onAddLayer('image', { src: dataUrl } as Partial<ImageLayer>);
      } else if (target === 'background') {
        onUpdateBackground({ type: 'image', imageSrc: dataUrl, overlayOpacity: 0.45 }, true);
      } else if (target === 'video-source') {
        setVideoSourceDataUrl(dataUrl);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAlign = (align: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => {
    if (!selectedLayer) return;
    if (align === 'left') onUpdateLayer(selectedLayer.id, { x: Math.round(canvasW * 0.085) }, true);
    if (align === 'centerH')
      onUpdateLayer(selectedLayer.id, { x: Math.round((canvasW - selectedLayer.width) / 2) }, true);
    if (align === 'right')
      onUpdateLayer(
        selectedLayer.id,
        { x: Math.round(canvasW - canvasW * 0.085 - selectedLayer.width) },
        true,
      );
    if (align === 'top') onUpdateLayer(selectedLayer.id, { y: Math.round(canvasH * 0.08) }, true);
    if (align === 'centerV')
      onUpdateLayer(selectedLayer.id, { y: Math.round((canvasH - selectedLayer.height) / 2) }, true);
    if (align === 'bottom')
      onUpdateLayer(
        selectedLayer.id,
        { y: Math.round(canvasH - canvasH * 0.08 - selectedLayer.height) },
        true,
      );
  };

  const toBase64FromUrl = async (src: string): Promise<{ base64: string; mime: string }> => {
    if (src.startsWith('data:')) {
      const [header, b64] = src.split(',');
      const mime = header.match(/data:([^;]+)/)?.[1] || 'image/png';
      return { base64: b64, mime };
    }
    const resp = await fetch(src);
    const blob = await resp.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = reader.result as string;
        const [header, b64] = res.split(',');
        const mime = header.match(/data:([^;]+)/)?.[1] || blob.type || 'image/jpeg';
        resolve({ base64: b64, mime });
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const handleFluxGenerate = async (
    overrideTarget?: 'layer' | 'background',
    promptOverride?: string,
  ) => {
    const targetMode = overrideTarget || fluxTarget;
    const promptToUse =
      promptOverride?.trim() ||
      fluxPrompt.trim() ||
      page.imagePrompt?.trim() ||
      buildPageImagePrompt(page, projectTitle);
    if (!promptToUse) {
      setFluxError('이미지 또는 배경 생성 프롬프트를 입력해 주세요.');
      return;
    }
    setFluxError(null);
    setFluxLoading(true);
    try {
      const data = await safeFetchJson<{ imageDataUrl: string; model: string }>(
        '/api/generate-image',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptToUse,
            steps: 4,
            styleHint: page.designDirection,
          }),
        },
      );

      if (targetMode === 'background') {
        const safeOverlay = pickContrastSafeBgOverlay(page);
        onUpdateBackground(
          {
            type: 'image',
            imageSrc: data.imageDataUrl,
            overlayColor:
              page.background.type === 'image' && page.background.overlayColor
                ? page.background.overlayColor
                : safeOverlay.overlayColor,
            overlayOpacity:
              page.background.type === 'image' && page.background.overlayOpacity !== undefined
                ? page.background.overlayOpacity
                : safeOverlay.overlayOpacity,
          },
          true,
        );
      } else if (selectedLayer?.type === 'image') {
        onUpdateLayer(selectedLayer.id, { src: data.imageDataUrl }, true);
      } else {
        const existingImgLayer = page.layers.find((l) => l.type === 'image');
        if (existingImgLayer) {
          onUpdateLayer(existingImgLayer.id, { src: data.imageDataUrl }, true);
        } else {
          onAddLayer('image', { src: data.imageDataUrl } as Partial<ImageLayer>);
        }
      }
      onRefreshEngineStatus?.();
    } catch (err) {
      setFluxError(err instanceof Error ? err.message : 'FLUX 이미지 생성 중 오류가 발생했습니다.');
      onRefreshEngineStatus?.();
    } finally {
      setFluxLoading(false);
    }
  };

  const handleAiImageAction = async (editExisting: boolean) => {
    if (!aiImgPrompt.trim()) {
      setAiImgError('이미지 생성 또는 편집 프롬프트를 입력해 주세요.');
      return;
    }
    setAiImgError(null);
    setAiImgLoading(true);
    try {
      let sourceImageBase64: string | undefined;
      let sourceMimeType: string | undefined;
      if (editExisting && selectedLayer?.type === 'image') {
        const extracted = await toBase64FromUrl(selectedLayer.src);
        sourceImageBase64 = extracted.base64;
        sourceMimeType = extracted.mime;
      }
      const data = await safeFetchJson<{ imageDataUrl: string }>('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiImgPrompt.trim(),
          aspectRatio,
          sourceImageBase64,
          sourceMimeType,
        }),
      });
      if (selectedLayer?.type === 'image') {
        onUpdateLayer(selectedLayer.id, { src: data.imageDataUrl }, true);
      } else {
        onAddLayer('image', { src: data.imageDataUrl } as Partial<ImageLayer>);
      }
    } catch (err) {
      setAiImgError(err instanceof Error ? err.message : '이미지 AI 처리 중 오류가 발생했습니다.');
    } finally {
      setAiImgLoading(false);
    }
  };

  const handleAnimateToVideo = async () => {
    const chosenSrc =
      videoSourceDataUrl ||
      (selectedLayer?.type === 'image' ? selectedLayer.src : undefined) ||
      page.background.imageSrc ||
      page.layers.find((l): l is ImageLayer => l.type === 'image')?.src;

    if (!chosenSrc) {
      setVideoError('변환할 사진을 먼저 업로드하거나 카드의 이미지 레이어를 선택해 주세요.');
      return;
    }

    setVideoError(null);
    setVideoLoading(true);
    try {
      const { base64, mime } = await toBase64FromUrl(chosenSrc);
      const data = await safeFetchJson<{ videoDataUrl: string }>('/api/ai/animate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: mime,
          motionPrompt: videoPrompt.trim(),
          aspectRatio: videoAspect,
        }),
      });
      setGeneratedVideoUrl(data.videoDataUrl);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : '영상 변환 중 오류가 발생했습니다.');
    } finally {
      setVideoLoading(false);
    }
  };

  const orderedLayers = [...page.layers].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <aside className="w-[332px] shrink-0 h-full bg-white border-l border-slate-200/80 flex flex-col">
      {/* Inspector Tabs */}
      <div className="px-3 pt-3 pb-2 border-b border-slate-100">
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { id: 'props', label: '속성', Icon: TypeIcon },
              { id: 'layers', label: '레이어', Icon: Layers },
              { id: 'bg', label: '배경', Icon: Palette },
              { id: 'ai', label: 'AI 미디어', Icon: Sparkles },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-1.5 px-1 text-[11px] font-semibold rounded-md transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white text-violet-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <t.Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Inspector Scroll Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === 'props' && (
          <>
            {/* Quick Add Element Strip */}
            <div>
              <div className="text-[11px] font-semibold text-slate-400 mb-2">요소 추가</div>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddLayer('text')}
                  className="py-2 px-1 border border-slate-200 rounded-lg hover:border-violet-300 hover:bg-violet-50/40 text-[11px] font-medium text-slate-700 flex flex-col items-center gap-1"
                >
                  <TypeIcon className="w-3.5 h-3.5 text-violet-600" />
                  <span>텍스트</span>
                </button>
                <label className="cursor-pointer py-2 px-1 border border-slate-200 rounded-lg hover:border-violet-300 hover:bg-violet-50/40 text-[11px] font-medium text-slate-700 flex flex-col items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-violet-600" />
                  <span>이미지</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageFileUpload(e, 'new-layer')}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onAddLayer('shape')}
                  className="py-2 px-1 border border-slate-200 rounded-lg hover:border-violet-300 hover:bg-violet-50/40 text-[11px] font-medium text-slate-700 flex flex-col items-center gap-1"
                >
                  <Shapes className="w-3.5 h-3.5 text-violet-600" />
                  <span>도형</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAddLayer('logo')}
                  className="py-2 px-1 border border-slate-200 rounded-lg hover:border-violet-300 hover:bg-violet-50/40 text-[11px] font-medium text-slate-700 flex flex-col items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 text-violet-600" />
                  <span>로고</span>
                </button>
              </div>
            </div>

            {!selectedLayer ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-center space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">선택된 레이어가 없습니다</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  중앙 캔버스에서 텍스트, 이미지, 도형을 클릭하면 위치·크기·스타일을 편집할 수 있습니다.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Layer Header & Quick Actions */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-800 truncate">
                    {selectedLayer.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(selectedLayer.id, { locked: !selectedLayer.locked }, true)
                      }
                      title={selectedLayer.locked ? '잠금 해제' : '잠금'}
                      className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
                    >
                      {selectedLayer.locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateLayer(selectedLayer.id)}
                      title="레이어 복제"
                      className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLayer(selectedLayer.id)}
                      title="레이어 삭제"
                      className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Alignment Tools */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 mb-1.5">캔버스 정렬</div>
                  <div className="grid grid-cols-6 gap-1">
                    {(
                      [
                        { id: 'left', label: '좌' },
                        { id: 'centerH', label: '중앙' },
                        { id: 'right', label: '우' },
                        { id: 'top', label: '상' },
                        { id: 'centerV', label: '수직' },
                        { id: 'bottom', label: '하' },
                      ] as const
                    ).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => handleAlign(a.id)}
                        className="py-1 text-[11px] font-medium border border-slate-200 rounded hover:border-violet-400 hover:text-violet-700"
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Position / Size / Rotation / Opacity */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-slate-500">
                    X 좌표
                    <input
                      type="number"
                      value={selectedLayer.x}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { x: Number(e.target.value) }, true)
                      }
                      className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 border border-slate-200 rounded tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    Y 좌표
                    <input
                      type="number"
                      value={selectedLayer.y}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { y: Number(e.target.value) }, true)
                      }
                      className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 border border-slate-200 rounded tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    너비 (W)
                    <input
                      type="number"
                      value={selectedLayer.width}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          { width: Math.max(20, Number(e.target.value)) },
                          true,
                        )
                      }
                      className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 border border-slate-200 rounded tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    높이 (H)
                    <input
                      type="number"
                      value={selectedLayer.height}
                      onChange={(e) =>
                        onUpdateLayer(
                          selectedLayer.id,
                          { height: Math.max(2, Number(e.target.value)) },
                          true,
                        )
                      }
                      className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 border border-slate-200 rounded tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    회전 (°)
                    <input
                      type="number"
                      value={selectedLayer.rotation}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { rotation: Number(e.target.value) }, true)
                      }
                      className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 border border-slate-200 rounded tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    투명도 ({Math.round(selectedLayer.opacity * 100)}%)
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedLayer.opacity}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, { opacity: Number(e.target.value) }, true)
                      }
                      className="mt-2 w-full accent-violet-600"
                    />
                  </label>
                </div>

                {/* TEXT LAYER CONTROLS */}
                {selectedLayer.type === 'text' && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        텍스트 내용
                      </label>
                      <textarea
                        rows={3}
                        value={selectedLayer.text}
                        onChange={(e) =>
                          onUpdateLayer(
                            selectedLayer.id,
                            { text: e.target.value } as Partial<TextLayer>,
                            true,
                          )
                        }
                        className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        글꼴
                      </label>
                      <select
                        value={selectedLayer.fontFamily}
                        onChange={(e) =>
                          onUpdateLayer(
                            selectedLayer.id,
                            { fontFamily: e.target.value } as Partial<TextLayer>,
                            true,
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <label className="text-[11px] text-slate-500">
                        크기 (px)
                        <input
                          type="number"
                          min={12}
                          max={200}
                          value={selectedLayer.fontSize}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { fontSize: Number(e.target.value) } as Partial<TextLayer>,
                              true,
                            )
                          }
                          className="mt-0.5 w-full px-2 py-1 text-xs text-slate-800 border border-slate-200 rounded tabular-nums"
                        />
                      </label>
                      <label className="text-[11px] text-slate-500">
                        굵기
                        <select
                          value={selectedLayer.fontWeight}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { fontWeight: Number(e.target.value) } as Partial<TextLayer>,
                              true,
                            )
                          }
                          className="mt-0.5 w-full px-1.5 py-1 text-xs text-slate-800 border border-slate-200 rounded bg-white"
                        >
                          <option value={400}>Regular</option>
                          <option value={500}>Medium</option>
                          <option value={600}>SemiBold</option>
                          <option value={700}>Bold</option>
                          <option value={800}>ExtraBold</option>
                        </select>
                      </label>
                      <label className="text-[11px] text-slate-500">
                        글자색
                        <input
                          type="color"
                          value={selectedLayer.color}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { color: e.target.value } as Partial<TextLayer>,
                              true,
                            )
                          }
                          className="mt-0.5 w-full h-7 p-0.5 border border-slate-200 rounded cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-slate-500">
                        줄 간격 ({selectedLayer.lineHeight})
                        <input
                          type="range"
                          min={1.0}
                          max={2.2}
                          step={0.05}
                          value={selectedLayer.lineHeight}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { lineHeight: Number(e.target.value) } as Partial<TextLayer>,
                              true,
                            )
                          }
                          className="mt-1.5 w-full accent-violet-600"
                        />
                      </label>
                      <label className="text-[11px] text-slate-500">
                        자간 ({selectedLayer.letterSpacing}px)
                        <input
                          type="range"
                          min={-4}
                          max={12}
                          step={0.5}
                          value={selectedLayer.letterSpacing}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { letterSpacing: Number(e.target.value) } as Partial<TextLayer>,
                              true,
                            )
                          }
                          className="mt-1.5 w-full accent-violet-600"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">텍스트 정렬</span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'left', Icon: AlignLeft },
                            { id: 'center', Icon: AlignCenter },
                            { id: 'right', Icon: AlignRight },
                          ] as const
                        ).map((al) => (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() =>
                              onUpdateLayer(
                                selectedLayer.id,
                                { textAlign: al.id } as Partial<TextLayer>,
                                true,
                              )
                            }
                            className={`p-1.5 rounded border ${
                              selectedLayer.textAlign === al.id
                                ? 'bg-violet-50 border-violet-400 text-violet-700'
                                : 'border-slate-200 text-slate-500'
                            }`}
                          >
                            <al.Icon className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* IMAGE LAYER CONTROLS */}
                {selectedLayer.type === 'image' && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={fluxLoading}
                        onClick={() => handleFluxGenerate('layer')}
                        className="py-2 px-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1"
                      >
                        {fluxLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        FLUX 다시 생성
                      </button>
                      <label className="cursor-pointer py-2 px-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg text-center inline-flex items-center justify-center gap-1">
                        <Upload className="w-3.5 h-3.5" />
                        이미지 교체
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageFileUpload(e, 'layer')}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const safeOverlay = pickContrastSafeBgOverlay(page);
                          onUpdateBackground(
                            {
                              type: 'image',
                              imageSrc: selectedLayer.src,
                              overlayColor: safeOverlay.overlayColor,
                              overlayOpacity: safeOverlay.overlayOpacity,
                            },
                            true,
                          );
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50"
                      >
                        배경으로 설정
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLayer(selectedLayer.id)}
                        className="px-2.5 py-1.5 text-xs font-semibold border border-red-200 text-red-600 rounded-lg hover:bg-red-50 inline-flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        이미지 삭제
                      </button>
                    </div>
                    {fluxError && (
                      <div className="p-2 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-red-700 truncate">{fluxError}</span>
                        <button
                          type="button"
                          onClick={() => handleFluxGenerate('layer')}
                          className="px-2 py-0.5 text-[11px] font-semibold bg-white border border-red-200 text-red-700 rounded shrink-0"
                        >
                          재시도
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-1.5">
                      {Object.entries(TEMPLATE_IMAGES).map(([key, url]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            onUpdateLayer(selectedLayer.id, { src: url } as Partial<ImageLayer>, true)
                          }
                          className="h-12 rounded-md overflow-hidden border border-slate-200 hover:border-violet-500"
                        >
                          <img src={url} alt={key} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11px] text-slate-500">
                        확대 / 자르기 스케일 ({selectedLayer.cropScale.toFixed(2)}x)
                        <input
                          type="range"
                          min={1}
                          max={2.5}
                          step={0.05}
                          value={selectedLayer.cropScale}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { cropScale: Number(e.target.value) } as Partial<ImageLayer>,
                              true,
                            )
                          }
                          className="mt-1 w-full accent-violet-600"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block text-[11px] text-slate-500">
                          좌우 위치 ({selectedLayer.cropX}%)
                          <input
                            type="range"
                            min={-40}
                            max={40}
                            step={2}
                            value={selectedLayer.cropX}
                            onChange={(e) =>
                              onUpdateLayer(
                                selectedLayer.id,
                                { cropX: Number(e.target.value) } as Partial<ImageLayer>,
                                true,
                              )
                            }
                            className="mt-1 w-full accent-violet-600"
                          />
                        </label>
                        <label className="block text-[11px] text-slate-500">
                          상하 위치 ({selectedLayer.cropY}%)
                          <input
                            type="range"
                            min={-40}
                            max={40}
                            step={2}
                            value={selectedLayer.cropY}
                            onChange={(e) =>
                              onUpdateLayer(
                                selectedLayer.id,
                                { cropY: Number(e.target.value) } as Partial<ImageLayer>,
                                true,
                              )
                            }
                            className="mt-1 w-full accent-violet-600"
                          />
                        </label>
                      </div>
                      <label className="block text-[11px] text-slate-500">
                        모서리 둥글기 ({selectedLayer.borderRadius}px)
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={2}
                          value={selectedLayer.borderRadius}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { borderRadius: Number(e.target.value) } as Partial<ImageLayer>,
                              true,
                            )
                          }
                          className="mt-1 w-full accent-violet-600"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setVideoSourceDataUrl(selectedLayer.src);
                        setTab('ai');
                      }}
                      className="w-full py-2 px-3 bg-violet-50 border border-violet-200 text-violet-700 text-xs font-semibold rounded-lg hover:bg-violet-100 flex items-center justify-center gap-1.5"
                    >
                      <Film className="w-3.5 h-3.5" />
                      이 이미지 AI 편집 / 영상 변환하기
                    </button>
                  </div>
                )}

                {/* SHAPE LAYER CONTROLS */}
                {selectedLayer.type === 'shape' && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-slate-500">
                        채우기 색상
                        <input
                          type="color"
                          value={
                            selectedLayer.fill === 'transparent' ? '#ffffff' : selectedLayer.fill
                          }
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { fill: e.target.value } as Partial<ShapeLayer>,
                              true,
                            )
                          }
                          className="mt-0.5 w-full h-7 p-0.5 border border-slate-200 rounded cursor-pointer"
                        />
                      </label>
                      <label className="text-[11px] text-slate-500">
                        모서리 둥글기
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={selectedLayer.borderRadius}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { borderRadius: Number(e.target.value) } as Partial<ShapeLayer>,
                              true,
                            )
                          }
                          className="mt-0.5 w-full px-2 py-1 text-xs border border-slate-200 rounded"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* LOGO LAYER CONTROLS */}
                {selectedLayer.type === 'logo' && (
                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <label className="block text-[11px] text-slate-500">
                      브랜드 표기 텍스트
                      <input
                        type="text"
                        value={selectedLayer.brandText}
                        onChange={(e) =>
                          onUpdateLayer(
                            selectedLayer.id,
                            { brandText: e.target.value } as Partial<LogoLayer>,
                            true,
                          )
                        }
                        className="mt-0.5 w-full px-2.5 py-1.5 text-xs text-slate-800 border border-slate-200 rounded"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-slate-500">
                        크기
                        <input
                          type="number"
                          value={selectedLayer.fontSize}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { fontSize: Number(e.target.value) } as Partial<LogoLayer>,
                              true,
                            )
                          }
                          className="mt-0.5 w-full px-2 py-1 text-xs border border-slate-200 rounded"
                        />
                      </label>
                      <label className="text-[11px] text-slate-500">
                        색상
                        <input
                          type="color"
                          value={selectedLayer.color}
                          onChange={(e) =>
                            onUpdateLayer(
                              selectedLayer.id,
                              { color: e.target.value } as Partial<LogoLayer>,
                              true,
                            )
                          }
                          className="mt-0.5 w-full h-7 p-0.5 border border-slate-200 rounded"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* LAYERS TAB */}
        {tab === 'layers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                레이어 목록 ({page.layers.length})
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => onAddLayer('text')}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-violet-50 hover:text-violet-700 rounded"
                >
                  + 텍스트
                </button>
                <button
                  type="button"
                  onClick={() => onAddLayer('shape')}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-violet-50 hover:text-violet-700 rounded"
                >
                  + 도형
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              {orderedLayers.map((layer) => {
                const isSel = selectedLayer?.id === layer.id;
                return (
                  <div
                    key={layer.id}
                    onClick={() => onSelectLayer(layer.id)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-violet-50/70 border-violet-300'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-800 truncate">
                        {layer.name}
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase">{layer.type}</div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReorderLayer(layer.id, 'up');
                        }}
                        title="앞으로"
                        className="p-1 text-slate-400 hover:text-slate-800"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReorderLayer(layer.id, 'down');
                        }}
                        title="뒤로"
                        className="p-1 text-slate-400 hover:text-slate-800"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateLayer(layer.id, { visible: !layer.visible }, true);
                        }}
                        title="표시/숨김"
                        className="p-1 text-slate-400 hover:text-slate-800"
                      >
                        {layer.visible ? (
                          <Eye className="w-3 h-3" />
                        ) : (
                          <EyeOff className="w-3 h-3 text-slate-300" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateLayer(layer.id, { locked: !layer.locked }, true);
                        }}
                        title="잠금"
                        className="p-1 text-slate-400 hover:text-slate-800"
                      >
                        {layer.locked ? (
                          <Lock className="w-3 h-3 text-amber-600" />
                        ) : (
                          <Unlock className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLayer(layer.id);
                        }}
                        title="삭제"
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* BACKGROUND TAB */}
        {tab === 'bg' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'solid', label: '단색' },
                  { id: 'gradient', label: '그라데이션' },
                  { id: 'image', label: '배경 이미지' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateBackground({ type: m.id }, true)}
                  className={`py-1.5 text-[11px] font-semibold rounded-md ${
                    page.background.type === m.id
                      ? 'bg-white text-violet-700 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {page.background.type === 'solid' && (
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  배경 색상 선택
                  <input
                    type="color"
                    value={page.background.color || '#ffffff'}
                    onChange={(e) =>
                      onUpdateBackground({ type: 'solid', color: e.target.value }, true)
                    }
                    className="mt-1.5 w-full h-9 p-1 border border-slate-200 rounded-lg cursor-pointer"
                  />
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {SOLID_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateBackground({ type: 'solid', color: hex }, true)}
                      style={{ backgroundColor: hex }}
                      className="h-8 rounded-lg border border-slate-200 hover:scale-105 transition-transform"
                      title={hex}
                    />
                  ))}
                </div>
              </div>
            )}

            {page.background.type === 'gradient' && (
              <div className="space-y-2">
                {GRADIENT_PRESETS.map((g) => (
                  <button
                    key={g.label}
                    type="button"
                    onClick={() =>
                      onUpdateBackground({ type: 'gradient', gradient: g.value }, true)
                    }
                    className="w-full flex items-center gap-3 p-2 rounded-lg border border-slate-200 hover:border-violet-400"
                  >
                    <div
                      className="w-9 h-9 rounded-md border border-slate-200 shrink-0"
                      style={{ backgroundImage: g.value }}
                    />
                    <span className="text-xs font-medium text-slate-700">{g.label}</span>
                  </button>
                ))}
              </div>
            )}

            {page.background.type === 'image' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={fluxLoading}
                    onClick={() => handleFluxGenerate('background')}
                    className="py-2 px-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1"
                  >
                    {fluxLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    FLUX 배경 다시 생성
                  </button>
                  <label className="cursor-pointer py-2 px-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1">
                    <Upload className="w-3.5 h-3.5" />
                    배경 교체
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageFileUpload(e, 'background')}
                      className="hidden"
                    />
                  </label>
                </div>

                {fluxError && (
                  <div className="p-2 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-red-700 truncate">{fluxError}</span>
                    <button
                      type="button"
                      onClick={() => handleFluxGenerate('background')}
                      className="px-2 py-0.5 text-[11px] font-semibold bg-white border border-red-200 text-red-700 rounded shrink-0"
                    >
                      재시도
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                  {Object.entries(TEMPLATE_IMAGES).map(([key, url]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        const safeOverlay = pickContrastSafeBgOverlay(page);
                        onUpdateBackground(
                          {
                            type: 'image',
                            imageSrc: url,
                            overlayColor: safeOverlay.overlayColor,
                            overlayOpacity: safeOverlay.overlayOpacity,
                          },
                          true,
                        );
                      }}
                      className="h-14 rounded-lg overflow-hidden border border-slate-200 hover:border-violet-500"
                    >
                      <img src={url} alt={key} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <label className="block text-[11px] text-slate-500">
                  배경 오버레이 강도 ({Math.round((page.background.overlayOpacity ?? 0.45) * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={0.85}
                    step={0.05}
                    value={page.background.overlayOpacity ?? 0.45}
                    onChange={(e) =>
                      onUpdateBackground(
                        {
                          overlayOpacity: Number(e.target.value),
                          overlayColor: page.background.overlayColor || '#090D16',
                        },
                        true,
                      )
                    }
                    className="mt-1 w-full accent-violet-600"
                  />
                </label>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateBackground(
                      {
                        type: 'solid',
                        color: page.background.color || '#FFFFFF',
                        imageSrc: undefined,
                      },
                      true,
                    )
                  }
                  className="w-full py-1.5 px-3 text-xs font-semibold text-red-600 border border-red-200 rounded-lg hover:bg-red-50 inline-flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  배경 이미지 삭제
                </button>
              </div>
            )}
          </div>
        )}

        {/* AI STUDIO TAB: FLUX.1 Schnell Image Engine + Optional Gemini Edit & Omni Video */}
        {tab === 'ai' && (
          <div className="space-y-6">
            {/* 0. Cloudflare Workers AI FLUX.1 Schnell (Primary Image Engine) */}
            <div className="space-y-2.5 p-3 rounded-xl bg-violet-50/50 border border-violet-200/80">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900">FLUX.1 Schnell 이미지 · 배경</h3>
                <span className="text-[10px] font-mono text-violet-700">Cloudflare AI</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                사진과 그래픽 배경만 생성하며 텍스트는 HTML/SVG 레이어로 분리 유지됩니다.
              </p>

              <div className="grid grid-cols-2 gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setFluxTarget('layer')}
                  className={`py-1 text-[11px] font-semibold rounded ${
                    fluxTarget === 'layer'
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  이미지 레이어
                </button>
                <button
                  type="button"
                  onClick={() => setFluxTarget('background')}
                  className={`py-1 text-[11px] font-semibold rounded ${
                    fluxTarget === 'background'
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  카드 배경
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700">이미지 프롬프트</span>
                <button
                  type="button"
                  onClick={() => setFluxPrompt(buildPageImagePrompt(page, projectTitle))}
                  className="text-[11px] font-semibold text-violet-700 hover:text-violet-900 inline-flex items-center gap-1"
                >
                  <Wand2 className="w-3 h-3" />
                  페이지 주제 맞춤 생성
                </button>
              </div>

              <textarea
                rows={3}
                value={fluxPrompt}
                onChange={(e) => setFluxPrompt(e.target.value)}
                placeholder={
                  page.imagePrompt ||
                  '예: minimal warm architectural sunlight on travertine table, editorial photo'
                }
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
              />

              {fluxError && (
                <div className="p-2 rounded-lg bg-red-50 border border-red-200 space-y-1.5">
                  <p className="text-[11px] text-red-700 leading-relaxed">{fluxError}</p>
                  <button
                    type="button"
                    onClick={() => handleFluxGenerate()}
                    disabled={fluxLoading}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-200 text-red-700 rounded hover:bg-red-100 inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    재시도
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={fluxLoading}
                onClick={() => handleFluxGenerate()}
                className="w-full py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5"
              >
                {fluxLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {fluxLoading
                    ? 'FLUX 이미지 생성 중...'
                    : fluxTarget === 'background'
                      ? page.background.type === 'image'
                        ? 'FLUX 배경 다시 생성'
                        : 'FLUX 배경 생성'
                      : selectedLayer?.type === 'image'
                        ? 'FLUX 이미지 교체 / 다시 생성'
                        : 'FLUX 이미지 추가'}
                </span>
              </button>
            </div>

            {/* 1. AI Image Generation / Editing (Gemini Paid Option) */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">Gemini 이미지 생성 · 편집</h3>
                <span className="text-[10px] text-slate-400">유료 Gemini 키</span>
              </div>
              <textarea
                rows={2}
                value={aiImgPrompt}
                onChange={(e) => setAiImgPrompt(e.target.value)}
                placeholder={
                  selectedLayer?.type === 'image'
                    ? '선택한 이미지 수정 지시 (예: 따뜻한 오후 햇살 추가)'
                    : '생성할 카드 이미지를 묘사하세요'
                }
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
              />
              {aiImgError && (
                <p className="text-[11px] text-red-600 bg-red-50 p-2 rounded-lg leading-relaxed">
                  {aiImgError}
                </p>
              )}
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={aiImgLoading}
                  onClick={() => handleAiImageAction(false)}
                  className="flex-1 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1"
                >
                  {aiImgLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Gemini 이미지 생성
                </button>
                {selectedLayer?.type === 'image' && (
                  <button
                    type="button"
                    disabled={aiImgLoading}
                    onClick={() => handleAiImageAction(true)}
                    className="px-3 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                  >
                    선택 편집
                  </button>
                )}
              </div>
            </div>

            {/* 2. Animate Image into Video (Omni Flash via Interactions API) */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">이미지를 영상으로 변환</h3>
                <span className="text-[10px] text-slate-400">gemini-omni-1.2-flash</span>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex-1 cursor-pointer py-1.5 px-2.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-violet-600" />
                  사진 업로드
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageFileUpload(e, 'video-source')}
                    className="hidden"
                  />
                </label>
                <div className="flex gap-1">
                  {(['9:16', '16:9'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setVideoAspect(ratio)}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border tabular-nums ${
                        videoAspect === ratio
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              {(videoSourceDataUrl ||
                (selectedLayer?.type === 'image' ? selectedLayer.src : page.background.imageSrc)) && (
                <div className="h-24 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={
                      videoSourceDataUrl ||
                      (selectedLayer?.type === 'image'
                        ? selectedLayer.src
                        : page.background.imageSrc)
                    }
                    alt="영상 변환 원본"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <textarea
                rows={2}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder="움직임 연출 프롬프트 (예: 부드러운 카메라 줌인과 빛의 움직임)"
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
              />

              {videoError && (
                <p className="text-[11px] text-red-600 bg-red-50 p-2 rounded-lg leading-relaxed">
                  {videoError}
                </p>
              )}

              <button
                type="button"
                disabled={videoLoading}
                onClick={handleAnimateToVideo}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5"
              >
                {videoLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>영상 생성 중...</span>
                  </>
                ) : (
                  <>
                    <Film className="w-3.5 h-3.5" />
                    <span>릴스/쇼츠 영상 생성 ({videoAspect})</span>
                  </>
                )}
              </button>

              {generatedVideoUrl && (
                <div className="space-y-2 pt-2">
                  <video
                    src={generatedVideoUrl}
                    controls
                    loop
                    className="w-full rounded-lg border border-slate-200 bg-black"
                  />
                  <a
                    href={generatedVideoUrl}
                    download={`cardnews_motion_${videoAspect.replace(':', 'x')}.mp4`}
                    className="block text-center py-1.5 text-xs font-semibold text-violet-700 bg-violet-50 rounded-lg hover:bg-violet-100"
                  >
                    MP4 영상 다운로드
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
