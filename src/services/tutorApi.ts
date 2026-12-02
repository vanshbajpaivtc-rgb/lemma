import type {
  StartSessionRequest,
  StartSessionResponse,
  TutorReplyRequest,
  TutorReplyResponse,
} from '../types/tutor';

async function handleResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: { error?: string } & T;
  try {
    data = JSON.parse(text) as { error?: string } & T;
  } catch {
    throw new Error(res.ok ? 'Invalid response from server.' : `Server error (${res.status}).`);
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}.`);
  }

  return data;
}

export async function requestStartSession(
  payload: StartSessionRequest
): Promise<StartSessionResponse> {
  const res = await fetch('/api/tutor/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<StartSessionResponse>(res);
}

export async function requestTutorReply(
  payload: TutorReplyRequest
): Promise<TutorReplyResponse> {
  const res = await fetch('/api/tutor/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse<TutorReplyResponse>(res);
}
