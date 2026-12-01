import React, { useState } from 'react';
import { Brain, Loader2, Sparkles, X } from 'lucide-react';
import { CardPage } from '../types/cardnews';
import { safeFetchJson } from '../utils/api';

interface AiBulkEditModalProps {
  pages: CardPage[];
  onClose: () => void;
  onApplyPages: (pages: CardPage[], summary: string) => void;
}

const PRESET_PROMPTS = [
  '전체 디자인을 미니멀하게 변경해줘.',
  '모든 제목을 더 크게 해줘.',
  '배경을 베이지색으로 변경해줘.',
  '2~4번 카드의 내용을 짧게 만들어줘.',
  '전체 카드뉴스를 고급 잡지 스타일로 변경해줘.',
];

export const AiBulkEditModal: React.FC<AiBulkEditModalProps> = ({
  pages,
  onClose,
  onApplyPages,
}) => {
  const [instruction, setInstruction] = useState('');
  const [preserveLayout, setPreserveLayout] = useState(true);
  const [useHighThinking, setUseHighThinking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instruction.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await safeFetchJson<{
        pages: CardPage[];
        summary: string;
        engineUsed?: string;
      }>('/api/ai/bulk-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pages,
          instruction: instruction.trim(),
          preserveLayout,
          useHighThinking,
        }),
      });
      onApplyPages(
        data.pages,
        data.engineUsed ? `${data.summary} (${data.engineUsed})` : data.summary,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI 수정 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-600" />
            <h2 className="text-base font-bold text-slate-900">AI 전체 수정</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            현재 {pages.length}장의 카드뉴스 전체 또는 특정 페이지를 자연어로 한 번에 수정합니다.
            수정 후 상단 실행 취소(Ctrl+Z)로 언제든 되돌릴 수 있습니다.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              수정 요청 내용
            </label>
            <textarea
              rows={3}
              required
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="예: 전체 배경을 따뜻한 베이지색으로 바꾸고 모든 제목 크기를 15% 키워줘."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-violet-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400">자주 쓰는 수정 명령</div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_PROMPTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setInstruction(preset)}
                  className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-violet-50 hover:text-violet-700 rounded-md transition-colors text-left"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-xs font-medium text-slate-700">
                기존 페이지 수 및 레이아웃 좌표 유지
              </span>
              <input
                type="checkbox"
                checked={preserveLayout}
                onChange={(e) => setPreserveLayout(e.target.checked)}
                className="w-4 h-4 accent-violet-600"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                <Brain className="w-3.5 h-3.5 text-violet-600" />
                심층 추론 모드 (ThinkingLevel.HIGH · 무료 안전)
              </span>
              <input
                type="checkbox"
                checked={useHighThinking}
                onChange={(e) => setUseHighThinking(e.target.checked)}
                className="w-4 h-4 accent-violet-600"
              />
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-lg"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white rounded-lg inline-flex items-center gap-1.5"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>수정 반영 중...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>전체 수정 적용</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
