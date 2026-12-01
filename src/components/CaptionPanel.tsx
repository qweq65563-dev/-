import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Loader2, Sparkles } from 'lucide-react';
import { CardCaption, CardPage } from '../types/cardnews';
import { safeFetchJson } from '../utils/api';

interface CaptionPanelProps {
  projectTitle: string;
  pages: CardPage[];
  caption: CardCaption;
  onUpdateCaption: (next: CardCaption) => void;
}

const TONES = ['전문적인', '트렌디한', '친근한', '미니멀 감성', '뉴스 브리핑'];

export const CaptionPanel: React.FC<CaptionPanelProps> = ({
  projectTitle,
  pages,
  caption,
  onUpdateCaption,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [tone, setTone] = useState(caption.tone || '전문적인');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [engineBadge, setEngineBadge] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (
    focus: 'all' | 'description' | 'hashtags' | 'headline' | 'cta' | 'rewrite',
    overrideTone?: string,
  ) => {
    setLoading(true);
    setError(null);
    try {
      const data = await safeFetchJson<CardCaption & { engineUsed?: string }>('/api/ai/caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle,
          pages,
          tone: overrideTone || tone,
          focus,
        }),
      });
      onUpdateCaption({
        headline: focus === 'all' || focus === 'headline' || focus === 'rewrite' ? data.headline : caption.headline,
        description:
          focus === 'all' || focus === 'description' || focus === 'rewrite'
            ? data.description
            : caption.description,
        cta: focus === 'all' || focus === 'cta' || focus === 'rewrite' ? data.cta : caption.cta,
        hashtags: focus === 'all' || focus === 'hashtags' || focus === 'rewrite' ? data.hashtags : caption.hashtags,
        tone: data.tone || overrideTone || tone,
      });
      if (data.engineUsed) setEngineBadge(data.engineUsed);
      setExpanded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '캡션 생성 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAll = async () => {
    const fullText = [
      caption.headline,
      '',
      caption.description,
      '',
      caption.cta,
      '',
      caption.hashtags.join(' '),
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white border-t border-slate-200/80 shrink-0">
      {/* Compact Header Bar */}
      <div className="px-4 py-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-2 text-xs font-bold text-slate-800 hover:text-violet-700"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-600" />
            <span>AI 캡션 생성</span>
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>
          {engineBadge && (
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
              {engineBadge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            aria-label="캡션 문체 선택"
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="px-2 py-1 text-[11px] border border-slate-200 rounded-md bg-white text-slate-700"
          >
            {TONES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate('all')}
            className="px-2.5 py-1 text-[11px] font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-md inline-flex items-center gap-1 whitespace-nowrap"
          >
            {loading && <Loader2 className="w-3 h-3 animate-spin" />}
            전체 캡션 생성
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate('description')}
            className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md whitespace-nowrap"
          >
            설명 생성
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate('hashtags')}
            className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md whitespace-nowrap"
          >
            해시태그
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate('headline')}
            className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md whitespace-nowrap"
          >
            제목
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate('cta')}
            className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md whitespace-nowrap"
          >
            CTA
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleGenerate('rewrite', tone)}
            className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md whitespace-nowrap"
          >
            문체 변경
          </button>
          <button
            type="button"
            onClick={handleCopyAll}
            className="px-2.5 py-1 text-[11px] font-semibold border border-slate-200 hover:border-violet-400 text-slate-700 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-600" />
                <span className="text-emerald-700">복사됨</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>결과 복사</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expanded Editable Caption Fields */}
      {expanded && (
        <div className="px-4 pb-3 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50/50">
          {error && (
            <div className="md:col-span-3 text-xs text-red-600 bg-red-50 p-2 rounded-lg">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold text-slate-600">
              대표 제목
              <input
                type="text"
                value={caption.headline}
                onChange={(e) => onUpdateCaption({ ...caption, headline: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-400"
              />
            </label>
            <label className="block text-[11px] font-semibold text-slate-600">
              CTA 문구
              <input
                type="text"
                value={caption.cta}
                onChange={(e) => onUpdateCaption({ ...caption, cta: e.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-400"
              />
            </label>
          </div>
          <label className="block text-[11px] font-semibold text-slate-600">
            인스타그램 게시글 설명
            <textarea
              rows={4}
              value={caption.description}
              onChange={(e) => onUpdateCaption({ ...caption, description: e.target.value })}
              className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-400 resize-none"
            />
          </label>
          <label className="block text-[11px] font-semibold text-slate-600">
            해시태그 (공백 구분)
            <textarea
              rows={4}
              value={caption.hashtags.join(' ')}
              onChange={(e) =>
                onUpdateCaption({
                  ...caption,
                  hashtags: e.target.value.split(/\s+/).filter(Boolean),
                })
              }
              className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-violet-400 resize-none"
            />
          </label>
        </div>
      )}
    </div>
  );
};
