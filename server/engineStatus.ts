export type EngineId = 'gemini' | 'groq' | 'cloudflare' | 'cloudflareLlama';

export type EngineHealthState =
  | 'connected'
  | 'ready'
  | 'missing_key'
  | 'quota_exceeded'
  | 'billing_required'
  | 'error';

export interface EngineStatusInfo {
  id: EngineId;
  name: string;
  model: string;
  role: string;
  configured: boolean;
  status: EngineHealthState;
  message: string;
  lastCheckedAt: string | null;
}

const runtimeState: Record<
  EngineId,
  { status?: EngineHealthState; message?: string; lastCheckedAt?: string }
> = {
  gemini: {},
  groq: {},
  cloudflare: {},
  cloudflareLlama: {},
};

export function updateEngineRuntimeStatus(
  id: EngineId,
  status: EngineHealthState,
  message: string,
): void {
  runtimeState[id] = {
    status,
    message,
    lastCheckedAt: new Date().toISOString(),
  };
}

export function getEnginesSnapshot(): Record<EngineId, EngineStatusInfo> {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());
  const hasCloudflare = Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim(),
  );

  const buildEntry = (
    id: EngineId,
    name: string,
    model: string,
    role: string,
    configured: boolean,
  ): EngineStatusInfo => {
    const rt = runtimeState[id];
    const status: EngineHealthState = !configured
      ? 'missing_key'
      : rt.status || 'ready';
    const message = !configured
      ? '환경변수 미설정 (Settings > Secrets에서 키를 추가해 주세요)'
      : rt.message || 'API 키가 감지되었습니다. 연결 테스트 또는 생성 시 상태를 확인합니다.';

    return {
      id,
      name,
      model,
      role,
      configured,
      status,
      message,
      lastCheckedAt: rt.lastCheckedAt || null,
    };
  };

  return {
    gemini: buildEntry(
      'gemini',
      'Google Gemini API',
      'gemini-4-hydrogen',
      '콘텐츠 기획 · 제목/본문 · 페이지 구성 · 디자인 JSON',
      hasGemini,
    ),
    groq: buildEntry(
      'groq',
      'Groq API',
      'llama-3.3-70b-versatile',
      '제목 개선 · SNS 캡션 · 원고 요약 · 대체 모델 처리',
      hasGroq,
    ),
    cloudflare: buildEntry(
      'cloudflare',
      'Cloudflare FLUX.1',
      '@cf/black-forest-labs/flux-1-schnell',
      '고품질 카드 사진 · 그래픽 배경 이미지 생성',
      hasCloudflare,
    ),
    cloudflareLlama: buildEntry(
      'cloudflareLlama',
      'Cloudflare Llama 3.3',
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      '콘텐츠 기획 · 제목/본문 · 디자인 JSON · 캡션 · 요약',
      hasCloudflare,
    ),
  };
}
