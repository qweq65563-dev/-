import { CloudflareApiError, pingCloudflareFlux, generateFluxImage } from './cloudflare';
import {
  cfBulkEditCardNews,
  cfGenerateCaption,
  cfGenerateCardNewsContent,
  cfGeneratePlanOutline,
  cfImproveTitles,
  cfSummarizeContent,
  LLAMA_MODEL_ID,
  pingCloudflareLlama,
} from './cloudflareLlama';
import { getEnginesSnapshot, updateEngineRuntimeStatus } from './engineStatus';
import {
  bulkEditCardNews,
  formatGeminiError,
  geminiImproveTitles,
  geminiSummarizeContent,
  generateCaptionContent,
  generateCardNewsContent,
  generatePlanOutline,
  isQuotaOrBillingOrUnavailableError,
  pingGemini,
} from './gemini';
import {
  groqBulkEditCardNews,
  groqGenerateCaption,
  groqGenerateCardNewsContent,
  groqGeneratePlanOutline,
  groqImproveTitles,
  groqSummarizeContent,
  pingGroq,
} from './groq';
import type { AiPlanOutline, AspectRatio, CardCaption, CardPage } from '../src/types/cardnews';

function hasGroqKey(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function hasCloudflareKey(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim(),
  );
}

export async function testAllEngines() {
  const results = await Promise.allSettled([
    (async () => {
      try {
        await pingGemini();
      } catch (err) {
        formatGeminiError(err);
        throw err;
      }
    })(),
    pingGroq(),
    pingCloudflareFlux(),
    pingCloudflareLlama(),
  ]);

  return {
    engines: getEnginesSnapshot(),
    checks: {
      gemini: results[0].status === 'fulfilled',
      groq: results[1].status === 'fulfilled',
      cloudflare: results[2].status === 'fulfilled',
      cloudflareLlama: results[3].status === 'fulfilled',
    },
  };
}

export async function routePlanOutline(params: {
  topic: string;
  sourceText?: string;
  sourceUrl?: string;
  cardCount: number;
  language: string;
  useWebSearch: boolean;
  useHighThinking: boolean;
  profileTone?: string;
}): Promise<AiPlanOutline & { engineUsed: string; fallbackReason?: string }> {
  let primaryErr: unknown = null;
  if (hasGeminiKey()) {
    try {
      const plan = await generatePlanOutline(params);
      return { ...plan, engineUsed: 'gemini:gemini-4-hydrogen' };
    } catch (err) {
      primaryErr = err;
      if (!isQuotaOrBillingOrUnavailableError(err)) {
        throw err;
      }
    }
  }

  const fallbackReason = primaryErr ? formatGeminiError(primaryErr).message : undefined;

  if (hasGroqKey()) {
    try {
      const fallbackPlan = await groqGeneratePlanOutline({
        topic: params.topic,
        sourceText: params.sourceText,
        sourceUrl: params.sourceUrl,
        cardCount: params.cardCount,
        language: params.language,
        profileTone: params.profileTone,
      });
      return {
        ...fallbackPlan,
        sources: [],
        engineUsed: 'groq-fallback:llama-3.3-70b-versatile',
        fallbackReason,
      };
    } catch (groqErr) {
      if (!hasCloudflareKey()) throw groqErr;
    }
  }

  if (hasCloudflareKey()) {
    const cfPlan = await cfGeneratePlanOutline({
      topic: params.topic,
      sourceText: params.sourceText,
      sourceUrl: params.sourceUrl,
      cardCount: params.cardCount,
      language: params.language,
      profileTone: params.profileTone,
    });
    return {
      ...cfPlan,
      sources: [],
      engineUsed: `cloudflare:${LLAMA_MODEL_ID}`,
      fallbackReason,
    };
  }

  if (primaryErr) throw primaryErr;
  throw new Error('사용 가능한 콘텐츠 기획 AI 엔진이 설정되어 있지 않습니다.');
}

export async function routeGenerateCardNews(params: {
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
}) {
  let primaryErr: unknown = null;
  if (hasGeminiKey()) {
    try {
      const res = await generateCardNewsContent(params);
      return { ...res, engineUsed: 'gemini:gemini-4-hydrogen' };
    } catch (err) {
      primaryErr = err;
      if (!isQuotaOrBillingOrUnavailableError(err)) {
        throw err;
      }
    }
  }

  const fallbackReason = primaryErr ? formatGeminiError(primaryErr).message : undefined;

  if (hasGroqKey()) {
    try {
      const fallbackRes = await groqGenerateCardNewsContent({
        topic: params.topic,
        sourceText: params.sourceText,
        sourceUrl: params.sourceUrl,
        cardCount: params.cardCount,
        language: params.language,
        aspectRatio: params.aspectRatio,
        approvedPlan: params.approvedPlan,
        profileTone: params.profileTone,
      });
      return {
        ...fallbackRes,
        sources: params.approvedPlan?.sources ?? [],
        engineUsed: 'groq-fallback:llama-3.3-70b-versatile',
        fallbackReason,
      };
    } catch (groqErr) {
      if (!hasCloudflareKey()) throw groqErr;
    }
  }

  if (hasCloudflareKey()) {
    const cfRes = await cfGenerateCardNewsContent({
      topic: params.topic,
      sourceText: params.sourceText,
      sourceUrl: params.sourceUrl,
      cardCount: params.cardCount,
      language: params.language,
      aspectRatio: params.aspectRatio,
      approvedPlan: params.approvedPlan,
      profileTone: params.profileTone,
    });
    return {
      ...cfRes,
      sources: params.approvedPlan?.sources ?? [],
      engineUsed: `cloudflare:${LLAMA_MODEL_ID}`,
      fallbackReason,
    };
  }

  if (primaryErr) throw primaryErr;
  throw new Error('사용 가능한 카드뉴스 생성 AI 엔진이 설정되어 있지 않습니다.');
}

export async function routeBulkEdit(params: {
  pages?: CardPage[];
  instruction: string;
  preserveLayout: boolean;
  useHighThinking: boolean;
}) {
  const safeParams = { ...params, pages: Array.isArray(params.pages) ? params.pages : [] };
  let primaryErr: unknown = null;

  if (hasGeminiKey()) {
    try {
      const res = await bulkEditCardNews(safeParams);
      return { ...res, engineUsed: 'gemini:gemini-4-hydrogen' };
    } catch (err) {
      primaryErr = err;
      if (!isQuotaOrBillingOrUnavailableError(err)) {
        throw err;
      }
    }
  }

  const fallbackReason = primaryErr ? formatGeminiError(primaryErr).message : undefined;

  if (hasGroqKey()) {
    try {
      const fallbackRes = await groqBulkEditCardNews({
        pages: safeParams.pages,
        instruction: safeParams.instruction,
        preserveLayout: safeParams.preserveLayout,
      });
      return {
        ...fallbackRes,
        engineUsed: 'groq-fallback:llama-3.3-70b-versatile',
        fallbackReason,
      };
    } catch (groqErr) {
      if (!hasCloudflareKey()) throw groqErr;
    }
  }

  if (hasCloudflareKey()) {
    const cfRes = await cfBulkEditCardNews({
      pages: safeParams.pages,
      instruction: safeParams.instruction,
      preserveLayout: safeParams.preserveLayout,
    });
    return {
      ...cfRes,
      engineUsed: `cloudflare:${LLAMA_MODEL_ID}`,
      fallbackReason,
    };
  }

  if (primaryErr) throw primaryErr;
  throw new Error('사용 가능한 AI 전체 수정 엔진이 설정되어 있지 않습니다.');
}

export async function routeGenerateCaption(params: {
  projectTitle: string;
  pages?: CardPage[];
  tone: string;
  focus?: 'all' | 'description' | 'hashtags' | 'headline' | 'cta' | 'rewrite';
}): Promise<CardCaption & { engineUsed: string }> {
  const safeParams = { ...params, pages: Array.isArray(params.pages) ? params.pages : [] };
  if (hasGroqKey()) {
    try {
      return await groqGenerateCaption(safeParams);
    } catch (err) {
      if (!hasCloudflareKey() && !hasGeminiKey()) throw err;
    }
  }
  if (hasCloudflareKey()) {
    try {
      return await cfGenerateCaption(safeParams);
    } catch (err) {
      if (!hasGeminiKey()) throw err;
    }
  }
  const gem = await generateCaptionContent(safeParams);
  return { ...gem, engineUsed: 'gemini-fallback:gemini-3.1-flash-lite' };
}

export async function routeImproveTitles(params: {
  projectTitle: string;
  slides?: { index: number; role: string; title: string; description?: string }[];
  style?: string;
}) {
  const safeParams = { ...params, slides: Array.isArray(params.slides) ? params.slides : [] };
  if (hasGroqKey()) {
    try {
      return await groqImproveTitles(safeParams);
    } catch (err) {
      if (!hasCloudflareKey() && !hasGeminiKey()) throw err;
    }
  }
  if (hasCloudflareKey()) {
    try {
      return await cfImproveTitles(safeParams);
    } catch (err) {
      if (!hasGeminiKey()) throw err;
    }
  }
  return await geminiImproveTitles(safeParams);
}

export async function routeSummarizeContent(params: {
  text: string;
  language: string;
  maxPoints?: number;
}) {
  if (hasGroqKey()) {
    try {
      return await groqSummarizeContent(params);
    } catch (err) {
      if (!hasCloudflareKey() && !hasGeminiKey()) throw err;
    }
  }
  if (hasCloudflareKey()) {
    try {
      return await cfSummarizeContent(params);
    } catch (err) {
      if (!hasGeminiKey()) throw err;
    }
  }
  return await geminiSummarizeContent(params);
}

export async function routeGenerateFluxImage(params: {
  prompt: string;
  steps?: number;
  styleHint?: string;
}) {
  return await generateFluxImage(params);
}

export function formatUnifiedAiError(error: unknown): {
  status: number;
  message: string;
  errorType?: string;
} {
  if (error instanceof CloudflareApiError) {
    return {
      status: error.statusCode,
      message: error.message,
      errorType: error.errorType,
    };
  }
  const status = (error as { statusCode?: number; status?: number })?.statusCode
    ?? (error as { status?: number })?.status;
  const msg = error instanceof Error ? error.message : String(error);

  if (
    msg.includes('GEMINI_API_KEY') ||
    msg.includes('GROQ_API_KEY') ||
    msg.includes('CLOUDFLARE_') ||
    msg.includes('free tier') ||
    msg.includes('PERMISSION_DENIED')
  ) {
    return formatGeminiError(error);
  }
  if (status === 429) {
    return {
      status: 429,
      message: `${msg} (무료 사용량 한도 보호를 위해 자동 유료 결제는 차단되어 있습니다.)`,
      errorType: 'quota_exceeded',
    };
  }
  if (status && status >= 400 && status < 600) {
    return { status, message: msg, errorType: 'api_error' };
  }
  return formatGeminiError(error);
}

export { getEnginesSnapshot, updateEngineRuntimeStatus };
