import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import * as cheerio from 'cheerio';
import dns from 'dns/promises';
import net from 'net';
import type {
  AiPlanOutline,
  AiSlideDesignSpec,
  AspectRatio,
  CardCaption,
  CardPage,
  CardTemplate,
  GroundingSource,
} from '../src/types/cardnews';
import { updateEngineRuntimeStatus } from './engineStatus';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    updateEngineRuntimeStatus('gemini', 'missing_key', 'GEMINI_API_KEY가 설정되어 있지 않습니다.');
    const err = new Error('GEMINI_API_KEY가 설정되어 있지 않습니다. Settings > Secrets에서 API 키를 확인해 주세요.');
    (err as Error & { statusCode?: number }).statusCode = 401;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getSafeTextModel(useHighThinking?: boolean): string {
  if (useHighThinking && process.env.ALLOW_PAID_GEMINI_MODELS === 'true') {
    return 'gemini-4-carbon';
  }
  // Always default to free-tier friendly gemini-4-hydrogen (also supports ThinkingLevel.HIGH)
  return 'gemini-4-hydrogen';
}

export function isQuotaOrBillingOrUnavailableError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  const status = (error as { statusCode?: number; status?: number })?.statusCode
    ?? (error as { status?: number })?.status;
  return (
    status === 401 ||
    status === 403 ||
    status === 429 ||
    status === 503 ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
    raw.includes('free tier is not available') ||
    raw.includes('set up billing') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('GEMINI_API_KEY')
  );
}

function extractInnerGeminiMessage(rawMessage: string): string {
  const trimmed = rawMessage.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        error?: { message?: string; status?: string };
        message?: string;
      };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // Fallback to raw message if not clean JSON
    }
  }
  return rawMessage;
}

export function formatGeminiError(error: unknown): { status: number; message: string; detail?: string } {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const innerMessage = extractInnerGeminiMessage(rawMessage);
  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|503)\b/);
  const explicitStatus = (error as { statusCode?: number; status?: number })?.statusCode
    ?? (error as { status?: number })?.status
    ?? (statusMatch ? Number(statusMatch[1]) : 500);

  if (
    innerMessage.includes('free tier is not available') ||
    innerMessage.includes('set up billing') ||
    innerMessage.includes('upgrade to the paid tier')
  ) {
    updateEngineRuntimeStatus(
      'gemini',
      'billing_required',
      '이 Google 프로젝트에서는 무료 티어를 사용할 수 없습니다 (결제 연결 또는 Groq 대체 모델 사용).',
    );
    return {
      status: 403,
      message:
        '현재 설정된 API 키의 Google 프로젝트에서는 Gemini API 무료 티어를 사용할 수 없습니다. Google AI Studio에서 결제(Billing)가 연결된 프로젝트의 API 키를 발급해 Settings > Secrets의 GEMINI_API_KEY에 등록해 주세요.',
      detail: innerMessage,
    };
  }
  if (rawMessage.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')) {
    updateEngineRuntimeStatus('gemini', 'error', 'API 키 권한 범위 부족');
    return {
      status: 403,
      message:
        '현재 인증 키에 Gemini API 호출 권한이 없습니다. Google AI Studio에서 Gemini API 키를 발급해 Settings > Secrets의 GEMINI_API_KEY에 등록해 주세요.',
      detail: innerMessage,
    };
  }
  if (
    rawMessage.includes('API_KEY_INVALID') ||
    innerMessage.includes('API key not valid') ||
    explicitStatus === 401
  ) {
    updateEngineRuntimeStatus('gemini', 'error', '유효하지 않은 API 키');
    return {
      status: 403,
      message:
        '유효하지 않은 Gemini API 키입니다. Settings > Secrets의 GEMINI_API_KEY 값(공백·따옴표 포함 여부 포함)을 확인해 주세요.',
      detail: innerMessage,
    };
  }
  if (explicitStatus === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    updateEngineRuntimeStatus('gemini', 'error', innerMessage.slice(0, 140));
    return {
      status: 403,
      message: `Gemini API 권한 오류 (403): ${innerMessage.slice(0, 300)}`,
      detail: innerMessage,
    };
  }
  if (explicitStatus === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    updateEngineRuntimeStatus('gemini', 'quota_exceeded', '무료 사용량 한도 초과 (Groq 대체 모델 전환 대상)');
    return {
      status: 429,
      message:
        'API 요청 한도(Quota)를 초과했습니다. 무료 한도 보호를 위해 자동 유료 결제는 발생하지 않습니다.',
      detail: innerMessage,
    };
  }
  if (explicitStatus === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: `요청한 모델 또는 리소스를 찾을 수 없습니다: ${innerMessage}`,
      detail: innerMessage,
    };
  }
  return {
    status: explicitStatus >= 400 && explicitStatus < 600 ? explicitStatus : 500,
    message: innerMessage || 'AI 처리 중 오류가 발생했습니다.',
    detail: innerMessage,
  };
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 127) return true; // loopback
    if (parts[0] === 10) return true; // private 10.0.0.0/8
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16.0.0/12
    if (parts[0] === 192 && parts[1] === 168) return true; // 192.168.0.0/16
    if (parts[0] === 169 && parts[1] === 254) return true; // link-local / cloud metadata
    if (parts[0] === 0) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80') ||
      normalized.includes('127.0.0.1') ||
      normalized.includes('169.254.169.254')
    ) {
      return true;
    }
  }
  return false;
}

export async function fetchSafeArticleContent(rawUrl: string): Promise<{
  url: string;
  title: string;
  description: string;
  content: string;
}> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('올바른 URL 형식이 아닙니다. https://로 시작하는 주소를 입력해 주세요.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('http 또는 https 프로토콜 URL만 지원합니다.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('내부 네트워크 및 로컬호스트 URL은 보안상 접근할 수 없습니다.');
  }

  if (net.isIP(hostname) && isPrivateOrLocalIp(hostname)) {
    throw new Error('사설 IP 주소에는 접근할 수 없습니다.');
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    for (const addr of resolved) {
      if (isPrivateOrLocalIp(addr.address)) {
        throw new Error('보안 정책상 허용되지 않는 대상 주소입니다.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('보안')) throw err;
    throw new Error('해당 도메인의 주소를 확인할 수 없습니다.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const resp = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CardNewsAI/1.0)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
      },
      redirect: 'follow',
    });

    if (!resp.ok) {
      throw new Error(`웹페이지를 불러오지 못했습니다 (HTTP ${resp.status}).`);
    }

    const html = await resp.text();
    const limitedHtml = html.slice(0, 600_000);
    const $ = cheerio.load(limitedHtml);
    $('script, style, noscript, nav, footer, aside, iframe').remove();

    const title =
      $('meta[property="og:title"]').attr('content')?.trim() ||
      $('title').text().trim() ||
      $('h1').first().text().trim() ||
      parsed.hostname;

    const description =
      $('meta[property="og:description"]').attr('content')?.trim() ||
      $('meta[name="description"]').attr('content')?.trim() ||
      '';

    const blocks: string[] = [];
    $('article p, main p, h1, h2, h3, p, li').each((_, el) => {
      const txt = $(el).text().replace(/\s+/g, ' ').trim();
      if (txt.length >= 20 && blocks.length < 40) {
        blocks.push(txt);
      }
    });

    const content = blocks.join('\n').slice(0, 8000);
    return {
      url: parsed.toString(),
      title,
      description,
      content: content || description || title,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function gatherSearchContext(
  ai: GoogleGenAI,
  query: string,
  language: string,
): Promise<{ summary: string; sources: GroundingSource[] }> {
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Research accurate, up-to-date facts, statistics, and key takeaways in ${language} about: ${query}. Return a clear structured research brief with verifiable facts.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources: GroundingSource[] = [];
  for (const chunk of chunks) {
    if (chunk.web?.uri) {
      sources.push({
        title: chunk.web.title || chunk.web.uri,
        uri: chunk.web.uri,
      });
    }
  }

  return {
    summary: response.text || '',
    sources: sources.slice(0, 8),
  };
}

export async function generatePlanOutline(params: {
  topic: string;
  sourceText?: string;
  sourceUrl?: string;
  cardCount: number;
  language: string;
  useWebSearch: boolean;
  useHighThinking: boolean;
  profileTone?: string;
}): Promise<AiPlanOutline> {
  const ai = getAiClient();
  let searchBrief = '';
  let sources: GroundingSource[] = [];

  if (params.useWebSearch) {
    const research = await gatherSearchContext(
      ai,
      `${params.topic} ${params.sourceUrl ?? ''}`.trim(),
      params.language,
    );
    searchBrief = research.summary;
    sources = research.sources;
  }

  const prompt = `당신은 SNS 카드뉴스 전문 에디터이자 기획자입니다.
다음 입력을 분석하여 ${params.cardCount}장 구성의 고품질 카드뉴스 기획안을 JSON으로 작성하세요.

- 출력 언어: ${params.language}
- 주제: ${params.topic}
${params.sourceUrl ? `- 참고 URL: ${params.sourceUrl}` : ''}
${params.sourceText ? `- 원고/추출 본문:\n${params.sourceText.slice(0, 6000)}` : ''}
${searchBrief ? `- 실시간 웹 검색 리서치:\n${searchBrief.slice(0, 4000)}` : ''}
${params.profileTone ? `- 브랜드 톤앤매너: ${params.profileTone}` : ''}

규칙:
1. 정확히 ${params.cardCount}장의 슬라이드를 기획하세요.
2. 1번 슬라이드는 role: "hook" (강력한 스크롤 정지 후킹 제목 + 호기심 유발 서브카피).
3. 중간 슬라이드들은 role: "body" 또는 "data" 또는 "quote" 또는 "summary"로 다양하게 구성하세요.
4. 마지막 슬라이드는 role: "cta" (행동 유도, 저장/공유/팔로우 유도).
5. 각 슬라이드에는 title, keyPoint(짧은 키워드/번호 라벨), description(카드에 들어갈 간결한 핵심 설명 2~3문장), visualIdea(디자인/이미지 연출 방향)를 포함하세요.`;

  const model = getSafeTextModel(params.useHighThinking);
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      ...(params.useHighThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } } : {}),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          projectTitle: { type: Type.STRING },
          hookStrategy: { type: Type.STRING },
          targetAudience: { type: Type.STRING },
          slides: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                index: { type: Type.INTEGER },
                role: { type: Type.STRING },
                title: { type: Type.STRING },
                keyPoint: { type: Type.STRING },
                description: { type: Type.STRING },
                visualIdea: { type: Type.STRING },
              },
              required: ['index', 'role', 'title', 'keyPoint', 'description', 'visualIdea'],
            },
          },
        },
        required: ['projectTitle', 'hookStrategy', 'targetAudience', 'slides'],
      },
    },
  });

  updateEngineRuntimeStatus('gemini', 'connected', `정상 연결됨 (${model})`);
  const parsed = JSON.parse(response.text || '{}') as AiPlanOutline;
  return {
    ...parsed,
    sources,
  };
}

export async function pingGemini(): Promise<{ ok: boolean; model: string; message: string }> {
  const ai = getAiClient();
  const model = 'gemini-3.1-flash-lite';
  await ai.models.generateContent({
    model,
    contents: 'Reply with OK',
  });
  updateEngineRuntimeStatus('gemini', 'connected', `정상 연결됨 (${model})`);
  return {
    ok: true,
    model,
    message: `Gemini API 연결 정상 (${model})`,
  };
}

export async function generateCardNewsContent(params: {
  topic: string;
  sourceText?: string;
  sourceUrl?: string;
  cardCount: number;
  language: string;
  aspectRatio: AspectRatio;
  useWebSearch: boolean;
  useHighThinking: boolean;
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
  sources: GroundingSource[];
}> {
  const ai = getAiClient();
  let searchBrief = '';
  let sources: GroundingSource[] = params.approvedPlan?.sources ?? [];

  if (params.useWebSearch && !params.approvedPlan) {
    const research = await gatherSearchContext(
      ai,
      `${params.topic} ${params.sourceUrl ?? ''}`.trim(),
      params.language,
    );
    searchBrief = research.summary;
    sources = research.sources;
  }

  const planContext = params.approvedPlan
    ? `\n승인된 사전 기획안(이 구성을 충실히 발전시키세요):\n${JSON.stringify(params.approvedPlan, null, 2)}`
    : '';

  const prompt = `당신은 글로벌 SaaS 수준의 한국어/다국어 카드뉴스 콘텐츠 및 디자인 시스템 디렉터입니다.
아래 정보를 바탕으로 ${params.cardCount}장 분량의 완성도 높은 카드뉴스 콘텐츠, 각 페이지 디자인 JSON, 그리고 인스타그램 캡션을 생성하세요.

- 출력 언어: ${params.language}
- 비율: ${params.aspectRatio}
- 주제: ${params.topic}
${params.sourceUrl ? `- 출처 URL: ${params.sourceUrl}` : ''}
${params.sourceText ? `- 참고 원고:\n${params.sourceText.slice(0, 6500)}` : ''}
${searchBrief ? `- 웹 검색 팩트 브리프:\n${searchBrief.slice(0, 4000)}` : ''}
${params.profileTone ? `- 브랜드 톤앤매너: ${params.profileTone}` : ''}
${planContext}

작성 및 디자인 원칙:
1. 정확히 ${params.cardCount}개의 slides를 반환하세요.
2. 첫 장(role: "hook")은 강력한 후킹 제목(20자 내외)과 짧은 리드 문장, 마지막 장(role: "cta")은 저장·공유 유도 문구로 작성하세요.
3. imagePrompt는 Cloudflare FLUX.1 Schnell 이미지 생성용 영문 프롬프트로 작성하세요. 사진·그래픽 배경만 묘사하며 절대 이미지 안에 글자/텍스트가 들어가도록 요청하지 마세요.
4. 각 slide의 design 객체에는 독립 레이어(배경, 도형, 이미지, 제목, 본문) 구성을 위한 색상(hex), 정렬, 폰트 스타일, 이미지 배치(full-bg / bottom-card / right-split / none), 장식 도형(top-bar / border-frame / card-surface / hairline / split-block / none)을 지정하세요.
5. caption에는 인스타그램 본문 설명(description), 해시태그 8~12개(hashtags), 대표 제목(headline), CTA 문구(cta), 톤(tone)을 채우세요.`;

  const model = getSafeTextModel(params.useHighThinking);
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      ...(params.useHighThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } } : {}),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          projectTitle: { type: Type.STRING },
          slides: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                role: { type: Type.STRING },
                title: { type: Type.STRING },
                keyPoint: { type: Type.STRING },
                description: { type: Type.STRING },
                designDirection: { type: Type.STRING },
                imagePrompt: { type: Type.STRING },
                design: {
                  type: Type.OBJECT,
                  properties: {
                    themeStyle: { type: Type.STRING },
                    backgroundType: { type: Type.STRING },
                    backgroundColor: { type: Type.STRING },
                    backgroundGradient: { type: Type.STRING },
                    accentColor: { type: Type.STRING },
                    surfaceColor: { type: Type.STRING },
                    textColor: { type: Type.STRING },
                    mutedColor: { type: Type.STRING },
                    textAlign: { type: Type.STRING },
                    titleFontCategory: { type: Type.STRING },
                    hasPhotoVisual: { type: Type.BOOLEAN },
                    imagePlacement: { type: Type.STRING },
                    decorativeShape: { type: Type.STRING },
                    overlayOpacity: { type: Type.NUMBER },
                  },
                  required: [
                    'themeStyle',
                    'backgroundType',
                    'backgroundColor',
                    'accentColor',
                    'surfaceColor',
                    'textColor',
                    'mutedColor',
                    'textAlign',
                    'titleFontCategory',
                    'hasPhotoVisual',
                    'imagePlacement',
                    'decorativeShape',
                  ],
                },
              },
              required: ['role', 'title', 'keyPoint', 'description', 'designDirection', 'imagePrompt', 'design'],
            },
          },
          caption: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              headline: { type: Type.STRING },
              cta: { type: Type.STRING },
              tone: { type: Type.STRING },
            },
            required: ['description', 'hashtags', 'headline', 'cta', 'tone'],
          },
        },
        required: ['projectTitle', 'slides', 'caption'],
      },
    },
  });

  updateEngineRuntimeStatus('gemini', 'connected', `정상 연결됨 (${model})`);
  const parsed = JSON.parse(response.text || '{}');
  return {
    projectTitle: parsed.projectTitle || params.topic,
    slides: parsed.slides || [],
    caption: parsed.caption || {
      description: '',
      hashtags: [],
      headline: params.topic,
      cta: '저장하고 공유해 보세요.',
      tone: '전문적인',
    },
    sources,
  };
}

export async function bulkEditCardNews(params: {
  pages: CardPage[];
  instruction: string;
  preserveLayout: boolean;
  useHighThinking: boolean;
}): Promise<{
  pages: CardPage[];
  summary: string;
}> {
  const ai = getAiClient();

  // Summarize existing pages concisely while preserving IDs and full layer structures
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
      x: l.x,
      y: l.y,
      width: l.width,
      height: l.height,
      ...(l.type === 'text'
        ? {
            role: l.role,
            text: l.text,
            fontSize: l.fontSize,
            fontWeight: l.fontWeight,
            fontFamily: l.fontFamily,
            color: l.color,
            lineHeight: l.lineHeight,
            letterSpacing: l.letterSpacing,
            textAlign: l.textAlign,
            backgroundColor: l.backgroundColor,
          }
        : {}),
      ...(l.type === 'shape'
        ? {
            shapeKind: l.shapeKind,
            fill: l.fill,
            stroke: l.stroke,
          }
        : {}),
      ...(l.type === 'logo'
        ? {
            brandText: l.brandText,
            color: l.color,
          }
        : {}),
    })),
  }));

  const prompt = `당신은 전문 카드뉴스 디자인 시스템 AI입니다.
사용자의 수정 요청에 따라 기존 카드뉴스의 각 페이지 속성(텍스트 내용, 글자 크기, 폰트, 색상, 배경색/그라데이션, 도형 색상, 정렬 등)을 정교하게 수정하세요.

사용자 수정 요청: "${params.instruction}"
레이아웃 유지 옵션(preserveLayout): ${params.preserveLayout ? 'true (기존 페이지 수, 레이어 ID, x/y/width/height 좌표를 유지하고 스타일과 카피만 수정)' : 'false (요청에 맞춘 스타일 변화에 따라 배경, 폰트, 크기, 간격, 카피를 적극 재구성하되 각 페이지의 id와 레이어 id는 매핑 가능하게 유지)'}

현재 카드뉴스 데이터:
${JSON.stringify(compactPages)}

반드시 JSON으로 응답하세요:
- summary: 어떤 변경을 적용했는지 1~2문장 한국어 요약
- pagePatches: 각 페이지별 수정 패치 배열 (각 페이지의 id, backgroundPatch, layerPatches 포함).
  - backgroundPatch에는 변경할 type('solid'|'gradient'|'image'), color, gradient 등을 넣으세요.
  - layerPatches에는 각 레이어 id와 변경할 속성(text, fontSize, fontWeight, fontFamily, color, backgroundColor, fill, stroke, textAlign, lineHeight, x, y, width, height)을 넣으세요.`;

  const model = getSafeTextModel(params.useHighThinking);
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      ...(params.useHighThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } } : {}),
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          pagePatches: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                backgroundPatch: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    color: { type: Type.STRING },
                    gradient: { type: Type.STRING },
                    overlayColor: { type: Type.STRING },
                    overlayOpacity: { type: Type.NUMBER },
                  },
                },
                layerPatches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      text: { type: Type.STRING },
                      fontSize: { type: Type.NUMBER },
                      fontWeight: { type: Type.NUMBER },
                      fontFamily: { type: Type.STRING },
                      color: { type: Type.STRING },
                      backgroundColor: { type: Type.STRING },
                      fill: { type: Type.STRING },
                      stroke: { type: Type.STRING },
                      textAlign: { type: Type.STRING },
                      lineHeight: { type: Type.NUMBER },
                      x: { type: Type.NUMBER },
                      y: { type: Type.NUMBER },
                      width: { type: Type.NUMBER },
                      height: { type: Type.NUMBER },
                    },
                    required: ['id'],
                  },
                },
              },
              required: ['id', 'layerPatches'],
            },
          },
        },
        required: ['summary', 'pagePatches'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}') as {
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
          ...(patch.backgroundPatch.type === 'solid' ||
          patch.backgroundPatch.type === 'gradient' ||
          patch.backgroundPatch.type === 'image'
            ? { type: patch.backgroundPatch.type }
            : {}),
          ...(patch.backgroundPatch.overlayColor
            ? { overlayColor: patch.backgroundPatch.overlayColor }
            : {}),
          ...(typeof patch.backgroundPatch.overlayOpacity === 'number'
            ? { overlayOpacity: patch.backgroundPatch.overlayOpacity }
            : {}),
        }
      : page.background;

    const nextLayers = page.layers.map((layer) => {
      const lp = layerMap.get(layer.id);
      if (!lp) return layer;

      const updated = { ...layer };
      if (!params.preserveLayout) {
        if (typeof lp.x === 'number') updated.x = lp.x;
        if (typeof lp.y === 'number') updated.y = lp.y;
        if (typeof lp.width === 'number') updated.width = lp.width;
        if (typeof lp.height === 'number') updated.height = lp.height;
      }

      if (updated.type === 'text') {
        if (typeof lp.text === 'string') updated.text = lp.text;
        if (typeof lp.fontSize === 'number') updated.fontSize = Math.max(14, Math.min(180, lp.fontSize));
        if (typeof lp.fontWeight === 'number') updated.fontWeight = lp.fontWeight;
        if (typeof lp.fontFamily === 'string') updated.fontFamily = lp.fontFamily;
        if (typeof lp.color === 'string') updated.color = lp.color;
        if (typeof lp.backgroundColor === 'string') updated.backgroundColor = lp.backgroundColor;
        if (typeof lp.lineHeight === 'number') updated.lineHeight = lp.lineHeight;
        if (lp.textAlign === 'left' || lp.textAlign === 'center' || lp.textAlign === 'right') {
          updated.textAlign = lp.textAlign;
        }
      } else if (updated.type === 'shape') {
        if (typeof lp.fill === 'string') updated.fill = lp.fill;
        if (typeof lp.stroke === 'string') updated.stroke = lp.stroke;
      } else if (updated.type === 'logo') {
        if (typeof lp.color === 'string') updated.color = lp.color;
        if (typeof lp.text === 'string') updated.brandText = lp.text;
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
    summary: parsed.summary || '요청하신 스타일과 내용 수정이 적용되었습니다.',
  };
}

export async function generateCaptionContent(params: {
  projectTitle: string;
  pages: CardPage[];
  tone: string;
  focus?: 'all' | 'description' | 'hashtags' | 'headline' | 'cta' | 'rewrite';
}): Promise<CardCaption> {
  const ai = getAiClient();
  const slideSummaries = params.pages
    .map((p, idx) => {
      const texts = p.layers
        .filter((l) => l.type === 'text')
        .map((l) => (l.type === 'text' ? l.text : ''))
        .join(' / ');
      return `[${idx + 1}장] ${texts}`;
    })
    .join('\n');

  const prompt = `다음 카드뉴스 내용을 분석하여 인스타그램/스레드용 SNS 게시물 캡션을 작성해 주세요.

- 프로젝트 제목: ${params.projectTitle}
- 요청 문체(Tone): ${params.tone}
- 생성 범위: ${params.focus ?? 'all'}

카드뉴스 전체 텍스트:
${slideSummaries.slice(0, 6000)}

JSON 형식으로 응답하세요:
- headline: 피드 첫 줄에 시선을 끄는 대표 제목
- description: 문단을 잘 나눈 인스타그램 본문 설명 (이모지는 절제하여 프로페셔널하게)
- cta: 댓글/저장/공유를 유도하는 마무리 CTA
- hashtags: 검색 최적화된 해시태그 배열 (# 포함, 8~12개)
- tone: 적용된 문체 이름`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          description: { type: Type.STRING },
          cta: { type: Type.STRING },
          hashtags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          tone: { type: Type.STRING },
        },
        required: ['headline', 'description', 'cta', 'hashtags', 'tone'],
      },
    },
  });

  updateEngineRuntimeStatus('gemini', 'connected', '정상 연결됨 (gemini-3.1-flash-lite)');
  return JSON.parse(response.text || '{}') as CardCaption;
}

export async function geminiSummarizeContent(params: {
  text: string;
  language: string;
  maxPoints?: number;
}): Promise<{
  summary: string;
  keyPoints: string[];
  suggestedTitle: string;
  engineUsed: string;
}> {
  const ai = getAiClient();
  const count = Math.min(Math.max(params.maxPoints ?? 5, 3), 8);
  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite',
    contents: `다음 원고를 분석하여 카드뉴스 제작에 최적화된 핵심 요약을 ${params.language}로 작성하세요.\n\n원고:\n${params.text.slice(0, 10000)}\n\n${count}개 내외의 핵심 포인트와 표지 제목을 JSON으로 반환하세요.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestedTitle: { type: Type.STRING },
          summary: { type: Type.STRING },
          keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['suggestedTitle', 'summary', 'keyPoints'],
      },
    },
  });
  updateEngineRuntimeStatus('gemini', 'connected', '정상 연결됨 (gemini-3.1-flash-lite)');
  const parsed = JSON.parse(response.text || '{}') as {
    suggestedTitle?: string;
    summary?: string;
    keyPoints?: string[];
  };
  return {
    suggestedTitle: parsed.suggestedTitle || '핵심 요약',
    summary: parsed.summary || '',
    keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
    engineUsed: 'gemini:gemini-3.1-flash-lite',
  };
}

export async function geminiImproveTitles(params: {
  projectTitle: string;
  slides: { index: number; role: string; title: string; description?: string }[];
  style?: string;
}): Promise<{
  projectTitle: string;
  improvedTitles: { index: number; title: string; keyPoint?: string }[];
  engineUsed: string;
}> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `기존 카드뉴스 제목들을 더 클릭하고 저장하고 싶게 개선해 주세요.\n요청 스타일: ${params.style || '간결하고 임팩트 있는 에디토리얼 훅'}\n프로젝트 제목: ${params.projectTitle}\n슬라이드:\n${JSON.stringify(params.slides)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          projectTitle: { type: Type.STRING },
          improvedTitles: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                index: { type: Type.INTEGER },
                title: { type: Type.STRING },
                keyPoint: { type: Type.STRING },
              },
              required: ['index', 'title'],
            },
          },
        },
        required: ['projectTitle', 'improvedTitles'],
      },
    },
  });
  updateEngineRuntimeStatus('gemini', 'connected', '정상 연결됨 (gemini-4-hydrogen)');
  const parsed = JSON.parse(response.text || '{}') as {
    projectTitle?: string;
    improvedTitles?: { index: number; title: string; keyPoint?: string }[];
  };
  return {
    projectTitle: parsed.projectTitle || params.projectTitle,
    improvedTitles: Array.isArray(parsed.improvedTitles) ? parsed.improvedTitles : [],
    engineUsed: 'gemini:gemini-4-hydrogen',
  };
}

export async function generateCustomTemplate(params: {
  prompt: string;
  category: CardTemplate['category'];
  defaultRatio: AspectRatio;
}): Promise<CardTemplate> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `당신은 카드뉴스 디자인 시스템 디렉터입니다. 아래 요청에 맞는 독창적인 카드뉴스 템플릿 디자인 토큰을 JSON으로 생성하세요.
- 요청: ${params.prompt}
- 카테고리: ${params.category}
- 사용 가능한 layoutStyle: editorial_minimal, monochrome_line, obsidian_gold, luxury_dark, breaking_news, headline_tape, economy_grid, chart_focus, notebook_study, edu_chalkboard, tech_bento, terminal_dark, biz_executive, corporate_blue, growth_warm, morning_journal, travel_poster, cinema_frame, food_menu, bistro_serif, magazine_cover, swiss_split, infographic_stat, pastel_card
- 사용 가능한 titleFont / bodyFont: "Noto Sans KR", sans-serif / "IBM Plex Sans KR", sans-serif / "Noto Serif KR", serif / "Gowun Batang", serif / "Black Han Sans", sans-serif / "Plus Jakarta Sans", "Noto Sans KR", sans-serif`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          layoutStyle: { type: Type.STRING },
          bg: { type: Type.STRING },
          surface: { type: Type.STRING },
          text: { type: Type.STRING },
          muted: { type: Type.STRING },
          accent: { type: Type.STRING },
          gradient: { type: Type.STRING },
          titleFont: { type: Type.STRING },
          bodyFont: { type: Type.STRING },
        },
        required: [
          'name',
          'description',
          'layoutStyle',
          'bg',
          'surface',
          'text',
          'muted',
          'accent',
          'titleFont',
          'bodyFont',
        ],
      },
    },
  });

  const data = JSON.parse(response.text || '{}');
  return {
    id: `tpl-custom-${Date.now()}`,
    name: data.name || 'AI 커스텀 템플릿',
    category: params.category,
    description: data.description || params.prompt,
    supportedRatios: ['4:5', '1:1', '3:4', '9:16', '16:9'],
    defaultRatio: params.defaultRatio,
    layoutStyle: data.layoutStyle || 'editorial_minimal',
    palette: {
      bg: data.bg || '#FFFFFF',
      surface: data.surface || '#F8FAFC',
      text: data.text || '#111827',
      muted: data.muted || '#6B7280',
      accent: data.accent || '#7C3AED',
      ...(data.gradient ? { gradient: data.gradient } : {}),
    },
    typography: {
      titleFont: data.titleFont || '"Noto Sans KR", sans-serif',
      bodyFont: data.bodyFont || '"Noto Sans KR", sans-serif',
    },
    isCustom: true,
  };
}

export async function generateOrEditCardImage(params: {
  prompt: string;
  aspectRatio?: AspectRatio;
  sourceImageBase64?: string;
  sourceMimeType?: string;
}): Promise<{ imageDataUrl: string; caption?: string }> {
  const ai = getAiClient();

  const ratioMap: Record<AspectRatio, '1:1' | '3:4' | '4:3' | '9:16' | '16:9'> = {
    '1:1': '1:1',
    '3:4': '3:4',
    '4:5': '3:4',
    '9:16': '9:16',
    '16:9': '16:9',
  };

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
  if (params.sourceImageBase64) {
    parts.push({
      inlineData: {
        data: params.sourceImageBase64,
        mimeType: params.sourceMimeType || 'image/png',
      },
    });
  }
  parts.push({ text: params.prompt });

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite-image',
    contents: { parts },
    config: {
      imageConfig: {
        aspectRatio: ratioMap[params.aspectRatio ?? '4:5'] ?? '3:4',
      },
    },
  });

  let imageDataUrl = '';
  let caption = '';
  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
    } else if (part.text) {
      caption += part.text;
    }
  }

  if (!imageDataUrl) {
    throw new Error('이미지 생성 모델에서 이미지 데이터를 반환하지 않았습니다.');
  }

  return { imageDataUrl, caption };
}

export async function animateImageIntoVideo(params: {
  imageBase64: string;
  mimeType: string;
  motionPrompt: string;
  aspectRatio: '16:9' | '9:16';
}): Promise<{ videoDataUrl: string }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input: [
        {
          type: 'image',
          mime_type: params.mimeType || 'image/png',
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: params.motionPrompt || 'Subtle cinematic camera motion bringing this editorial scene to life.',
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: params.aspectRatio,
      },
    },
    { timeout: 300000 },
  );

  const videoPart = interaction.output_video;
  if (videoPart?.data) {
    const mime = videoPart.mime_type || 'video/mp4';
    return { videoDataUrl: `data:${mime};base64,${videoPart.data}` };
  }
  if (videoPart?.uri) {
    return { videoDataUrl: videoPart.uri };
  }
  throw new Error('영상 생성 모델(gemini-omni-1.2-flash)이 비디오 출력을 반환하지 않았습니다.');
}
