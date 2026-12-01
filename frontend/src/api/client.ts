import type { AuthResponse } from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const ERROR_MESSAGES = {
  generic: 'Não foi possível concluir a ação. Tente novamente.',
  offline: 'Sem conexão com o servidor. Verifique sua rede e tente novamente.',
  tooManyRequests: 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.',
  serverError: 'O servidor encontrou um erro. Tente novamente em instantes.',
};

type SessionListener = (session: AuthResponse | null) => void;

let accessToken: string | null = null;
let refreshInFlight: Promise<AuthResponse | null> | null = null;
let notifySessionChange: SessionListener = () => {};

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function subscribeSession(listener: SessionListener): void {
  notifySessionChange = listener;
}

async function readServerMessage(response: Response): Promise<string | null> {
  const body = (await response.json().catch(() => null)) as { message?: string | string[] } | null;
  if (!body?.message) return null;
  return Array.isArray(body.message) ? body.message.join(' ') : body.message;
}

async function toApiError(response: Response): Promise<ApiError> {
  const { status } = response;
  if (status === 429) return new ApiError(status, ERROR_MESSAGES.tooManyRequests);
  if (status >= 500 && status !== 503) return new ApiError(status, ERROR_MESSAGES.serverError);
  return new ApiError(status, (await readServerMessage(response)) ?? ERROR_MESSAGES.generic);
}

async function requestNewSession(): Promise<AuthResponse | null> {
  const response = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
  const session = response.ok ? ((await response.json()) as AuthResponse) : null;
  setAccessToken(session?.accessToken ?? null);
  notifySessionChange(session);
  return session;
}

export function refreshSession(): Promise<AuthResponse | null> {
  refreshInFlight ??= requestNewSession()
    .catch(() => null)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

function buildHeaders(init: RequestInit): Headers {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  return headers;
}

export async function api<T>(path: string, init: RequestInit = {}, retryOn401 = true): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: buildHeaders(init),
    credentials: 'include',
  }).catch(() => {
    throw new ApiError(0, ERROR_MESSAGES.offline);
  });

  const canRefresh = retryOn401 && !path.startsWith('/auth/');
  if (response.status === 401 && canRefresh && (await refreshSession())) {
    return api<T>(path, init, false);
  }
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const json = (body: unknown): RequestInit['body'] => JSON.stringify(body);
