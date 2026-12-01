import type {
  AiPlanOutline,
  AspectRatio,
  CardCaption,
  CardPage,
  AiSlideDesignSpec,
} from '../src/types/cardnews';
import { updateEngineRuntimeStatus } from './engineStatus';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_PRIMARY_MODEL = 'llama-3.3-70b-versatile';
const GROQ_FAST_MODEL = 'llama-3.1-8b-instant';

function getGroqKey(): string {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) {
    const err = new Error('GROQ_API_KEY가 설정되어 있지 않습니다. Settings > Secrets에서 확인해 주세요.');
    (err as Error & { statusCode?: number }).statusCode = 401;
    updateEngineRuntimeStatus('groq', 'missing_key', 'GROQ_API_KEY가 설정되어 있지 않습니다.');
    throw err;
  }
  return key;
}

interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function callGroqChat(params: {
  messages: GroqMessage[];
  jsonMode?: boolean;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<{ content: string; modelUsed: string }> {
  const apiKey = getGroqKey();
  const preferredModel = params.model || GROQ_PRIMARY_MODEL;

  const attempt = async (model: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    try {
      const resp = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: params.messages,
          max_tokens: params.maxTokens ?? 3200,
          temperature: params.temperature ?? 0.65,
          ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
        }),
      });

      const text = await resp.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }

      if (!resp.ok) {
        const msg =
          data?.error?.message ||
          text.slice(0, 220) ||
          `Groq API 오류 (HTTP ${resp.status})`;
        const err = new Error(msg) as Error & { statusCode?: number };
        err.statusCode = resp.status;
        throw err;
      }

      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        throw new Error('Groq API가 빈 응답을 반환했습니다.');
      }

      updateEngineRuntimeStatus('groq', 'connected', `정상 연결됨 (${model})`);
      return { content, modelUsed: model };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await attempt(preferredModel);
  } catch (err) {
    const status = (err as { statusCode?: number })?.statusCode ?? 500;
    if (status === 429) {
      updateEngineRuntimeStatus('groq', 'quota_exceeded', 'Groq 기본 모델 한도 초과 — 경량 모델로 전환 시도');
      if (preferredModel !== GROQ_FAST_MODEL) {
        try {
          return await attempt(GROQ_FAST_MODEL);
        } catch (fallbackErr) {
          updateEngineRuntimeStatus(
            'groq',
            'quota_exceeded',
            fallbackErr instanceof Error ? fallbackErr.message : 'Groq 사용량 한도 초과',
          );
          throw fallbackErr;
        }
      }
    } else if (status === 401 || status === 403) {
      updateEngineRuntimeStatus(
        'groq',
        'error',
        err instanceof Error ? err.message : 'Groq 인증 실패',
      );
    } else {
      updateEngineRuntimeStatus(
        'groq',
        'error',
        err instanceof Error ? err.message : 'Groq 호출 오류',
      );
    }
    throw err;
  }
}

export async function pingGroq(): Promise<{ ok: boolean; model: string; message: string }> {
  const { modelUsed } = await callGroqChat({
    model: GROQ_FAST_MODEL,
    maxTokens: 12,
    temperature: 0,
    messages: [{ role: 'user', content: 'Reply with OK' }],
  });
  return {
    ok: true,
    model: modelUsed,
    message: `Groq API 연결 정상 (${modelUsed})`,
  };
}

export async function groqSummarizeContent(params: {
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
  const { content, modelUsed } = await callGroqChat({
    jsonMode: true,
    maxTokens: 1600,
    messages: [
      {
        role: 'system',
        content:
          'You are a senior Korean editorial strategist. Always return valid JSON only.',
      },
      {
        role: 'user',
        content: `다음 원고를 분석하여 카드뉴스 제작에 최적화된 핵심 요약을 ${params.language}로 작성하세요.

원고:
${params.text.slice(0, 10000)}

반드시 다음 JSON 스키마로 반환하세요:
{
  "suggestedTitle": "카드뉴스 표지에 어울리는 후킹 제목",
  "summary": "전체 내용을 3~4문장으로 압축한 요약",
  "keyPoints": ["핵심 포인트 1", "핵심 포인트 2", ... (${count}개 내외)]
}`,
      },
    ],
  });

  const parsed = JSON.parse(content) as {
    suggestedTitle?: string;
    summary?: string;
    keyPoints?: string[];
  };
  return {
    suggestedTitle: parsed.suggestedTitle || '핵심 요약',
    summary: parsed.summary || '',
    keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    engineUsed: `groq:${modelUsed}`,
  };
}

export async function groqImproveTitles(params: {
  projectTitle: string;
  slides: { index: number; role: string; title: string; description?: string }[];
  style?: string;
}): Promise<{
  projectTitle: string;
  improvedTitles: { index: number; title: string; keyPoint?: string }[];
  engineUsed: string;
}> {
  const { content, modelUsed } = await callGroqChat({
    jsonMode: true,
    maxTokens: 2000,
    messages: [
      {
        role: 'system',
        content:
          'You are a viral Korean Instagram & Threads card-news copywriter. Return valid JSON only.',
      },
      {
        role: 'user',
        content: `기존 카드뉴스 제목들을 더 클릭하고 저장하고 싶게 개선해 주세요.
요청 스타일: ${params.style || '간결하고 임팩트 있는 에디토리얼 훅'}
프로젝트 제목: ${params.projectTitle}

현재 슬라이드 목록:
${JSON.stringify(params.slides)}

반드시 다음 JSON 형식으로 반환하세요:
{
  "projectTitle": "개선된 프로젝트 제목",
  "improvedTitles": [
    { "index": 0, "title": "개선된 제목", "keyPoint": "짧은 키워드 라벨" }
  ]
}`,
      },
    ],
  });

  const parsed = JSON.parse(content) as {
    projectTitle?: string;
    improvedTitles?: { index: number; title: string; keyPoint?: string }[];
  };

  return {
    projectTitle: parsed.projectTitle || params.projectTitle,
    improvedTitles: Array.isArray(parsed.improvedTitles) ? parsed.improvedTitles : [],
    engineUsed: `groq:${modelUsed}`,
  };
}

export async function groqGenerateCaption(params: {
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

  const { content, modelUsed } = await callGroqChat({
    jsonMode: true,
    maxTokens: 1600,
    messages: [
      {
        role: 'system',
        content: 'You are a Korean social media copywriter. Return valid JSON only.',
      },
      {
        role: 'user',
        content: `다음 카드뉴스 내용을 분석하여 인스타그램/스레드용 SNS 게시물 캡션을 작성해 주세요.
- 프로젝트 제목: ${params.projectTitle}
- 요청 문체(Tone): ${params.tone}
- 생성 범위: ${params.focus ?? 'all'}

카드뉴스 전체 텍스트:
${slideSummaries.slice(0, 6000)}

반드시 다음 JSON 스키마로 응답하세요:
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

  const parsed = JSON.parse(content) as Partial<CardCaption>;
  return {
    headline: parsed.headline || params.projectTitle,
    description: parsed.description || '',
    cta: parsed.cta || '저장하고 공유해 보세요.',
    hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : ['#카드뉴스'],
    tone: parsed.tone || params.tone,
    engineUsed: `groq:${modelUsed}`,
  };
}

export async function groqGeneratePlanOutline(params: {
  topic: string;
  sourceText?: string;
  sourceUrl?: string;
  cardCount: number;
  language: string;
  profileTone?: string;
}): Promise<AiPlanOutline> {
  const { content } = await callGroqChat({
    jsonMode: true,
    maxTokens: 2800,
    messages: [
      {
        role: 'system',
        content: 'You are an expert card-news editor and content planner. Return valid JSON only.',
      },
      {
        role: 'user',
        content: `다음 입력을 분석하여 정확히 ${params.cardCount}장 구성의 고품질 카드뉴스 기획안을 JSON으로 작성하세요.
- 출력 언어: ${params.language}
- 주제: ${params.topic}
${params.sourceUrl ? `- 참고 URL: ${params.sourceUrl}` : ''}
${params.sourceText ? `- 참고 원고:\n${params.sourceText.slice(0, 5000)}` : ''}
${params.profileTone ? `- 브랜드 톤앤매너: ${params.profileTone}` : ''}

JSON 스키마:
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

  const parsed = JSON.parse(content) as AiPlanOutline;
  return {
    projectTitle: parsed.projectTitle || params.topic,
    hookStrategy: parsed.hookStrategy || '시선을 끄는 핵심 질문형 오프닝',
    targetAudience: parsed.targetAudience || '실무자 및 콘텐츠 독자',
    slides: Array.isArray(parsed.slides) ? parsed.slides : [],
  };
}

export async function groqGenerateCardNewsContent(params: {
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

  const { content } = await callGroqChat({
    jsonMode: true,
    maxTokens: 4000,
    messages: [
      {
        role: 'system',
        content:
          'You are a global SaaS-level card-news content & design JSON director. Return valid JSON only.',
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

중요:
- imagePrompt는 FLUX.1 Schnell용 영문 사진/그래픽 배경 프롬프트로 작성하고 절대 글자나 텍스트가 이미지에 포함되지 않게 묘사하세요.
- 각 slide의 design 객체에는 독립 레이어 생성을 위한 색상, 배치, 도형 스타일을 지정하세요.

반드시 다음 JSON 구조를 따르세요:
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

  const parsed = JSON.parse(content);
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

export async function groqBulkEditCardNews(params: {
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

  const { content } = await callGroqChat({
    jsonMode: true,
    maxTokens: 3200,
    messages: [
      {
        role: 'system',
        content: 'You are a card-news design editor AI. Return valid JSON patches only.',
      },
      {
        role: 'user',
        content: `사용자 요청에 따라 아래 카드뉴스 페이지의 배경·색상·글자 크기·카피를 수정하는 패치를 JSON으로 생성하세요.
요청: "${params.instruction}"
레이아웃 좌표 유지: ${params.preserveLayout}

현재 데이터:
${JSON.stringify(compactPages)}

반환 JSON 형식:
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

  const parsed = JSON.parse(content) as {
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
        if (typeof lp.fontSize === 'number') updated.fontSize = Math.max(14, Math.min(180, lp.fontSize));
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
    summary: parsed.summary || 'Groq 대체 모델로 요청하신 수정을 적용했습니다.',
  };
}
