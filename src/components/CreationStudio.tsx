import React, { useState } from 'react';
import {
  ArrowRight,
  Brain,
  Check,
  FileText,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ASPECT_RATIO_SIZES,
  AiPlanOutline,
  AiSlideDesignSpec,
  AspectRatio,
  CardProject,
  CardTemplate,
  ContentProfile,
  EngineId,
  EngineStatusInfo,
} from '../types/cardnews';
import { buildPageFromTemplate } from '../data/templates';
import { safeFetchJson } from '../utils/api';
import { EngineStatusStrip } from './EngineStatusStrip';

interface CreationStudioProps {
  mode: 'link-to-card' | 'ai-create';
  templates: CardTemplate[];
  profiles: ContentProfile[];
  workspaceId: string;
  folderId: string;
  engines: Record<EngineId, EngineStatusInfo> | null;
  testingEngines: boolean;
  onTestEngines: () => void;
  onRefreshEngineStatus: () => void;
  onProjectCreated: (project: CardProject) => void;
  onOpenTemplates: () => void;
}

const LANGUAGES = ['한국어', 'English', '日本語', '中文'];
const RATIOS: AspectRatio[] = ['4:5', '1:1', '3:4', '9:16', '16:9'];

export const CreationStudio: React.FC<CreationStudioProps> = ({
  mode,
  templates,
  profiles,
  workspaceId,
  folderId,
  engines,
  testingEngines,
  onTestEngines,
  onRefreshEngineStatus,
  onProjectCreated,
  onOpenTemplates,
}) => {
  const [sourceTab, setSourceTab] = useState<'topic' | 'blog' | 'news' | 'script'>(
    mode === 'link-to-card' ? 'blog' : 'topic',
  );
  const [topic, setTopic] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [fetchedTitle, setFetchedTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryBadge, setSummaryBadge] = useState<string | null>(null);

  const [language, setLanguage] = useState('한국어');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('4:5');
  const [cardCount, setCardCount] = useState(6);
  const [useWebSearch, setUseWebSearch] = useState(true);
  const [reviewPlanBeforeGen, setReviewPlanBeforeGen] = useState(true);
  const [useHighThinking, setUseHighThinking] = useState(false);
  const [useAiDesign, setUseAiDesign] = useState(true);
  const [useFluxImages, setUseFluxImages] = useState(true);

  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id ?? '');
  const [selectedProfileId, setSelectedProfileId] = useState(profiles[0]?.id ?? '');
  const [uploadedAssets, setUploadedAssets] = useState<{ name: string; dataUrl: string }[]>([]);

  const [loadingStep, setLoadingStep] = useState<'idle' | 'planning' | 'generating'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [planOutline, setPlanOutline] = useState<(AiPlanOutline & { engineUsed?: string; fallbackReason?: string }) | null>(null);

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) || templates[0];
  const activeProfile = profiles.find((p) => p.id === selectedProfileId);

  const handleFetchUrl = async () => {
    if (!sourceUrl.trim()) {
      setErrorMsg('분석할 블로그 또는 뉴스 URL을 입력해 주세요.');
      return;
    }
    setErrorMsg(null);
    setFetchingUrl(true);
    try {
      const data = await safeFetchJson<{ title?: string; content?: string; description?: string }>(
        '/api/fetch-url',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: sourceUrl.trim() }),
        },
      );
      setFetchedTitle(data.title || '');
      if (!topic.trim() && data.title) {
        setTopic(data.title);
      }
      setSourceText(data.content || data.description || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'URL 추출 중 오류가 발생했습니다.');
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleAssetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadedAssets((prev) => [...prev, { name: file.name, dataUrl: reader.result as string }]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSummarizeSource = async () => {
    const targetText = sourceText.trim() || topic.trim();
    if (!targetText) {
      setErrorMsg('요약할 원고나 본문을 먼저 입력해 주세요.');
      return;
    }
    setErrorMsg(null);
    setSummarizing(true);
    try {
      const data = await safeFetchJson<{
        suggestedTitle: string;
        summary: string;
        keyPoints: string[];
        engineUsed: string;
      }>('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: targetText,
          language,
          maxPoints: Math.min(Math.max(cardCount - 1, 4), 8),
        }),
      });
      if (!topic.trim() && data.suggestedTitle) {
        setTopic(data.suggestedTitle);
      }
      const formatted = [
        `[핵심 요약] ${data.summary}`,
        '',
        ...data.keyPoints.map((kp, i) => `${i + 1}. ${kp}`),
      ].join('\n');
      setSourceText(formatted);
      setPlanOutline(null);
      setSummaryBadge(`요약 완료 (${data.engineUsed})`);
      onRefreshEngineStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '원고 요약 중 오류가 발생했습니다.');
      onRefreshEngineStatus();
    } finally {
      setSummarizing(false);
    }
  };

  const finalizeProjectFromResult = (data: {
    projectTitle: string;
    engineUsed?: string;
    slides: Array<{
      role: 'hook' | 'body' | 'data' | 'quote' | 'summary' | 'cta';
      title: string;
      keyPoint: string;
      description: string;
      designDirection: string;
      imagePrompt: string;
      design?: AiSlideDesignSpec;
    }>;
    caption: CardProject['caption'];
    sources: CardProject['sources'];
  }) => {
    const template = activeTemplate;
    const brandName = activeProfile?.brandHandle || 'CARDNEWS AI';
    const cloudflareReady = Boolean(engines?.cloudflare?.configured);

    const pages = data.slides.map((slide, idx) => {
      const uploadedImg = uploadedAssets[idx]?.dataUrl || (idx === 0 ? uploadedAssets[0]?.dataUrl : undefined);
      const wantsFlux =
        useFluxImages &&
        cloudflareReady &&
        !uploadedAssets[idx]?.dataUrl &&
        Boolean(slide.imagePrompt) &&
        (slide.design?.hasPhotoVisual ?? (idx === 0 || idx % 2 === 1));

      return buildPageFromTemplate(
        template,
        {
          role: slide.role || (idx === 0 ? 'hook' : idx === data.slides.length - 1 ? 'cta' : 'body'),
          title: slide.title,
          keyPoint: slide.keyPoint,
          description: slide.description,
          designDirection: slide.designDirection,
          imagePrompt: slide.imagePrompt,
          imageSrc: uploadedImg || template.previewImage,
          design: slide.design,
          fluxImageStatus: wantsFlux ? 'generating' : 'idle',
        },
        idx,
        data.slides.length,
        aspectRatio,
        brandName,
        useAiDesign,
      );
    });

    const project: CardProject = {
      id: `proj-${Date.now()}`,
      title: data.projectTitle || topic || '새 카드뉴스',
      workspaceId,
      folderId,
      aspectRatio,
      templateId: template.id,
      pages,
      caption: data.caption,
      sources: data.sources || [],
      engineUsed: data.engineUsed,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'draft',
    };

    onProjectCreated(project);
  };

  const handleStartCreation = async () => {
    const effectiveTopic = topic.trim() || fetchedTitle.trim() || sourceText.slice(0, 80).trim();
    if (!effectiveTopic) {
      setErrorMsg('주제, URL 또는 원고 내용을 먼저 입력해 주세요.');
      return;
    }

    setErrorMsg(null);

    if (reviewPlanBeforeGen && !planOutline) {
      setLoadingStep('planning');
      try {
        const data = await safeFetchJson<AiPlanOutline & { engineUsed?: string; fallbackReason?: string }>(
          '/api/ai/plan',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              topic: effectiveTopic,
              sourceText,
              sourceUrl: sourceUrl.trim() || undefined,
              cardCount,
              language,
              useWebSearch,
              useHighThinking,
              profileTone: activeProfile?.tone,
            }),
          },
        );
        setPlanOutline(data);
        onRefreshEngineStatus();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '기획 생성 중 오류가 발생했습니다.');
        onRefreshEngineStatus();
      } finally {
        setLoadingStep('idle');
      }
      return;
    }

    setLoadingStep('generating');
    try {
      const data = await safeFetchJson<Parameters<typeof finalizeProjectFromResult>[0]>(
        '/api/ai/generate-cardnews',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: effectiveTopic,
            sourceText,
            sourceUrl: sourceUrl.trim() || undefined,
            cardCount: planOutline ? planOutline.slides.length : cardCount,
            language,
            aspectRatio,
            useWebSearch,
            useHighThinking,
            approvedPlan: planOutline || undefined,
            profileTone: activeProfile?.tone,
          }),
        },
      );
      finalizeProjectFromResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '카드뉴스 생성 중 오류가 발생했습니다.');
      onRefreshEngineStatus();
    } finally {
      setLoadingStep('idle');
    }
  };

  const updatePlanSlide = (idx: number, field: 'title' | 'keyPoint' | 'description', value: string) => {
    if (!planOutline) return;
    const nextSlides = planOutline.slides.map((s, i) => (i === idx ? { ...s, [field]: value } : s));
    setPlanOutline({ ...planOutline, slides: nextSlides });
  };

  return (
    <div className="flex-1 h-screen overflow-y-auto bg-[#F8F8FB]">
      <div className="max-w-5xl mx-auto px-8 py-8">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-6 mb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'link-to-card' ? '링크로 카드뉴스 만들기' : 'AI로 콘텐츠 제작'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Gemini · Groq · Cloudflare Llama 3.3 기획·디자인 JSON과 FLUX.1 Schnell 배경 이미지를 결합해 제작합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="px-4 py-2 text-xs font-semibold text-violet-700 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100 transition-colors whitespace-nowrap shrink-0"
          >
            템플릿으로 시작하기
          </button>
        </div>

        {/* Multi-Model Engine Status Strip */}
        <div className="mb-6">
          <EngineStatusStrip
            engines={engines}
            testing={testingEngines}
            onTestEngines={onTestEngines}
          />
        </div>

        {/* Main 2-column Creation Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Source & Planning Column */}
          <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-6 space-y-5">
            {/* Source Type Segmented Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'topic', label: '주제 입력' },
                  { id: 'blog', label: '블로그 URL' },
                  { id: 'news', label: '뉴스 URL' },
                  { id: 'script', label: '원고 직접 입력' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceTab(tab.id)}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    sourceTab === tab.id
                      ? 'bg-white text-violet-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* URL Extractor */}
            {(sourceTab === 'blog' || sourceTab === 'news') && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  {sourceTab === 'blog' ? '블로그 / 아티클 URL' : '뉴스 기사 URL'}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={sourceUrl}
                      onChange={(e) => setSourceUrl(e.target.value)}
                      placeholder="https://example.com/article..."
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleFetchUrl}
                    disabled={fetchingUrl}
                    className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap flex items-center gap-1.5"
                  >
                    {fetchingUrl && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    본문 불러오기
                  </button>
                </div>
                {fetchedTitle && (
                  <p className="text-xs text-violet-700 bg-violet-50 px-3 py-1.5 rounded-md">
                    불러온 제목: {fetchedTitle}
                  </p>
                )}
              </div>
            )}

            {/* Topic Input */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                카드뉴스 핵심 주제
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  setPlanOutline(null);
                }}
                placeholder="예: 2026년 1인 크리에이터를 위한 AI 업무 자동화 핵심 전략 5가지"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500"
              />
            </div>

            {/* Direct Script / Extracted Content */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  참고 원고 및 자료 내용 (선택)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSummarizeSource}
                    disabled={summarizing || !sourceText.trim()}
                    className="px-2.5 py-1 text-[11px] font-semibold text-violet-700 bg-violet-50 border border-violet-200 rounded-md hover:bg-violet-100 disabled:opacity-45 inline-flex items-center gap-1"
                  >
                    {summarizing && <Loader2 className="w-3 h-3 animate-spin" />}
                    AI 원고 요약
                  </button>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {sourceText.length.toLocaleString()}자
                  </span>
                </div>
              </div>
              {summaryBadge && (
                <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                  {summaryBadge}
                </p>
              )}
              <textarea
                rows={5}
                value={sourceText}
                onChange={(e) => {
                  setSourceText(e.target.value);
                  setPlanOutline(null);
                  setSummaryBadge(null);
                }}
                placeholder="원고, 보도자료, 회의록, 블로그 글 본문을 붙여넣으면 핵심만 구조화하여 카드로 제작합니다."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500 resize-y"
              />
            </div>

            {/* Image & Asset Upload */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  이미지 및 자료 업로드 (카드 자동 배치)
                </label>
                <label className="cursor-pointer px-3 py-1.5 text-xs font-medium text-violet-700 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100 inline-flex items-center gap-1.5">
                  <ImagePlus className="w-3.5 h-3.5" />
                  이미지 첨부
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleAssetUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {uploadedAssets.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {uploadedAssets.map((asset, idx) => (
                    <div
                      key={`${asset.name}-${idx}`}
                      className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-200 group"
                    >
                      <img src={asset.dataUrl} alt={asset.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedAssets((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pre-Generation Planning Review Panel */}
            {planOutline && (
              <div className="border border-violet-200 bg-violet-50/40 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">생성 전 기획 검토</h3>
                      {planOutline.engineUsed && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-violet-200 text-violet-700">
                          {planOutline.engineUsed}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      후킹 전략: {planOutline.hookStrategy}
                    </p>
                    {planOutline.fallbackReason && (
                      <p className="text-[11px] text-amber-700 mt-1">
                        대체 모델 자동 전환됨: {planOutline.fallbackReason}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlanOutline(null)}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    기획 초기화
                  </button>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {planOutline.slides.map((s, i) => (
                    <div
                      key={s.index}
                      className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 font-medium">
                        <span className="tabular-nums font-semibold text-violet-700">
                          {String(i + 1).padStart(2, '0')}장
                        </span>
                        <span>·</span>
                        <span>{s.role.toUpperCase()}</span>
                      </div>
                      <input
                        type="text"
                        value={s.keyPoint}
                        onChange={(e) => updatePlanSlide(i, 'keyPoint', e.target.value)}
                        className="w-full text-xs font-semibold text-violet-700 bg-transparent border-b border-transparent focus:border-violet-300 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={s.title}
                        onChange={(e) => updatePlanSlide(i, 'title', e.target.value)}
                        className="w-full text-sm font-bold text-slate-900 bg-transparent border-b border-transparent focus:border-violet-300 focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        value={s.description}
                        onChange={(e) => updatePlanSlide(i, 'description', e.target.value)}
                        className="w-full text-xs text-slate-600 bg-transparent border-b border-transparent focus:border-violet-300 focus:outline-none resize-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Configuration Column */}
          <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-6 space-y-5">
            <h2 className="text-sm font-bold text-slate-900">생성 옵션 및 디자인 설정</h2>

            {/* Language & Card Count */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  출력 언어
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-violet-500"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  카드 수 ({cardCount}장)
                </label>
                <select
                  value={cardCount}
                  onChange={(e) => {
                    setCardCount(Number(e.target.value));
                    setPlanOutline(null);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-violet-500 tabular-nums"
                >
                  {[5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}장 (기본 권장 5~10장)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                이미지 비율 ({ASPECT_RATIO_SIZES[aspectRatio].width}x
                {ASPECT_RATIO_SIZES[aspectRatio].height}px)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {RATIOS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspectRatio(r)}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-colors tabular-nums ${
                      aspectRatio === r
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Template & Content Profile */}
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  디자인 템플릿
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-violet-500"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      [{tpl.category}] {tpl.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  콘텐츠 프로필 (브랜드 톤 & 핸들)
                </label>
                <select
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-violet-500"
                >
                  {profiles.map((prof) => (
                    <option key={prof.id} value={prof.id}>
                      {prof.name} ({prof.brandHandle})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* AI Options Toggles */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <Globe className="w-4 h-4 text-violet-600" />
                  <span>Google 실시간 웹 검색 반영</span>
                </div>
                <input
                  type="checkbox"
                  checked={useWebSearch}
                  onChange={(e) => setUseWebSearch(e.target.checked)}
                  className="w-4 h-4 accent-violet-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <Check className="w-4 h-4 text-violet-600" />
                  <span>생성 전 기획 검토 단계 거치기</span>
                </div>
                <input
                  type="checkbox"
                  checked={reviewPlanBeforeGen}
                  onChange={(e) => {
                    setReviewPlanBeforeGen(e.target.checked);
                    if (!e.target.checked) setPlanOutline(null);
                  }}
                  className="w-4 h-4 accent-violet-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <Sparkles className="w-4 h-4 text-violet-600" />
                  <span>AI 디자인 JSON 자동 구성 (레이어 분리)</span>
                </div>
                <input
                  type="checkbox"
                  checked={useAiDesign}
                  onChange={(e) => setUseAiDesign(e.target.checked)}
                  className="w-4 h-4 accent-violet-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ImagePlus className="w-4 h-4 text-violet-600" />
                  <span>FLUX.1 Schnell 배경·사진 자동 생성</span>
                </div>
                <input
                  type="checkbox"
                  checked={useFluxImages}
                  onChange={(e) => setUseFluxImages(e.target.checked)}
                  className="w-4 h-4 accent-violet-600 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <Brain className="w-4 h-4 text-violet-600" />
                  <span>심층 추론 모드 (ThinkingLevel.HIGH · 무료 안전)</span>
                </div>
                <input
                  type="checkbox"
                  checked={useHighThinking}
                  onChange={(e) => setUseHighThinking(e.target.checked)}
                  className="w-4 h-4 accent-violet-600 rounded"
                />
              </label>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleStartCreation}
              disabled={loadingStep !== 'idle'}
              className="w-full py-3 px-4 bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              {loadingStep !== 'idle' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {loadingStep === 'planning'
                      ? 'AI 기획안을 구성하고 있습니다...'
                      : `${cardCount}장 카드뉴스를 생성하고 있습니다...`}
                  </span>
                </>
              ) : planOutline ? (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>승인된 기획으로 카드뉴스 생성하기</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {reviewPlanBeforeGen ? 'AI 기획안 먼저 만들기' : `${cardCount}장 카드뉴스 바로 생성`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
