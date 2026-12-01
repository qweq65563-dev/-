import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileArchive,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ASPECT_RATIO_SIZES,
  AspectRatio,
  CardBackground,
  CardCaption,
  CardLayer,
  CardPage,
  CardProject,
  CardTemplate,
} from '../types/cardnews';
import { CardRenderer } from './CardRenderer';
import { InspectorPanel } from './InspectorPanel';
import { CaptionPanel } from './CaptionPanel';
import { AiBulkEditModal } from './AiBulkEditModal';
import {
  downloadAllPagesPdf,
  downloadAllPagesZip,
  downloadSinglePagePng,
} from '../utils/exporter';
import { TEMPLATE_IMAGES } from '../data/templates';
import { safeFetchJson } from '../utils/api';

interface EditorViewProps {
  project: CardProject;
  onChangeProject: (next: CardProject, saveImmediately?: boolean) => void;
  onSaveAsTemplate: (tpl: CardTemplate) => void;
  onRetryFluxImage?: (pageId: string, promptOverride?: string) => void;
  onRefreshEngineStatus?: () => void;
  savingStatus: 'saved' | 'saving' | 'idle';
}

const RATIOS: AspectRatio[] = ['4:5', '1:1', '3:4', '9:16', '16:9'];

export const EditorView: React.FC<EditorViewProps> = ({
  project,
  onChangeProject,
  onSaveAsTemplate,
  onRetryFluxImage,
  onRefreshEngineStatus,
  savingStatus,
}) => {
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.42);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [improvingTitles, setImprovingTitles] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [exportingLabel, setExportingLabel] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [dragThumbIdx, setDragThumbIdx] = useState<number | null>(null);

  // Undo / Redo stacks storing CardPage[][] + AspectRatio snapshots
  const [undoStack, setUndoStack] = useState<CardPage[][]>([]);
  const [redoStack, setRedoStack] = useState<CardPage[][]>([]);
  const stageRef = useRef<HTMLDivElement>(null);

  const pages = project.pages;
  const safeIndex = Math.min(activePageIndex, Math.max(0, pages.length - 1));
  const currentPage = pages[safeIndex] ?? pages[0];
  const { width: canvasW, height: canvasH } = ASPECT_RATIO_SIZES[project.aspectRatio];

  // Auto-fit canvas scale cleanly on viewport resize or aspect ratio change
  useEffect(() => {
    const computeFitScale = () => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const availW = Math.max(260, rect.width - 72);
      const availH = Math.max(260, rect.height - 84);
      const fit = Math.min(availW / canvasW, availH / canvasH, 0.56);
      setZoom(Number(Math.max(0.22, fit).toFixed(2)));
    };
    computeFitScale();
    window.addEventListener('resize', computeFitScale);
    return () => window.removeEventListener('resize', computeFitScale);
  }, [canvasW, canvasH]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const commitPages = (nextPages: CardPage[], pushHistory = true) => {
    if (pushHistory) {
      setUndoStack((prev) => [...prev.slice(-29), structuredClone(project.pages)]);
      setRedoStack([]);
    }
    const total = nextPages.length;
    const syncedPages = nextPages.map((p, idx) => ({
      ...p,
      index: idx,
      layers: p.layers.map((l) =>
        l.type === 'text' && l.role === 'pageNumber'
          ? { ...l, text: `${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}` }
          : l,
      ),
    }));
    onChangeProject({
      ...project,
      pages: syncedPages,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAspectRatioChange = (nextRatio: AspectRatio) => {
    if (nextRatio === project.aspectRatio) return;
    const fromSize = ASPECT_RATIO_SIZES[project.aspectRatio];
    const toSize = ASPECT_RATIO_SIZES[nextRatio];
    const rx = toSize.width / fromSize.width;
    const ry = toSize.height / fromSize.height;
    const rFont = Math.min(rx, ry);

    setUndoStack((prev) => [...prev.slice(-29), structuredClone(project.pages)]);
    setRedoStack([]);

    const adaptedPages = project.pages.map((page) => ({
      ...page,
      layers: page.layers.map((layer) => {
        const basePatch = {
          ...layer,
          x: Math.round(layer.x * rx),
          y: Math.round(layer.y * ry),
          width: Math.max(20, Math.round(layer.width * rx)),
          height: Math.max(2, Math.round(layer.height * ry)),
        };
        if (basePatch.type === 'text') {
          return {
            ...basePatch,
            fontSize: Math.max(12, Math.round(basePatch.fontSize * (rFont < 1 ? Math.max(0.78, rFont) : Math.min(1.2, rFont)))),
          };
        }
        return basePatch;
      }),
    }));

    onChangeProject({
      ...project,
      aspectRatio: nextRatio,
      pages: adaptedPages,
      updatedAt: new Date().toISOString(),
    });
    showToast(`비율이 ${nextRatio} (${toSize.width}x${toSize.height})로 변경되었습니다.`);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevPages = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, structuredClone(project.pages)]);
    onChangeProject({ ...project, pages: prevPages });
    setSelectedLayerId(null);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextPages = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, structuredClone(project.pages)]);
    onChangeProject({ ...project, pages: nextPages });
    setSelectedLayerId(null);
  };

  // Keyboard shortcuts Ctrl+Z / Ctrl+Y
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!currentPage) {
    return null;
  }

  const selectedLayer =
    currentPage.layers.find((l) => l.id === selectedLayerId) || null;

  const handleUpdateLayer = (
    layerId: string,
    patch: Partial<CardLayer>,
    commitHistory = true,
  ) => {
    const nextPages = pages.map((page, idx) => {
      if (idx !== safeIndex) return page;
      return {
        ...page,
        layers: page.layers.map((l) => (l.id === layerId ? ({ ...l, ...patch } as CardLayer) : l)),
      };
    });
    commitPages(nextPages, commitHistory);
  };

  const handleAddLayer = (type: CardLayer['type'], extra?: Partial<CardLayer>) => {
    const id = `${type}-${Date.now()}`;
    const maxZ = currentPage.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    let newLayer: CardLayer;
    if (type === 'text') {
      newLayer = {
        id,
        type: 'text',
        name: '새 텍스트',
        x: Math.round(canvasW * 0.1),
        y: Math.round(canvasH * 0.4),
        width: Math.round(canvasW * 0.8),
        height: 140,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
        text: '더블클릭하여 텍스트를 입력하세요',
        fontFamily: '"Noto Sans KR", sans-serif',
        fontSize: 42,
        fontWeight: 700,
        color: '#18181B',
        lineHeight: 1.4,
        letterSpacing: -0.5,
        textAlign: 'left',
        ...extra,
      } as CardLayer;
    } else if (type === 'image') {
      newLayer = {
        id,
        type: 'image',
        name: '새 이미지',
        x: Math.round(canvasW * 0.12),
        y: Math.round(canvasH * 0.35),
        width: Math.round(canvasW * 0.76),
        height: Math.round(canvasH * 0.32),
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
        src: TEMPLATE_IMAGES.architecture,
        objectFit: 'cover',
        cropScale: 1,
        cropX: 0,
        cropY: 0,
        borderRadius: 20,
        ...extra,
      } as CardLayer;
    } else if (type === 'shape') {
      newLayer = {
        id,
        type: 'shape',
        name: '새 도형',
        shapeKind: 'rect',
        x: Math.round(canvasW * 0.15),
        y: Math.round(canvasH * 0.42),
        width: 360,
        height: 160,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
        fill: '#EDE9FE',
        borderRadius: 20,
        ...extra,
      } as CardLayer;
    } else {
      newLayer = {
        id,
        type: 'logo',
        name: '브랜드 로고',
        brandText: 'CARDNEWS AI',
        x: Math.round(canvasW * 0.085),
        y: Math.round(canvasH * 0.06),
        width: 320,
        height: 48,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: maxZ + 1,
        color: '#7C3AED',
        fontSize: 28,
        fontWeight: 700,
        fontFamily: '"Plus Jakarta Sans", "Noto Sans KR", sans-serif',
        ...extra,
      } as CardLayer;
    }

    const nextPages = pages.map((page, idx) =>
      idx === safeIndex ? { ...page, layers: [...page.layers, newLayer] } : page,
    );
    commitPages(nextPages, true);
    setSelectedLayerId(id);
  };

  const handleDuplicateLayer = (layerId: string) => {
    const target = currentPage.layers.find((l) => l.id === layerId);
    if (!target) return;
    const maxZ = currentPage.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const clone: CardLayer = {
      ...structuredClone(target),
      id: `${target.type}-${Date.now()}`,
      name: `${target.name} 복사본`,
      x: target.x + 28,
      y: target.y + 28,
      zIndex: maxZ + 1,
    };
    const nextPages = pages.map((p, idx) =>
      idx === safeIndex ? { ...p, layers: [...p.layers, clone] } : p,
    );
    commitPages(nextPages, true);
    setSelectedLayerId(clone.id);
  };

  const handleDeleteLayer = (layerId: string) => {
    const nextPages = pages.map((p, idx) =>
      idx === safeIndex ? { ...p, layers: p.layers.filter((l) => l.id !== layerId) } : p,
    );
    commitPages(nextPages, true);
    if (selectedLayerId === layerId) setSelectedLayerId(null);
  };

  const handleReorderLayer = (layerId: string, direction: 'up' | 'down') => {
    const sorted = [...currentPage.layers].sort((a, b) => a.zIndex - b.zIndex);
    const idx = sorted.findIndex((l) => l.id === layerId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
    const reassigned = sorted.map((l, i) => ({ ...l, zIndex: i + 1 }));
    const nextPages = pages.map((p, i) =>
      i === safeIndex ? { ...p, layers: reassigned } : p,
    );
    commitPages(nextPages, true);
  };

  const handleUpdateBackground = (bgPatch: Partial<CardBackground>, commitHistory = true) => {
    const nextPages = pages.map((p, idx) =>
      idx === safeIndex ? { ...p, background: { ...p.background, ...bgPatch } } : p,
    );
    commitPages(nextPages, commitHistory);
  };

  // Page operations
  const handleAddPage = () => {
    const base = currentPage;
    const newPage: CardPage = {
      ...structuredClone(base),
      id: `page-${Date.now()}`,
      index: pages.length,
      role: 'body',
      title: `새 카드 ${pages.length + 1}`,
      layers: base.layers.map((l) => {
        const cloned = { ...structuredClone(l), id: `${l.type}-${Math.random().toString(36).slice(2, 8)}` };
        if (cloned.type === 'text' && cloned.role === 'pageNumber') {
          cloned.text = `${String(pages.length + 1).padStart(2, '0')} / ${String(pages.length + 1).padStart(2, '0')}`;
        }
        return cloned;
      }),
    };
    const nextPages = [...pages, newPage];
    commitPages(nextPages, true);
    setActivePageIndex(nextPages.length - 1);
    setSelectedLayerId(null);
  };

  const handleDuplicatePage = () => {
    const clone: CardPage = {
      ...structuredClone(currentPage),
      id: `page-${Date.now()}`,
      layers: currentPage.layers.map((l) => ({
        ...structuredClone(l),
        id: `${l.type}-${Math.random().toString(36).slice(2, 8)}`,
      })),
    };
    const nextPages = [
      ...pages.slice(0, safeIndex + 1),
      clone,
      ...pages.slice(safeIndex + 1),
    ];
    commitPages(nextPages, true);
    setActivePageIndex(safeIndex + 1);
    setSelectedLayerId(null);
    showToast('현재 페이지를 복제했습니다.');
  };

  const handleDeletePage = () => {
    if (pages.length <= 1) {
      showToast('최소 1장의 카드는 유지되어야 합니다.');
      return;
    }
    const nextPages = pages.filter((_, idx) => idx !== safeIndex);
    commitPages(nextPages, true);
    setActivePageIndex(Math.max(0, safeIndex - 1));
    setSelectedLayerId(null);
    showToast('페이지를 삭제했습니다.');
  };

  const handleReorderThumbnails = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const next = [...pages];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitPages(next, true);
    setActivePageIndex(toIdx);
  };

  const handleExport = async (kind: 'png' | 'zip' | 'pdf') => {
    setShowDownloadMenu(false);
    setExportingLabel(
      kind === 'png'
        ? `현재 카드 PNG (${canvasW}x${canvasH}) 출력 중...`
        : kind === 'zip'
          ? `전체 ${pages.length}장 PNG ZIP 압축 중...`
          : `전체 ${pages.length}장 PDF 생성 중...`,
    );
    try {
      if (kind === 'png') {
        await downloadSinglePagePng(currentPage, safeIndex, project.title, project.aspectRatio);
      } else if (kind === 'zip') {
        await downloadAllPagesZip(pages, project.title, project.aspectRatio);
      } else {
        await downloadAllPagesPdf(pages, project.title, project.aspectRatio);
      }
      showToast('파일 다운로드가 완료되었습니다.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '내보내기 중 오류가 발생했습니다.');
    } finally {
      setExportingLabel(null);
    }
  };

  const handleImproveTitles = async () => {
    setImprovingTitles(true);
    try {
      const slideInputs = pages.map((pg, idx) => {
        const titleLayer = pg.layers.find((l) => l.type === 'text' && l.role === 'title');
        const bodyLayer = pg.layers.find((l) => l.type === 'text' && l.role === 'body');
        return {
          index: idx,
          role: pg.role,
          title: (titleLayer?.type === 'text' ? titleLayer.text : pg.title) || pg.title,
          description: bodyLayer?.type === 'text' ? bodyLayer.text : '',
        };
      });
      const res = await safeFetchJson<{
        projectTitle: string;
        improvedTitles: { index: number; title: string; keyPoint?: string }[];
        engineUsed: string;
      }>('/api/ai/improve-titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: project.title,
          slides: slideInputs,
        }),
      });

      const titleMap = new Map(res.improvedTitles.map((it) => [it.index, it]));
      const nextPages = pages.map((pg, idx) => {
        const patch = titleMap.get(idx);
        if (!patch) return pg;
        return {
          ...pg,
          title: patch.title,
          keyPoint: patch.keyPoint ?? pg.keyPoint,
          layers: pg.layers.map((l) => {
            if (l.type === 'text' && l.role === 'title') {
              return { ...l, text: patch.title };
            }
            if (l.type === 'text' && l.role === 'kicker' && patch.keyPoint) {
              return { ...l, text: patch.keyPoint };
            }
            return l;
          }),
        };
      });

      commitPages(nextPages, true);
      showToast(`제목이 개선되었습니다 (${res.engineUsed})`);
      onRefreshEngineStatus?.();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '제목 개선 중 오류가 발생했습니다.');
      onRefreshEngineStatus?.();
    } finally {
      setImprovingTitles(false);
    }
  };

  const handleSaveCurrentAsTemplate = () => {
    const firstText = currentPage.layers.find((l) => l.type === 'text') as
      | { color?: string; fontFamily?: string }
      | undefined;
    const tpl: CardTemplate = {
      id: `tpl-custom-${Date.now()}`,
      name: `${project.title} 템플릿`,
      category: '미니멀',
      description: '편집기에서 저장한 내 커스텀 템플릿',
      supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
      defaultRatio: project.aspectRatio,
      layoutStyle: 'editorial_minimal',
      palette: {
        bg: currentPage.background.color || '#FFFFFF',
        surface: '#FFFFFF',
        text: firstText?.color || '#18181B',
        muted: '#6B7280',
        accent: '#7C3AED',
        ...(currentPage.background.gradient ? { gradient: currentPage.background.gradient } : {}),
      },
      typography: {
        titleFont: firstText?.fontFamily || '"Noto Sans KR", sans-serif',
        bodyFont: '"Noto Sans KR", sans-serif',
      },
      isCustom: true,
    };
    onSaveAsTemplate(tpl);
    showToast('내 템플릿으로 저장되었습니다.');
  };

  return (
    <div className="flex-1 h-screen flex flex-col overflow-hidden bg-[#F3F2F8]">
      {/* Top Editor Action Bar */}
      <header className="h-14 px-5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-4 shrink-0">
        {/* Left: Project Title + Undo/Redo */}
        <div className="flex items-center gap-3 min-w-0">
          <input
            type="text"
            value={project.title}
            onChange={(e) => onChangeProject({ ...project, title: e.target.value })}
            aria-label="프로젝트 제목"
            className="text-sm font-bold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-violet-400 focus:bg-white rounded-lg px-2 py-1 min-w-[180px] max-w-[300px] truncate focus:outline-none"
          />

          <div className="h-4 w-px bg-slate-200" />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="실행 취소 (Ctrl+Z)"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="다시 실행 (Ctrl+Y)"
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <span className="text-[11px] text-slate-400 whitespace-nowrap hidden xl:inline">
            {savingStatus === 'saving'
              ? '저장 중...'
              : savingStatus === 'saved'
                ? '자동 저장됨'
                : ''}
          </span>
        </div>

        {/* Right: Aspect Ratio, Save, AI Bulk Edit, Export */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="비율 선택"
            value={project.aspectRatio}
            onChange={(e) => handleAspectRatioChange(e.target.value as AspectRatio)}
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-violet-400 tabular-nums"
          >
            {RATIOS.map((r) => (
              <option key={r} value={r}>
                {r} ({ASPECT_RATIO_SIZES[r].width}x{ASPECT_RATIO_SIZES[r].height})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSaveCurrentAsTemplate}
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            템플릿 저장
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeProject(project, true);
              showToast('프로젝트가 저장되었습니다.');
            }}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            저장
          </button>

          {/* 제목 개선 (Groq) */}
          <button
            type="button"
            onClick={handleImproveTitles}
            disabled={improvingTitles}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            {improvingTitles ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5 text-violet-600" />
            )}
            제목 개선
          </button>

          {/* AI 전체 수정 Button (Top Right, Signature Light-Violet Accent) */}
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="px-3.5 py-1.5 text-xs font-semibold text-violet-700 bg-violet-100 hover:bg-violet-200/80 border border-violet-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI 전체 수정
          </button>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDownloadMenu((v) => !v)}
              disabled={Boolean(exportingLabel)}
              className="px-3.5 py-1.5 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {exportingLabel ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>다운로드</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {showDownloadMenu && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40">
                <button
                  type="button"
                  onClick={() => handleExport('png')}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-violet-50 hover:text-violet-700 flex items-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    현재 카드 PNG ({canvasW}x{canvasH})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('zip')}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-violet-50 hover:text-violet-700 flex items-center gap-2"
                >
                  <FileArchive className="w-3.5 h-3.5" />
                  <span>전체 {pages.length}장 PNG ZIP 다운로드</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('pdf')}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-violet-50 hover:text-violet-700 flex items-center gap-2"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>전체 {pages.length}장 PDF 다운로드</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Editor Workspace: Center Canvas + Right Inspector */}
      <div className="flex-1 flex overflow-hidden">
        {/* Center Column: Canvas Stage + Thumbnail Strip + Bottom Caption Panel */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Canvas Top Action Strip */}
          <div className="px-5 py-2 flex items-center justify-between gap-4 bg-[#F3F2F8] border-b border-slate-200/50 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActivePageIndex((i) => Math.max(0, i - 1));
                  setSelectedLayerId(null);
                }}
                disabled={safeIndex === 0}
                title="이전 페이지"
                className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 tabular-nums">
                {safeIndex + 1} / {pages.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActivePageIndex((i) => Math.min(pages.length - 1, i + 1));
                  setSelectedLayerId(null);
                }}
                disabled={safeIndex === pages.length - 1}
                title="다음 페이지"
                className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.05).toFixed(2))))}
                title="축소"
                className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-medium text-slate-500 w-10 text-center tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(0.9, Number((z + 0.05).toFixed(2))))}
                title="확대"
                className="p-1.5 bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <div className="h-4 w-px bg-slate-300 mx-1" />

              {onRetryFluxImage && (
                <button
                  type="button"
                  onClick={() => onRetryFluxImage(currentPage.id)}
                  disabled={currentPage.fluxImageStatus === 'generating'}
                  title="현재 카드의 주제와 디자인에 맞는 FLUX 이미지를 생성/재생성합니다"
                  className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-violet-700 hover:border-violet-400 disabled:opacity-50 inline-flex items-center gap-1"
                >
                  {currentPage.fluxImageStatus === 'generating' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : currentPage.layers.some((l) => l.type === 'image') ||
                    currentPage.background.type === 'image' ? (
                    <RefreshCw className="w-3.5 h-3.5" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                  {currentPage.layers.some((l) => l.type === 'image') ||
                  currentPage.background.type === 'image'
                    ? '이미지 다시 생성'
                    : 'FLUX 생성'}
                </button>
              )}
              <button
                type="button"
                onClick={handleDuplicatePage}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:border-violet-300 inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                복제
              </button>
              <button
                type="button"
                onClick={handleDeletePage}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:text-red-600 hover:border-red-200 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                삭제
              </button>
              <button
                type="button"
                onClick={() => handleExport('png')}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:border-violet-300 inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                PNG
              </button>
            </div>
          </div>

          {/* FLUX Image Generation Status / Retry Banner */}
          {currentPage.fluxImageStatus === 'generating' && (
            <div className="mx-5 mt-2 px-3.5 py-2 rounded-lg bg-violet-50 border border-violet-200 text-xs text-violet-800 flex items-center gap-2 shrink-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600" />
              <span>FLUX.1 Schnell 모델로 현재 카드의 배경/사진을 생성하고 있습니다...</span>
            </div>
          )}
          {currentPage.fluxImageStatus === 'error' && (
            <div className="mx-5 mt-2 px-3.5 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  이미지 생성 실패: {currentPage.fluxImageError || 'Cloudflare FLUX API 연결을 확인해 주세요.'}
                </span>
              </div>
              {onRetryFluxImage && (
                <button
                  type="button"
                  onClick={() => onRetryFluxImage(currentPage.id)}
                  className="px-3 py-1 bg-white border border-red-200 hover:bg-red-100 text-red-700 font-semibold rounded-md inline-flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  이미지 생성 재시도
                </button>
              )}
            </div>
          )}

          {/* Interactive Card Stage */}
          <div
            ref={stageRef}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedLayerId(null);
            }}
            className="flex-1 overflow-auto flex items-center justify-center p-6 relative"
          >
            {exportingLabel && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{exportingLabel}</span>
              </div>
            )}
            {toastMsg && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 bg-violet-700 text-white text-xs font-semibold rounded-lg shadow-lg flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>{toastMsg}</span>
              </div>
            )}

            <CardRenderer
              page={currentPage}
              aspectRatio={project.aspectRatio}
              scale={zoom}
              interactive
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              onUpdateLayer={handleUpdateLayer}
            />
          </div>

          {/* Bottom Page Thumbnails Strip (Click, Add, Drag & Drop Reorder) */}
          <div className="px-4 py-2.5 bg-white border-t border-slate-200/80 flex items-center gap-3 overflow-x-auto shrink-0">
            {pages.map((p, idx) => {
              const active = idx === safeIndex;
              return (
                <div
                  key={p.id}
                  draggable
                  onDragStart={() => setDragThumbIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragThumbIdx !== null) {
                      handleReorderThumbnails(dragThumbIdx, idx);
                      setDragThumbIdx(null);
                    }
                  }}
                  onClick={() => {
                    setActivePageIndex(idx);
                    setSelectedLayerId(null);
                  }}
                  className={`group relative shrink-0 cursor-pointer rounded-lg p-1 transition-all ${
                    active
                      ? 'ring-2 ring-violet-600 bg-violet-50/50'
                      : 'hover:bg-slate-100 border border-slate-200/70'
                  }`}
                >
                  <div className="rounded overflow-hidden pointer-events-none">
                    <CardRenderer page={p} aspectRatio={project.aspectRatio} scale={0.072} />
                  </div>
                  <div className="mt-1 text-[10px] font-semibold text-center text-slate-600 tabular-nums">
                    {idx + 1}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddPage}
              className="shrink-0 w-[76px] h-[106px] rounded-lg border border-dashed border-slate-300 hover:border-violet-500 hover:bg-violet-50/40 text-slate-500 hover:text-violet-700 flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span className="text-[11px] font-semibold">페이지 추가</span>
            </button>
          </div>

          {/* Bottom AI Caption Panel */}
          <CaptionPanel
            projectTitle={project.title}
            pages={pages}
            caption={project.caption}
            onUpdateCaption={(nextCaption: CardCaption) =>
              onChangeProject({ ...project, caption: nextCaption })
            }
          />
        </div>

        {/* Right Layer / Property / AI Media Inspector */}
        <InspectorPanel
          page={currentPage}
          projectTitle={project.title}
          aspectRatio={project.aspectRatio}
          selectedLayer={selectedLayer}
          onSelectLayer={setSelectedLayerId}
          onUpdateLayer={handleUpdateLayer}
          onAddLayer={handleAddLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onDeleteLayer={handleDeleteLayer}
          onReorderLayer={handleReorderLayer}
          onUpdateBackground={handleUpdateBackground}
          onRefreshEngineStatus={onRefreshEngineStatus}
        />
      </div>

      {/* AI Bulk Edit Modal */}
      {showBulkModal && (
        <AiBulkEditModal
          pages={pages}
          onClose={() => setShowBulkModal(false)}
          onApplyPages={(nextPages, summary) => {
            commitPages(nextPages, true);
            showToast(summary);
          }}
        />
      )}
    </div>
  );
};
