import type {
  AiPlanOutline,
  AiSlideDesignSpec,
  AspectRatio,
  CardCaption,
  CardPage,
} from '../src/types/cardnews';
import { CloudflareApiError } from './cloudflare';
import { updateEngineRuntimeStatus } from './engineStatus';

export const LLAMA_MODEL_ID = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

interface CfMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function sanitizeMsg(raw: string, accountId?: string, apiToken?: string): string {
  let clean = raw;
  if (accountId && accountId.length >= 6) {
    clean = clean.split(accountId).join('[REDACTED]');
  }
  if (apiToken && apiToken.length >= 6) {
    clean = clean.split(apiToken).join('[REDACTED]');
  }
  return clean.slice(0, 260);
}

function getCloudflareCredentials(): { accountId: string; apiToken: string } {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    updateEngineRuntimeStatus(
      'cloudflareLlama',
      'missing_key',
      'CLOUDFLARE_ACCOUNT_ID 또는 CLOUDFLARE_API_TOKEN이 설정되어 있지 않습니다.',
    );
    throw new CloudflareApiError(
      'Cloudflare Workers AI 환경변수(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN)가 설정되어 있지 않습니다. Settings > Secrets에서 확인해 주세요.',
      401,
      'missing_env',
    );
  }

  return { accountId, apiToken };
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

async function callCloudflareLlama(params: {
  messages: CfMessage[];
  maxTokens?: number;
  temperature?: number;
}): Promise<string> {
  const { accountId, apiToken } = getCloudflareCredentials();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55_000);

  try {
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${LLAMA_MODEL_ID}`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: params.messages,
        max_tokens: params.maxTokens ?? 3200,
        temperature: params.temperature ?? 0.55,
      }),
    });

    const rawText = await resp.text();
    let json: any = null;
    try {
      json = JSON.parse(rawText);
    } catch {
      json = null;
    }

    if (!resp.ok || json?.success === false) {
      const rawErr =
        json?.errors?.[0]?.message ||
        rawText ||
        `Cloudflare Llama API 오류 (HTTP ${resp.status})`;
      const safeErr = sanitizeMsg(rawErr, accountId, apiToken);
      const lower = safeErr.toLowerCase();
      const isQuota =
        resp.status === 429 ||
        lower.includes('limit') ||
        lower.includes('quota') ||
        lower.includes('neurons') ||
        lower.includes('rate');
      const isAuth =
        resp.status === 401 ||
        resp.status === 403 ||
        lower.includes('authentication') ||
        lower.includes('unauthorized');

      if (isQuota) {
        updateEngineRuntimeStatus('cloudflareLlama', 'quota_exceeded', safeErr);
        throw new CloudflareApiError(
          `Cloudflare Llama 사용량 제한 초과: ${safeErr}`,
          429,
          'quota_exceeded',
        );
      }
      if (isAuth) {
        const authMsg =
          'Cloudflare API Token 인증 또는 권한 오류입니다. Settings > Secrets를 확인해 주세요.';
        updateEngineRuntimeStatus('cloudflareLlama', 'error', authMsg);
        throw new CloudflareApiError(authMsg, resp.status || 401, 'auth_error');
      }

      updateEngineRuntimeStatus('cloudflareLlama', 'error', safeErr);
      throw new CloudflareApiError(
        `Cloudflare Llama API 오류 (HTTP ${resp.status}): ${safeErr}`,
        resp.status || 502,
        'api_error',
      );
    }

    const rawCandidate =
      json?.result?.response ??
      json?.result?.choices?.[0]?.message?.content ??
      json?.result;

    let textOut = '';
    if (typeof rawCandidate === 'string') {
      textOut = rawCandidate;
    } else if (rawCandidate && typeof rawCandidate === 'object') {
      textOut = JSON.stringify(rawCandidate);
    }

    if (!textOut.trim()) {
      const keys = json?.result && typeof json.result === 'object'
        ? Object.keys(json.result).join(',')
        : typeof json?.result;
      throw new CloudflareApiError(
        `Cloudflare Llama 3.3 모델이 유효한 텍스트를 반환하지 않았습니다 (${keys}).`,
        502,
        'api_error',
      );
    }

    updateEngineRuntimeStatus(
      'cloudflareLlama',
      'connected',
      `정상 연결됨 (${LLAMA_MODEL_ID})`,
    );
    return textOut;
  } catch (err) {
    if (err instanceof CloudflareApiError) throw err;
    const rawMsg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Cloudflare Llama 요청 시간이 초과되었습니다.'
        : err instanceof Error
          ? err.message
          : 'Cloudflare Llama 네트워크 오류';
    const safeMsg = sanitizeMsg(rawMsg, accountId, apiToken);
    updateEngineRuntimeStatus('cloudflareLlama', 'error', safeMsg);
    throw new CloudflareApiError(safeMsg, 502, 'api_error');
  } finally {
    clearTimeout(timer);
  }
}

export async function pingCloudflareLlama(): Promise<{
  ok: boolean;
  model: string;
  message: string;
}> {
  const { accountId, apiToken } = getCloudflareCredentials();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);

  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/models/search?search=llama-3.3-70b-instruct-fp8-fast`;
    const resp = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiToken}` },
    });
    const text = await resp.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    if (!resp.ok || json?.success === false) {
      const msg = sanitizeMsg(
        json?.errors?.[0]?.message || `Cloudflare Llama 확인 오류 (HTTP ${resp.status})`,
        accountId,
        apiToken,
      );
      updateEngineRuntimeStatus('cloudflareLlama', resp.status === 429 ? 'quota_exceeded' : 'error', msg);
      throw new CloudflareApiError(msg, resp.status || 502, resp.status === 429 ? 'quota_exceeded' : 'api_error');
    }

    updateEngineRuntimeStatus('cloudflareLlama', 'connected', `정상 연결됨 (${LLAMA_MODEL_ID})`);
    return {
      ok: true,
      model: LLAMA_MODEL_ID,
      message: `Cloudflare Llama 3.3 연결 정상 (${LLAMA_MODEL_ID})`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function cfSummarizeContent(params: {
  text: string;
  language: string;
  maxPoints?: number;
}): Promise<{
  summary: string;
  keyPoints: string[];
  suggestedTitle: string;
  engineUsed: string;
}> {
  const count = Math.min(Math.max(params.maxPoints ?? 5, 3), 8);
  const raw = await callCloudflareLlama({
    maxTokens: 1600,
    messages: [
      {
        role: 'system',
        content:
          'You are a senior Korean editorial strategist. Return ONLY valid raw JSON with no markdown fences or extra text.',
      },
      {
        role: 'user',
        content: `다음 원고를 분석하여 카드뉴스 제작용 핵심 요약을 ${params.language}로 작성하세요.

원고:
${params.text.slice(0, 9000)}

반드시 다음 JSON 스키마만 출력하세요:
{
  "suggestedTitle": "카드뉴스 표지에 어울리는 후킹 제목",
  "summary": "전체 내용을 3~4문장으로 압축한 요약",
  "keyPoints": ["핵심 포인트 1", "핵심 포인트 2", ... (${count}개 내외)]
}`,
      },
    ],
  });

  const parsed = JSON.parse(extractJsonText(raw)) as {
    suggestedTitle?: string;
    summary?: string;
    keyPoints?: string[];
  };
  return {
    suggestedTitle: parsed.suggestedTitle || '핵심 요약',
    summary: parsed.summary || '',
    keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    engineUsed: `cloudflare:${LLAMA_MODEL_ID}`,
  };
}

export async function cfImproveTitles(params: {
  projectTitle: string;
  slides: { index: number; role: string; title: string; description?: string }[];
  style?: string;
}): Promise<{
  projectTitle: string;
  improvedTitles: { index: number; title: string; keyPoint?: string }[];
  engineUsed: string;
}> {
  const raw = await callCloudflareLlama({
    maxTokens: 1800,
    messages: [
      {
        role: 'system',
        content:
          'You are a viral Korean Instagram & Threads card-news copywriter. Return ONLY valid raw JSON with no markdown.',
      },
      {
        role: 'user',
        content: `기존 카드뉴스 제목들을 더 클릭하고 저장하고 싶게 개선해 주세요.
요청 스타일: ${params.style || '간결하고 임팩트 있는 에디토리얼 훅'}
프로젝트 제목: ${params.projectTitle}

현재 슬라이드 목록:
${JSON.stringify(params.slides)}

반드시 다음 JSON 스키마만 출력하세요:
{
  "projectTitle": "개선된 프로젝트 제목",
  "improvedTitles": [
    { "index": 0, "title": "개선된 제목", "keyPoint": "짧은 키워드 라벨" }
  ]
}`,
      },
    ],
  });

  const parsed = JSON.parse(extractJsonText(raw)) as {
    projectTitle?: string;
    improvedTitles?: { index: number; title: string; keyPoint?: string }[];
  };

  return {
    projectTitle: parsed.projectTitle || params.projectTitle,
    improvedTitles: Array.isArray(parsed.improvedTitles) ? parsed.improvedTitles : [],
    engineUsed: `cloudflare:${LLAMA_MODEL_ID}`,
  };
}

export async function cfGenerateCaption(params: {
  projectTitle: string;
  pages: CardPage[];
  tone: string;
  focus?: 'all' | 'description' | 'hashtags' | 'headline' | 'cta' | 'rewrite';
}): Promise<CardCaption & { engineUsed: string }> {
  const slideSummaries = params.pages
    .map((p, idx) => {
      const texts = p.layers
        .filter((l) => l.type === 'text')
        .map((l) => (l.type === 'text' ? l.text : ''))
        .join(' / ');
      return `[${idx + 1}장] ${texts}`;
    })
    .join('\n');

  const raw = await callCloudflareLlama({
    maxTokens: 1600,
    messages: [
      {
        role: 'system',
        content:
          'You are a Korean social media copywriter. Return ONLY valid raw JSON with no markdown.',
      },
      {
        role: 'user',
        content: `다음 카드뉴스 내용을 분석하여 인스타그램/스레드용 SNS 게시물 캡션을 작성해 주세요.
- 프로젝트 제목: ${params.projectTitle}
- 요청 문체(Tone): ${params.tone}
- 생성 범위: ${params.focus ?? 'all'}

카드뉴스 전체 텍스트:
${slideSummaries.slice(0, 6000)}

반드시 다음 JSON 스키마만 출력하세요:
{
  "headline": "피드 첫 줄에 시선을 끄는 대표 제목",
  "description": "문단을 잘 나눈 인스타그램 본문 설명 (이모지는 절제하여 프로페셔널하게)",
  "cta": "댓글/저장/공유를 유도하는 마무리 CTA",
  "hashtags": ["#해시태그1", "#해시태그2", ... (8~12개)],
  "tone": "${params.tone}"
}`,
      },
    ],
  });

  const parsed = JSON.parse(extractJsonText(raw)) as Partial<CardCaption>;
  return {
    headline: parsed.headline || params.projectTitle,
    description: parsed.description || '',
    cta: parsed.cta || '저장하고 공유해 보세요.',
    hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : ['#카드뉴스'],
    tone: parsed.tone || params.tone,
    engineUsed: `cloudflare:${LLAMA_MODEL_ID}`,
  };
}

export async function cfGeneratePlanOutline(params: {
  topic: string;
  sourceText?: string;
  sourceUrl?: string;
  cardCount: number;
  language: string;
  profileTone?: string;
}): Promise<AiPlanOutline> {
  const raw = await callCloudflareLlama({
    maxTokens: 2800,
    messages: [
      {
        role: 'system',
        content:
          'You are an expert Korean card-news editor and content planner. Return ONLY valid raw JSON with no markdown.',
      },
      {
        role: 'user',
        content: `다음 입력을 분석하여 정확히 ${params.cardCount}장 구성의 고품질 카드뉴스 기획안을 JSON으로 작성하세요.
- 출력 언어: ${params.language}
- 주제: ${params.topic}
${params.sourceUrl ? `- 참고 URL: ${params.sourceUrl}` : ''}
${params.sourceText ? `- 참고 원고:\n${params.sourceText.slice(0, 5000)}` : ''}
${params.profileTone ? `- 브랜드 톤앤매너: ${params.profileTone}` : ''}

반드시 다음 JSON 스키마만 출력하세요:
{
  "projectTitle": "전체 카드뉴스 제목",
  "hookStrategy": "1번 카드 후킹 전략 설명",
  "targetAudience": "핵심 독자층",
  "slides": [
    {
      "index": 1,
      "role": "hook | body | data | quote | summary | cta",
      "title": "카드 제목",
      "keyPoint": "짧은 키워드 라벨",
      "description": "2~3문장 핵심 설명",
      "visualIdea": "배경 사진 또는 그래픽 연출 아이디어"
    }
  ]
}`,
      },
    ],
  });

  const parsed = JSON.parse(extractJsonText(raw)) as AiPlanOutline;
  return {
    projectTitle: parsed.projectTitle || params.topic,
    hookStrategy: parsed.hookStrategy || '시선을 끄는 핵심 질문형 오프닝',
    targetAudience: parsed.targetAudience || '실무자 및 콘텐츠 독자',
    slides: Array.isArray(parsed.slides) ? parsed.slides : [],
  };
}

export async function cfGenerateCardNewsContent(params: {
  topic: string;
  sourceText?: string;
  sourceUrl?: string;
  cardCount: number;
  language: string;
  aspectRatio: AspectRatio;
  approvedPlan?: AiPlanOutline;
  profileTone?: string;
}): Promise<{
  projectTitle: string;
  slides: {
    role: 'hook' | 'body' | 'data' | 'quote' | 'summary' | 'cta';
    title: string;
    keyPoint: string;
    description: string;
    designDirection: string;
    imagePrompt: string;
    design?: AiSlideDesignSpec;
  }[];
  caption: CardCaption;
}> {
  const planContext = params.approvedPlan
    ? `\n승인된 사전 기획안:\n${JSON.stringify(params.approvedPlan, null, 2)}`
    : '';

  const raw = await callCloudflareLlama({
    maxTokens: 4500,
    messages: [
      {
        role: 'system',
        content:
          'You are a global SaaS-level card-news content & design JSON director. Return ONLY valid raw JSON with no markdown fences.',
      },
      {
        role: 'user',
        content: `아래 정보를 바탕으로 정확히 ${params.cardCount}장 분량의 카드뉴스 콘텐츠, 각 페이지 디자인 JSON, 그리고 인스타그램 캡션을 생성하세요.
- 출력 언어: ${params.language}
- 비율: ${params.aspectRatio}
- 주제: ${params.topic}
${params.sourceUrl ? `- 출처 URL: ${params.sourceUrl}` : ''}
${params.sourceText ? `- 참고 원고:\n${params.sourceText.slice(0, 5000)}` : ''}
${params.profileTone ? `- 브랜드 톤앤매너: ${params.profileTone}` : ''}
${planContext}

중요 규칙:
- imagePrompt는 FLUX.1 Schnell용 영문 사진/그래픽 배경 프롬프트로 작성하고 절대 글자, 한글, 영문 텍스트가 이미지에 포함되지 않게 묘사하세요.
- 1번 카드는 시선을 사로잡는 후킹 표지(hook), 마지막 카드는 행동 유도(cta)로 구성하세요.
- 각 slide의 design 객체에는 독립 레이어 생성을 위한 고대비 색상, 배치, 도형 스타일을 지정하세요.

반드시 다음 JSON 스키마만 출력하세요:
{
  "projectTitle": "제목",
  "slides": [
    {
      "role": "hook | body | data | quote | summary | cta",
      "title": "페이지 제목",
      "keyPoint": "짧은 키워드 라벨",
      "description": "2~3문장 본문",
      "designDirection": "디자인 연출 방향",
      "imagePrompt": "English visual prompt for FLUX photography/background, no text",
      "design": {
        "themeStyle": "editorial_minimal | dark_luxury | magazine_cover | bento_card | news_bold | warm_journal | infographic_grid",
        "backgroundType": "solid | gradient | image",
        "backgroundColor": "#FFFFFF",
        "backgroundGradient": "linear-gradient(155deg, #FFFFFF 0%, #F5F3FF 100%)",
        "accentColor": "#7C3AED",
        "surfaceColor": "#F8FAFC",
        "textColor": "#111827",
        "mutedColor": "#4B5563",
        "textAlign": "left | center",
        "titleFontCategory": "sans | serif | impact | modern",
        "hasPhotoVisual": true,
        "imagePlacement": "full-bg | bottom-card | right-split | none",
        "decorativeShape": "top-bar | border-frame | card-surface | hairline | split-block | none",
        "overlayOpacity": 0.45
      }
    }
  ],
  "caption": {
    "headline": "인스타 대표 첫 줄",
    "description": "인스타 본문 설명",
    "cta": "행동 유도 문구",
    "hashtags": ["#태그1", "#태그2"],
    "tone": "전문적인"
  }
}`,
      },
    ],
  });

  const parsed = JSON.parse(extractJsonText(raw));
  return {
    projectTitle: parsed.projectTitle || params.topic,
    slides: Array.isArray(parsed.slides) ? parsed.slides : [],
    caption: parsed.caption || {
      description: '',
      hashtags: [],
      headline: params.topic,
      cta: '저장하고 공유해 보세요.',
      tone: '전문적인',
    },
  };
}

export async function cfBulkEditCardNews(params: {
  pages: CardPage[];
  instruction: string;
  preserveLayout: boolean;
}): Promise<{ pages: CardPage[]; summary: string }> {
  const compactPages = params.pages.map((p) => ({
    id: p.id,
    index: p.index,
    role: p.role,
    title: p.title,
    background: p.background,
    layers: p.layers.map((l) => ({
      id: l.id,
      type: l.type,
      name: l.name,
      ...(l.type === 'text'
        ? {
            text: l.text,
            fontSize: l.fontSize,
            fontWeight: l.fontWeight,
            color: l.color,
            textAlign: l.textAlign,
          }
        : {}),
      ...(l.type === 'shape' ? { fill: l.fill, stroke: l.stroke } : {}),
    })),
  }));

  const raw = await callCloudflareLlama({
    maxTokens: 3200,
    messages: [
      {
        role: 'system',
        content:
          'You are a card-news design editor AI. Return ONLY valid raw JSON patches with no markdown.',
      },
      {
        role: 'user',
        content: `사용자 요청에 따라 아래 카드뉴스 페이지의 배경·색상·글자 크기·카피를 수정하는 패치를 JSON으로 생성하세요.
요청: "${params.instruction}"
레이아웃 좌표 유지: ${params.preserveLayout}

현재 데이터:
${JSON.stringify(compactPages)}

반드시 다음 JSON 형식만 출력하세요:
{
  "summary": "변경 요약 1~2문장",
  "pagePatches": [
    {
      "id": "페이지id",
      "backgroundPatch": { "type": "solid", "color": "#FAF7F2" },
      "layerPatches": [
        { "id": "레이어id", "text": "...", "fontSize": 60, "color": "#111827", "fill": "#EDE9FE" }
      ]
    }
  ]
}`,
      },
    ],
  });

  const parsed = JSON.parse(extractJsonText(raw)) as {
    summary?: string;
    pagePatches?: Array<{
      id: string;
      title?: string;
      backgroundPatch?: Partial<CardPage['background']>;
      layerPatches?: Array<Record<string, unknown> & { id: string }>;
    }>;
  };

  const patchByPageId = new Map((parsed.pagePatches ?? []).map((p) => [p.id, p]));
  const updatedPages: CardPage[] = params.pages.map((page) => {
    const patch = patchByPageId.get(page.id);
    if (!patch) return page;
    const layerMap = new Map((patch.layerPatches ?? []).map((lp) => [lp.id, lp]));

    const nextBg = patch.backgroundPatch
      ? {
          ...page.background,
          ...(patch.backgroundPatch.color ? { color: patch.backgroundPatch.color } : {}),
          ...(patch.backgroundPatch.gradient !== undefined
            ? { gradient: patch.backgroundPatch.gradient }
            : {}),
          ...(patch.backgroundPatch.type ? { type: patch.backgroundPatch.type } : {}),
        }
      : page.background;

    const nextLayers = page.layers.map((layer) => {
      const lp = layerMap.get(layer.id);
      if (!lp) return layer;
      const updated = { ...layer };
      if (updated.type === 'text') {
        if (typeof lp.text === 'string') updated.text = lp.text;
        if (typeof lp.fontSize === 'number')
          updated.fontSize = Math.max(14, Math.min(180, lp.fontSize));
        if (typeof lp.color === 'string') updated.color = lp.color;
        if (typeof lp.fontWeight === 'number') updated.fontWeight = lp.fontWeight;
        if (lp.textAlign === 'left' || lp.textAlign === 'center' || lp.textAlign === 'right') {
          updated.textAlign = lp.textAlign;
        }
      } else if (updated.type === 'shape') {
        if (typeof lp.fill === 'string') updated.fill = lp.fill;
        if (typeof lp.stroke === 'string') updated.stroke = lp.stroke;
      }
      return updated;
    });

    return {
      ...page,
      title: patch.title ?? page.title,
      background: nextBg,
      layers: nextLayers,
    };
  });

  return {
    pages: updatedPages,
    summary: parsed.summary || 'Cloudflare Llama 3.3 모델로 요청하신 수정을 적용했습니다.',
  };
}
