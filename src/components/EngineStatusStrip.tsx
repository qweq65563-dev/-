import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { EngineId, EngineStatusInfo } from '../types/cardnews';

interface EngineStatusStripProps {
  engines: Record<EngineId, EngineStatusInfo> | null;
  testing: boolean;
  onTestEngines: () => void;
  compact?: boolean;
}

const STATUS_BADGE: Record<
  EngineStatusInfo['status'],
  { label: string; dot: string; pill: string }
> = {
  connected: {
    label: '연결됨',
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  ready: {
    label: '키 감지됨',
    dot: 'bg-violet-500',
    pill: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  missing_key: {
    label: '키 미설정',
    dot: 'bg-slate-400',
    pill: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  quota_exceeded: {
    label: '한도 초과',
    dot: 'bg-amber-500',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  billing_required: {
    label: '무료 티어 제한',
    dot: 'bg-amber-500',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  error: {
    label: '오류',
    dot: 'bg-red-500',
    pill: 'bg-red-50 text-red-700 border-red-200',
  },
};

export const EngineStatusStrip: React.FC<EngineStatusStripProps> = ({
  engines,
  testing,
  onTestEngines,
  compact = false,
}) => {
  if (!engines) return null;
  const list = [
    engines.gemini,
    engines.groq,
    engines.cloudflare,
    ...(engines.cloudflareLlama ? [engines.cloudflareLlama] : []),
  ];

  const shortLabel = (id: EngineId) => {
    if (id === 'gemini') return 'Gemini';
    if (id === 'groq') return 'Groq';
    if (id === 'cloudflareLlama') return 'Llama 3.3';
    return 'FLUX.1';
  };

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {list.map((eng) => {
          const st = STATUS_BADGE[eng.status] ?? STATUS_BADGE.error;
          return (
            <div
              key={eng.id}
              title={`${eng.name} (${eng.model}) — ${eng.message}`}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-medium inline-flex items-center gap-1.5 ${st.pill}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
              <span className="font-semibold">{shortLabel(eng.id)}</span>
              <span className="opacity-80">{st.label}</span>
            </div>
          );
        })}
        <button
          type="button"
          onClick={onTestEngines}
          disabled={testing}
          className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1"
        >
          <RefreshCw className={`w-3 h-3 ${testing ? 'animate-spin' : ''}`} />
          <span>연결 확인</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xs font-bold text-slate-900">멀티모델 AI 엔진 연결 상태</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Gemini(기획·디자인 JSON) · Groq(제목개선·캡션·요약) · Cloudflare Llama 3.3(텍스트/대체) · FLUX.1(이미지)
          </p>
        </div>
        <button
          type="button"
          onClick={onTestEngines}
          disabled={testing}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50/40 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
          <span>{testing ? '점검 중...' : '연결 테스트'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {list.map((eng) => {
          const st = STATUS_BADGE[eng.status] ?? STATUS_BADGE.error;
          return (
            <div
              key={eng.id}
              className="p-3 rounded-lg border border-slate-200/80 bg-slate-50/60 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 truncate">{eng.name}</span>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 ${st.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                  {st.label}
                </span>
              </div>
              <div className="text-[11px] font-mono text-violet-700 truncate">{eng.model}</div>
              <div className="text-[11px] text-slate-600 leading-snug">{eng.role}</div>
              <div className="text-[10px] text-slate-400 truncate" title={eng.message}>
                {eng.message}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
