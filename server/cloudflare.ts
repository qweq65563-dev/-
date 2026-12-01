import { updateEngineRuntimeStatus } from './engineStatus';

export const FLUX_MODEL_ID = '@cf/black-forest-labs/flux-1-schnell';

export type CloudflareErrorType =
  | 'missing_env'
  | 'validation_error'
  | 'auth_error'
  | 'quota_exceeded'
  | 'api_error';

export class CloudflareApiError extends Error {
  statusCode: number;
  errorType: CloudflareErrorType;

  constructor(message: string, statusCode: number, errorType: CloudflareErrorType) {
    super(message);
    this.name = 'CloudflareApiError';
    this.statusCode = statusCode;
    this.errorType = errorType;
  }
}

function sanitizeMessage(raw: string, accountId?: string, apiToken?: string): string {
  let clean = raw;
  if (accountId && accountId.length >= 6) {
    clean = clean.split(accountId).join('[REDACTED]');
  }
  if (apiToken && apiToken.length >= 6) {
    clean = clean.split(apiToken).join('[REDACTED]');
  }
  return clean.slice(0, 260);
}

export function validateImagePrompt(prompt: unknown): string {
  if (typeof prompt !== 'string') {
    throw new CloudflareApiError(
      '이미지 프롬프트는 문자열 형식이어야 합니다.',
      400,
      'validation_error',
    );
  }
  const cleaned = prompt.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 2) {
    throw new CloudflareApiError(
      '이미지 프롬프트를 2자 이상 구체적으로 입력해 주세요.',
      400,
      'validation_error',
    );
  }
  if (cleaned.length > 1000) {
    throw new CloudflareApiError(
      '이미지 프롬프트는 1,000자 이하로 입력해 주세요.',
      400,
      'validation_error',
    );
  }
  return cleaned;
}

function getCloudflareCredentials(): { accountId: string; apiToken: string } {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    updateEngineRuntimeStatus(
      'cloudflare',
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

/**
 * Verifies Cloudflare Workers AI token & FLUX.1 Schnell availability
 * without consuming image generation Neurons.
 */
export async function pingCloudflareFlux(): Promise<{
  ok: boolean;
  model: string;
  message: string;
}> {
  const { accountId, apiToken } = getCloudflareCredentials();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);

  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/models/search?search=flux-1-schnell`;
    const resp = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiToken}`,
      },
    });

    const text = await resp.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    if (!resp.ok || json?.success === false) {
      const rawMsg =
        json?.errors?.[0]?.message ||
        `Cloudflare Workers AI 인증 오류 (HTTP ${resp.status})`;
      const safeMsg = sanitizeMessage(rawMsg, accountId, apiToken);
      const isQuota =
        resp.status === 429 ||
        safeMsg.toLowerCase().includes('limit') ||
        safeMsg.toLowerCase().includes('quota');
      const isAuth = resp.status === 401 || resp.status === 403;

      updateEngineRuntimeStatus('cloudflare', isQuota ? 'quota_exceeded' : 'error', safeMsg);
      throw new CloudflareApiError(
        safeMsg,
        resp.status || 502,
        isQuota ? 'quota_exceeded' : isAuth ? 'auth_error' : 'api_error',
      );
    }

    updateEngineRuntimeStatus(
      'cloudflare',
      'connected',
      `정상 연결됨 (${FLUX_MODEL_ID})`,
    );
    return {
      ok: true,
      model: FLUX_MODEL_ID,
      message: `Cloudflare Workers AI 연결 정상 (${FLUX_MODEL_ID})`,
    };
  } finally {
    clearTimeout(timer);
  }
}

function detectImageDataUrl(base64OrDataUrl: string): string {
  if (base64OrDataUrl.startsWith('data:image/')) {
    return base64OrDataUrl;
  }
  const trimmed = base64OrDataUrl.trim();
  const mime = trimmed.startsWith('iVBOR')
    ? 'image/png'
    : trimmed.startsWith('UklGR')
      ? 'image/webp'
      : 'image/jpeg';
  return `data:${mime};base64,${trimmed}`;
}

/**
 * Generates pure photography, illustration, or graphic backgrounds via Cloudflare Workers AI FLUX.1 Schnell.
 * Strictly forbids rendered text inside the image so Korean typography stays crisp in HTML/SVG layers.
 */
export async function generateFluxImage(params: {
  prompt: string;
  steps?: number;
  styleHint?: string;
}): Promise<{ imageDataUrl: string; model: string }> {
  const validatedPrompt = validateImagePrompt(params.prompt);
  const { accountId, apiToken } = getCloudflareCredentials();

  // Safeguard free tier: clamp steps between 1 and 4
  const safeSteps = Math.min(Math.max(Math.round(Number(params.steps) || 4), 1), 4);
  const basePrompt = validatedPrompt.slice(0, 820);
  const cleanHint =
    typeof params.styleHint === 'string'
      ? params.styleHint.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 140)
      : '';
  const noTextSuffix =
    'clean editorial photography, illustration, or atmospheric graphic background, high visual aesthetic, strictly no text, no letters, no Korean Hangul, no words, no numbers, no typography, no watermark, no UI overlay';

  const finalPrompt = cleanHint
    ? `${basePrompt}, ${cleanHint}, ${noTextSuffix}`
    : `${basePrompt}, ${noTextSuffix}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55_000);

  try {
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${FLUX_MODEL_ID}`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: finalPrompt,
        steps: safeSteps,
      }),
    });

    const contentType = resp.headers.get('content-type') || '';

    if (!resp.ok) {
      const errText = await resp.text();
      let errJson: any = null;
      try {
        errJson = JSON.parse(errText);
      } catch {
        errJson = null;
      }
      const rawMsg =
        errJson?.errors?.[0]?.message ||
        errText ||
        `Cloudflare FLUX 생성 오류 (HTTP ${resp.status})`;
      const safeMsg = sanitizeMessage(rawMsg, accountId, apiToken);
      const lower = safeMsg.toLowerCase();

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
        const quotaMsg = `Cloudflare Workers AI 사용량 제한에 도달했습니다 (${safeMsg}). 무료 사용량 보호를 위해 자동 과금되지 않으며, 잠시 후 다시 시도해 주세요.`;
        updateEngineRuntimeStatus('cloudflare', 'quota_exceeded', quotaMsg);
        throw new CloudflareApiError(quotaMsg, 429, 'quota_exceeded');
      }
      if (isAuth) {
        const authMsg =
          'Cloudflare API Token 인증 또는 권한 오류입니다. Settings > Secrets의 CLOUDFLARE_ACCOUNT_ID와 CLOUDFLARE_API_TOKEN 권한을 확인해 주세요.';
        updateEngineRuntimeStatus('cloudflare', 'error', authMsg);
        throw new CloudflareApiError(authMsg, resp.status, 'auth_error');
      }

      const apiMsg = `Cloudflare 이미지 생성 API 오류 (HTTP ${resp.status}): ${safeMsg}`;
      updateEngineRuntimeStatus('cloudflare', 'error', apiMsg);
      throw new CloudflareApiError(apiMsg, resp.status || 502, 'api_error');
    }

    // Handle direct binary image response if Cloudflare returns image/*
    if (contentType.startsWith('image/')) {
      const arrayBuf = await resp.arrayBuffer();
      const b64 = Buffer.from(arrayBuf).toString('base64');
      updateEngineRuntimeStatus('cloudflare', 'connected', `정상 연결됨 (${FLUX_MODEL_ID})`);
      return {
        imageDataUrl: `data:${contentType.split(';')[0]};base64,${b64}`,
        model: FLUX_MODEL_ID,
      };
    }

    // Standard Cloudflare Workers AI JSON response: { result: { image: "<base64>" }, success: true }
    const data = (await resp.json()) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: { image?: string };
    };

    if (data?.success === false) {
      const rawMsg = data.errors?.[0]?.message || 'Cloudflare FLUX 이미지 생성에 실패했습니다.';
      const safeMsg = sanitizeMessage(rawMsg, accountId, apiToken);
      updateEngineRuntimeStatus('cloudflare', 'error', safeMsg);
      throw new CloudflareApiError(safeMsg, 502, 'api_error');
    }

    const base64Image = data?.result?.image;
    if (!base64Image || typeof base64Image !== 'string') {
      throw new CloudflareApiError(
        'FLUX.1 Schnell 모델이 이미지 데이터를 반환하지 않았습니다.',
        502,
        'api_error',
      );
    }

    updateEngineRuntimeStatus('cloudflare', 'connected', `정상 연결됨 (${FLUX_MODEL_ID})`);
    return {
      imageDataUrl: detectImageDataUrl(base64Image),
      model: FLUX_MODEL_ID,
    };
  } catch (err) {
    if (err instanceof CloudflareApiError) {
      throw err;
    }
    const rawMsg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Cloudflare 이미지 생성 요청 시간이 초과되었습니다. 다시 시도해 주세요.'
        : err instanceof Error
          ? err.message
          : 'Cloudflare 이미지 생성 요청 중 네트워크 오류가 발생했습니다.';
    const safeMsg = sanitizeMessage(rawMsg, accountId, apiToken);
    updateEngineRuntimeStatus('cloudflare', 'error', safeMsg);
    throw new CloudflareApiError(safeMsg, 502, 'api_error');
  } finally {
    clearTimeout(timer);
  }
}
