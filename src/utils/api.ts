export class ProxyAuthError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = 'ProxyAuthError';
    this.status = status;
  }
}

function notifyProxyAuthRequired(message: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('cardnews:proxy-auth-required', { detail: message }),
    );
  }
}

export async function safeFetchJson<T = unknown>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(input, {
    ...init,
    credentials: init?.credentials ?? 'include',
  });
  const contentType = res.headers.get('content-type') || '';
  const rawText = await res.text();

  let parsed: unknown = null;
  if (rawText) {
    const trimmed = rawText.trim();
    if (
      contentType.includes('application/json') ||
      trimmed.startsWith('{') ||
      trimmed.startsWith('[')
    ) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }
  }

  const trimmed = rawText.trim();
  const isHtml = trimmed.startsWith('<');
  const isCookieCheck =
    (res.redirected && res.url.includes('__cookie_check')) ||
    (isHtml && rawText.includes('Cookie check'));

  if (isCookieCheck || (isHtml && (res.status === 401 || res.status === 403))) {
    const proxyMsg = `미리보기 창 세션 인증이 만료되었거나 브라우저에서 서드파티 쿠키가 차단되었습니다 (HTTP ${res.status}). 상단의 [새로고침] 또는 [새 탭에서 열기]를 이용해 주세요.`;
    notifyProxyAuthRequired(proxyMsg);
    throw new ProxyAuthError(proxyMsg, res.status || 403);
  }

  if (!res.ok) {
    let htmlMsg = '';
    if (isHtml) {
      if (res.status >= 500) {
        htmlMsg = `서버가 재시작 중이거나 일시적인 오류가 발생했습니다 (HTTP ${res.status}). 잠시 후 새로고침하고 다시 시도해 주세요.`;
      } else {
        htmlMsg = `서버에서 예상치 못한 HTML 응답(HTTP ${res.status})을 반환했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요.`;
      }
    }
    const errMsg =
      (parsed as { error?: string; message?: string } | null)?.error ||
      (parsed as { error?: string; message?: string } | null)?.message ||
      (isHtml ? htmlMsg : rawText || `요청 처리에 실패했습니다 (HTTP ${res.status}).`);
    throw new Error(errMsg);
  }

  if (parsed === null) {
    if (isHtml) {
      const msg =
        '서버에서 JSON 대신 HTML 페이지를 반환했습니다. 서버가 재시작 중이거나 인증 페이지 응답일 수 있으니 페이지를 새로고침해 주세요.';
      notifyProxyAuthRequired(msg);
      throw new Error(msg);
    }
    throw new Error('서버 응답을 해석할 수 없습니다.');
  }

  return parsed as T;
}
