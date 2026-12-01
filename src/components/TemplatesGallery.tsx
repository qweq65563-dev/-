import React, { useMemo, useState } from 'react';
import { Eye, Heart, Loader2, Search, Sparkles, X } from 'lucide-react';
import {
  AspectRatio,
  CardProject,
  CardTemplate,
  TEMPLATE_CATEGORIES,
  TemplateCategory,
} from '../types/cardnews';
import { createSamplePagesForTemplate } from '../data/templates';
import { CardRenderer } from './CardRenderer';
import { safeFetchJson } from '../utils/api';

interface TemplatesGalleryProps {
  templates: CardTemplate[];
  favoriteIds: string[];
  onToggleFavorite: (templateId: string) => void;
  onCreateCustomTemplate: (tpl: CardTemplate) => void;
  workspaceId: string;
  folderId: string;
  onUseTemplate: (project: CardProject) => void;
}

export const TemplatesGallery: React.FC<TemplatesGalleryProps> = ({
  templates,
  favoriteIds,
  onToggleFavorite,
  onCreateCustomTemplate,
  workspaceId,
  folderId,
  onUseTemplate,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'전체' | TemplateCategory>('전체');
  const [ratioFilter, setRatioFilter] = useState<'전체' | AspectRatio>('전체');
  const [tab, setTab] = useState<'all' | 'favorites' | 'mine'>('all');
  const [previewTemplate, setPreviewTemplate] = useState<CardTemplate | null>(null);
  const [previewRatio, setPreviewRatio] = useState<AspectRatio>('4:5');
  const [customTopic, setCustomTopic] = useState('');

  // AI Template Creation modal
  const [showAiTplModal, setShowAiTplModal] = useState(false);
  const [aiTplPrompt, setAiTplPrompt] = useState('');
  const [aiTplCategory, setAiTplCategory] = useState<TemplateCategory>('미니멀');
  const [aiTplLoading, setAiTplLoading] = useState(false);
  const [aiTplError, setAiTplError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return templates.filter((tpl) => {
      if (tab === 'favorites' && !favoriteIds.includes(tpl.id)) return false;
      if (tab === 'mine' && !tpl.isCustom) return false;
      if (selectedCategory !== '전체' && tpl.category !== selectedCategory) return false;
      if (ratioFilter !== '전체' && !tpl.supportedRatios.includes(ratioFilter)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !tpl.name.toLowerCase().includes(q) &&
          !tpl.description.toLowerCase().includes(q) &&
          !tpl.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [favoriteIds, ratioFilter, search, selectedCategory, tab, templates]);

  const handleApplyTemplate = (tpl: CardTemplate, ratio: AspectRatio) => {
    const pages = createSamplePagesForTemplate(tpl, ratio, customTopic.trim() || undefined);
    const project: CardProject = {
      id: `proj-${Date.now()}`,
      title: customTopic.trim() || `${tpl.name} 프로젝트`,
      workspaceId,
      folderId,
      aspectRatio: ratio,
      templateId: tpl.id,
      pages,
      caption: {
        headline: customTopic.trim() || tpl.name,
        description: `${tpl.category} 카테고리의 ${tpl.name} 템플릿으로 제작한 6장 카드뉴스입니다.`,
        hashtags: ['#카드뉴스', `#${tpl.category}`, '#인스타그램마케팅', '#콘텐츠제작'],
        cta: '저장해 두고 필요할 때 참고해 보세요.',
        tone: '전문적인',
      },
      sources: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'draft',
    };
    onUseTemplate(project);
  };

  const handleGenerateAiTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTplPrompt.trim()) return;
    setAiTplLoading(true);
    setAiTplError(null);
    try {
      const data = await safeFetchJson<CardTemplate>('/api/ai/generate-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiTplPrompt.trim(),
          category: aiTplCategory,
          defaultRatio: '4:5',
        }),
      });
      onCreateCustomTemplate(data);
      setShowAiTplModal(false);
      setAiTplPrompt('');
      setTab('mine');
    } catch (err) {
      setAiTplError(err instanceof Error ? err.message : '템플릿 생성에 실패했습니다.');
    } finally {
      setAiTplLoading(false);
    }
  };

  return (
    <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB]">
      <div className="max-w-6xl mx-auto px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              템플릿 갤러리 ({templates.length}종)
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              12개 카테고리별 고유 레이아웃 템플릿을 미리보고 즉시 편집기로 불러올 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAiTplModal(true)}
            className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI로 템플릿 만들기
          </button>
        </div>

        {/* Filter Bar */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Tabs: All / Favorites / Mine */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: `전체 (${templates.length})` },
                  { id: 'favorites', label: `즐겨찾기 (${favoriteIds.length})` },
                  { id: 'mine', label: `내 템플릿 (${templates.filter((t) => t.isCustom).length})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-white text-violet-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="템플릿 이름, 스타일 검색..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
                />
              </div>
              {/* Ratio Filter */}
              <select
                value={ratioFilter}
                onChange={(e) => setRatioFilter(e.target.value as '전체' | AspectRatio)}
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-violet-500"
              >
                <option value="전체">모든 비율</option>
                <option value="4:5">4:5</option>
                <option value="1:1">1:1</option>
                <option value="3:4">3:4</option>
                <option value="9:16">9:16</option>
                <option value="16:9">16:9</option>
              </select>
            </div>
          </div>

          {/* Category Filter Strip */}
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSelectedCategory('전체')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                selectedCategory === '전체'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              전체
            </button>
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  selectedCategory === cat
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Templates Grid */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-xl p-12 text-center">
            <p className="text-sm font-medium text-slate-600">조건에 맞는 템플릿이 없습니다.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('전체');
                setRatioFilter('전체');
                setTab('all');
              }}
              className="mt-3 px-4 py-1.5 text-xs font-semibold text-violet-700 bg-violet-50 rounded-lg hover:bg-violet-100"
            >
              필터 초기화
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filtered.map((tpl) => {
              const isFav = favoriteIds.includes(tpl.id);
              const samplePage = createSamplePagesForTemplate(tpl, '4:5')[0];

              return (
                <div
                  key={tpl.id}
                  className="bg-white border border-slate-200/80 rounded-xl overflow-hidden hover:border-violet-300 transition-colors flex flex-col"
                >
                  {/* Live Miniature Card Cover Preview */}
                  <div className="relative bg-slate-100 flex items-center justify-center p-4 group">
                    <div className="rounded-lg overflow-hidden shadow-sm border border-slate-200/60">
                      <CardRenderer page={samplePage} aspectRatio="4:5" scale={0.21} />
                    </div>

                    <div className="absolute inset-0 bg-slate-900/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 p-4">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewTemplate(tpl);
                          setPreviewRatio(tpl.defaultRatio);
                        }}
                        className="w-36 py-2 bg-white text-slate-900 text-xs font-semibold rounded-lg hover:bg-slate-100 flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        미리보기
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyTemplate(tpl, tpl.defaultRatio)}
                        className="w-36 py-2 bg-violet-600 text-white text-xs font-semibold rounded-lg hover:bg-violet-700"
                      >
                        이 템플릿 사용
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(tpl.id)}
                      aria-label="즐겨찾기 토글"
                      className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-white/90 border border-slate-200 text-slate-500 hover:text-rose-500 transition-colors"
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`}
                      />
                    </button>
                  </div>

                  {/* Metadata */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-medium text-slate-400">
                        {tpl.category} · {tpl.defaultRatio}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{tpl.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Template Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400 font-medium">
                  {previewTemplate.category} · 6페이지 구성 미리보기
                </div>
                <h2 className="text-base font-bold text-slate-900">{previewTemplate.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-slate-50 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="적용할 주제 제목 입력 (선택)"
                  className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
                />
                <div className="flex items-center gap-1.5">
                  {previewTemplate.supportedRatios.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setPreviewRatio(r)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md border tabular-nums ${
                        previewRatio === r
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 justify-items-center">
                {createSamplePagesForTemplate(
                  previewTemplate,
                  previewRatio,
                  customTopic.trim() || undefined,
                ).map((page, i) => (
                  <div key={page.id} className="space-y-1.5">
                    <div className="rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                      <CardRenderer page={page} aspectRatio={previewRatio} scale={0.21} />
                    </div>
                    <div className="text-[11px] text-center text-slate-500 font-medium tabular-nums">
                      {i + 1}페이지 · {page.role.toUpperCase()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-white">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  const tpl = previewTemplate;
                  setPreviewTemplate(null);
                  handleApplyTemplate(tpl, previewRatio);
                }}
                className="px-5 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg"
              >
                편집기에서 이 템플릿 시작하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Create Custom Template Modal */}
      {showAiTplModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-6">
          <form
            onSubmit={handleGenerateAiTemplate}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">AI로 나만의 템플릿 만들기</h2>
              <button
                type="button"
                onClick={() => setShowAiTplModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">카테고리</label>
              <select
                value={aiTplCategory}
                onChange={(e) => setAiTplCategory(e.target.value as TemplateCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                {TEMPLATE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                원하는 디자인 스타일 설명
              </label>
              <textarea
                rows={3}
                required
                value={aiTplPrompt}
                onChange={(e) => setAiTplPrompt(e.target.value)}
                placeholder="예: 따뜻한 아이보리 배경에 딥 버건디 포인트, 명조체 제목을 쓰는 북리뷰 매거진 스타일"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
              />
            </div>
            {aiTplError && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg">{aiTplError}</p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAiTplModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={aiTplLoading}
                className="px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-lg inline-flex items-center gap-1.5"
              >
                {aiTplLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                템플릿 생성
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
