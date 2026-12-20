/**
 * API Configuration — Django backend
 *
 * - **Local:** uses NEXT_PUBLIC_API_URL or http://127.0.0.1:8000/api (direct to Django).
 * - **Production (Vercel etc.):** browser calls same-origin `/api/backend/...` → Route Handler
 *   proxies to Railway. Server needs BACKEND_API_BASE_URL or NEXT_PUBLIC_API_URL ending in `/api`.
 *   This avoids stale `NEXT_PUBLIC_*` in the client bundle causing HTML/JSON errors.
 */
function apiBase(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '[::1]';
    if (!isLocal) {
      return `${window.location.origin}/api/backend`;
    }
  }
  return (
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api'
  ).replace(/\/+$/, '');
}

/**
 * Django serves media at `/media/...` on the backend origin (not under `/api/`).
 *
 * - **Production (Vercel):** same-origin `/api/backend-media/...` proxies server-side so ngrok free
 *   HTML interstitial does not break `<img src>` (uses ngrok-skip-browser-warning like `/api/backend`).
 * - **Local dev:** direct `http://127.0.0.1:8000/media/...`.
 */
export function mediaFileUrl(relativePath: string): string {
  const p = relativePath.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '[::1]';
    if (!isLocal) {
      return `${window.location.origin}/api/backend-media/${p}`;
    }
  }
  const apiRoot = (
    process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api'
  ).replace(/\/+$/, '');
  const origin = apiRoot.endsWith('/api')
    ? apiRoot.slice(0, -4)
    : apiRoot.replace(/\/api\/?$/, '');
  return `${origin}/media/${p}`;
}

function parseApiJson<T>(text: string): T {
  const trimmed = text.trim();
  if (trimmed.startsWith('<')) {
    throw new Error(
      'Server returned HTML instead of JSON. On Vercel: set BACKEND_API_BASE_URL and NEXT_PUBLIC_API_URL to your API base ending in /api (e.g. ngrok https://xxx.ngrok-free.dev/api), save, Redeploy. Ngrok free sometimes serves an HTML warning unless the proxy skips it (latest frontend includes this). Check Vercel Function logs for /api/backend.'
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Invalid response from server (not JSON).');
  }
}

/**
 * Get stored authentication token from localStorage
 */
export function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('access_token');
  }
  return null;
}

/**
 * Store authentication token in localStorage
 */
export function setAuthToken(token: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('access_token', token);
  }
}

/**
 * Remove authentication token from localStorage
 */
export function removeAuthToken(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('access_token');
  }
}

/**
 * Make authenticated API request
 */
async function apiRequest(
  endpoint: string,
  options: RequestInit = {},
  base: string = apiBase()
): Promise<Response> {
  const token = getAuthToken();

  const headers = new Headers(options.headers ?? undefined);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (base !== apiBase()) {
    // direct-to-backend calls (bypassing the Next.js proxy) may hit an ngrok free tunnel
    headers.set('ngrok-skip-browser-warning', 'true');
  }

  const response = await fetch(`${base}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    // Token expired or invalid, redirect to login
    removeAuthToken();
    if (typeof window !== 'undefined') {
      window.location.href = '/auth/signin';
    }
    throw new Error('Your session has expired. Please sign in again.');
  }

  return response;
}

/**
 * Uploads (image/video) can bypass the Next.js proxy, whose host (e.g. Vercel) caps request
 * bodies at ~4.5 MB. Set NEXT_PUBLIC_DIRECT_UPLOAD=true and NEXT_PUBLIC_API_URL to the public
 * backend URL (ending in /api), and allow the frontend origin in the backend CORS settings.
 */
const PROXY_BODY_LIMIT = 4 * 1024 * 1024;

function uploadBase(): string {
  const direct = process.env.NEXT_PUBLIC_DIRECT_UPLOAD === 'true' && process.env.NEXT_PUBLIC_API_URL;
  return direct ? process.env.NEXT_PUBLIC_API_URL!.replace(/\/+$/, '') : apiBase();
}

function assertUploadSize(file: File) {
  const base = uploadBase();
  const viaProxy = typeof window !== 'undefined' && base.startsWith(`${window.location.origin}/api/backend`);
  if (viaProxy && file.size > PROXY_BODY_LIMIT) {
    throw new Error(
      `This file is ${(file.size / 1024 / 1024).toFixed(1)} MB, but this deployment only accepts uploads up to 4 MB. Please use a smaller file.`
    );
  }
}

/**
 * API Functions
 */

// Authentication
export async function login(username: string, password: string) {
  const response = await fetch(`${apiBase()}/auth/login/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  const text = await response.text();
  const data = parseApiJson<{ access?: string; detail?: string | string[] }>(text);

  if (!response.ok) {
    const d = data.detail;
    const msg =
      typeof d === 'string'
        ? d
        : Array.isArray(d)
          ? String(d[0])
          : 'Login failed';
    throw new Error(msg);
  }

  if (!data.access) {
    throw new Error('Login succeeded but no access token in response.');
  }
  setAuthToken(data.access);
  return data;
}

export async function register(username: string, email: string, password: string) {
  const response = await fetch(`${apiBase()}/auth/register/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, email, password }),
  });

  const text = await response.text();
  const err = parseApiJson<
    Record<string, unknown> & {
      error?: string;
      username?: string | string[];
    }
  >(text);

  if (!response.ok) {
    const msg =
      err.error ||
      (err.username &&
        (Array.isArray(err.username) ? err.username[0] : err.username)) ||
      'Registration failed';
    throw new Error(String(msg));
  }

  return err;
}

// Image Analysis
export async function analyzeImage(imageFile: File) {
  const formData = new FormData();
  formData.append('image', imageFile);

  assertUploadSize(imageFile);
  const response = await apiRequest('/analysis/image/', { method: 'POST', body: formData }, uploadBase());

  if (!response.ok) {
    throw new Error(await errorMessage(response, 'Image analysis failed'));
  }

  return await response.json();
}

// Text analysis — POST JSON; backend returns { result: { id, verdict, ... }, ... }
export async function analyzeText(text: string) {
  const response = await apiRequest('/analysis/text/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    throw new Error(await errorMessage(response, 'Text analysis failed'));
  }

  return await response.json();
}

// Get analysis result by ID
export async function getAnalysisResult(id: string) {
  const response = await apiRequest(`/analysis/results/${id}/`);
  
  if (!response.ok) {
    throw new Error(
      response.status === 404 ? 'This analysis does not exist or belongs to another account.' : await errorMessage(response, 'Failed to fetch analysis result')
    );
  }

  const data = await response.json();
  // Return in the format expected by the results page
  return { result: data };
}

/** One row from GET /analysis/results/ (DRF paginated list item). */
export type AnalysisResultRow = {
  id: number;
  file_type: string;
  file_path: string;
  metadata?: { file_name?: string; text_content?: string };
  verdict: string;
  confidence: number;
  created_at: string;
  updated_at?: string;
};

type PaginatedResults<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

// Get user's analysis history (first page only — see getAllAnalysisResults)
export async function getAnalysisHistory() {
  const response = await apiRequest('/analysis/results/');

  if (!response.ok) {
    throw new Error('Failed to fetch analysis history');
  }

  return await response.json();
}

const MAX_ANALYSIS_PAGES = 200;

/** Fetch all pages of analysis results for the current user (dashboard stats). */
export async function getAllAnalysisResults(): Promise<AnalysisResultRow[]> {
  const all: AnalysisResultRow[] = [];
  let page = 1;
  for (;;) {
    if (page > MAX_ANALYSIS_PAGES) break;
    const response = await apiRequest(`/analysis/results/?page=${page}`);
    if (!response.ok) {
      throw new Error('Failed to fetch analysis history');
    }
    const data = (await response.json()) as
      | PaginatedResults<AnalysisResultRow>
      | AnalysisResultRow[];
    if (Array.isArray(data)) {
      return data;
    }
    const batch = data.results ?? [];
    all.push(...batch);
    if (!data.next || batch.length === 0) break;
    page += 1;
  }
  return all;
}

// Get current user profile
export async function getUserProfile() {
  const response = await apiRequest('/auth/profile/');
  
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'Failed to fetch user profile'));
  }

  return await response.json();
}

// Video Analysis
export async function analyzeVideo(videoFile: File) {
  const formData = new FormData();
  formData.append('video', videoFile);

  assertUploadSize(videoFile);
  const response = await apiRequest('/analysis/video/', { method: 'POST', body: formData }, uploadBase());

  if (!response.ok) {
    throw new Error(await errorMessage(response, 'Video analysis failed'));
  }

  return await response.json();
}


/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

/** Turn a DRF error body into one readable message ("title: Ensure this field…"). */
async function errorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as Record<string, unknown>;
    if (typeof body.error === 'string') return body.error;
    if (typeof body.detail === 'string') return body.detail;
    for (const [field, val] of Object.entries(body)) {
      const first = Array.isArray(val) ? val[0] : val;
      if (typeof first === 'string') {
        return field === 'non_field_errors' ? first : `${field.replace(/_/g, ' ')}: ${first}`;
      }
    }
  } catch {
    /* not JSON */
  }
  if (response.status === 413) return 'The upload is too large for the server.';
  return `${fallback} (HTTP ${response.status})`;
}

function qs(params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '' && v !== 'all') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

/* ------------------------------------------------------------------ */
/* Forum                                                               */
/* ------------------------------------------------------------------ */

export type ForumCategory = 'general' | 'detection' | 'research' | 'support' | 'news';

export type ForumThread = {
  id: number;
  title: string;
  content: string;
  category: ForumCategory;
  author: string;
  post_count: number;
  view_count: number;
  is_pinned: boolean;
  is_locked: boolean;
  last_activity: string | null;
  created_at: string;
  is_mine: boolean;
};

export type ForumPost = {
  id: number;
  content: string;
  author: string;
  created_at: string;
  is_mine: boolean;
};

export async function listThreads(params: {
  category?: string;
  search?: string;
  sort?: 'active' | 'new' | 'popular';
  page?: number;
} = {}): Promise<Paginated<ForumThread>> {
  const res = await apiRequest(`/forum/threads/${qs(params)}`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not load threads'));
  return res.json();
}

export async function getThread(id: string | number): Promise<ForumThread> {
  const res = await apiRequest(`/forum/threads/${id}/`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not load thread'));
  return res.json();
}

export async function createThread(input: { title: string; content: string; category: ForumCategory }): Promise<ForumThread> {
  const res = await apiRequest('/forum/threads/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not create thread'));
  return res.json();
}

export async function deleteThread(id: number): Promise<void> {
  const res = await apiRequest(`/forum/threads/${id}/`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not delete thread'));
}

export async function listPosts(threadId: string | number): Promise<ForumPost[]> {
  const res = await apiRequest(`/forum/threads/${threadId}/posts/`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not load replies'));
  return res.json();
}

export async function createPost(threadId: string | number, content: string): Promise<ForumPost> {
  const res = await apiRequest(`/forum/threads/${threadId}/posts/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not post reply'));
  return res.json();
}

export async function deletePost(id: number): Promise<void> {
  const res = await apiRequest(`/forum/posts/${id}/`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not delete reply'));
}

/* ------------------------------------------------------------------ */
/* Archive                                                             */
/* ------------------------------------------------------------------ */

export type ArchiveCategory = 'political' | 'celebrity' | 'news' | 'entertainment' | 'other';

export type ArchiveEntry = {
  id: number;
  title: string;
  description: string;
  category: ArchiveCategory;
  file_path: string;
  file_type: 'image' | 'video' | 'text' | null;
  verdict: 'real' | 'fake' | 'uncertain' | null;
  confidence: number | null;
  heatmap_path: string | null;
  text_excerpt: string | null;
  submitted_by: string;
  approved: boolean;
  created_at: string;
};

export async function listArchive(params: {
  category?: string;
  verdict?: string;
  file_type?: string;
  search?: string;
  page?: number;
} = {}): Promise<Paginated<ArchiveEntry>> {
  const res = await apiRequest(`/archive/entries/${qs(params)}`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not load the archive'));
  return res.json();
}

export async function listMyArchive(): Promise<ArchiveEntry[]> {
  const res = await apiRequest('/archive/mine/');
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not load your submissions'));
  return res.json();
}

export async function submitToArchive(input: {
  analysis_id: number | string;
  title: string;
  description: string;
  category: ArchiveCategory;
}): Promise<ArchiveEntry> {
  const res = await apiRequest('/archive/submit/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not submit to the archive'));
  return res.json();
}
