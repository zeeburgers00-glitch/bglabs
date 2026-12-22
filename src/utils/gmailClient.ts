export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  body: string;
  unread: boolean;
  labels: string[];
}

export class GmailAuthError extends Error {
  constructor(message = 'Gmail session expired. Please reconnect Gmail.') {
    super(message);
    this.name = 'GmailAuthError';
  }
}

function getHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  name: string,
): string {
  const found = headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return found?.value?.trim() || '';
}

function decodeBase64Url(input: string): string {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 ? '='.repeat(4 - (normalized.length % 4)) : '';
    const bin = atob(normalized + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
}

function extractBodyText(payload: GmailPayloadPart | undefined): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data).trim();
      }
    }
    for (const part of payload.parts) {
      const nested = extractBodyText(part);
      if (nested) return nested;
    }
  }
  if (payload.body?.data) {
    const raw = decodeBase64Url(payload.body.data);
    return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return '';
}

async function gmailFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new GmailAuthError();
  }
  return res;
}

export async function listGmailMessages(
  accessToken: string,
  query = 'in:inbox',
  maxResults = 15,
): Promise<GmailMessageSummary[]> {
  const qParam = query.trim() ? `&q=${encodeURIComponent(query.trim())}` : '';
  const listRes = await gmailFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${Math.min(25, Math.max(1, maxResults))}${qParam}`,
    accessToken,
  );
  if (!listRes.ok) {
    throw new Error(`Gmail API returned HTTP ${listRes.status}`);
  }
  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };
  const items = listData.messages ?? [];
  if (items.length === 0) return [];

  const details = await Promise.all(
    items.map(async (it): Promise<GmailMessageSummary | null> => {
      try {
        const res = await gmailFetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(it.id)}?format=full`,
          accessToken,
        );
        if (!res.ok) return null;
        const msg = (await res.json()) as {
          id?: string;
          threadId?: string;
          snippet?: string;
          labelIds?: string[];
          payload?: GmailPayloadPart & { headers?: Array<{ name?: string; value?: string }> };
        };
        const headers = msg.payload?.headers;
        const labels = Array.isArray(msg.labelIds) ? msg.labelIds : [];
        const body = extractBodyText(msg.payload) || msg.snippet || '';
        return {
          id: msg.id || it.id,
          threadId: msg.threadId || it.threadId,
          subject: getHeader(headers, 'Subject') || '(No subject)',
          from: getHeader(headers, 'From') || 'Unknown sender',
          to: getHeader(headers, 'To'),
          date: getHeader(headers, 'Date'),
          snippet: msg.snippet || '',
          body: body.slice(0, 12000),
          unread: labels.includes('UNREAD'),
          labels,
        };
      } catch (err) {
        if (err instanceof GmailAuthError) throw err;
        return null;
      }
    }),
  );

  return details.filter((m): m is GmailMessageSummary => m !== null);
}

function buildRfc2822Mime(params: { to: string; subject: string; body: string }): string {
  const safeTo = params.to.replace(/[\r\n]/g, '').trim();
  const safeSubj = params.subject.replace(/[\r\n]/g, '').trim();
  return [
    `To: ${safeTo}`,
    `Subject: ${safeSubj}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; body: string; threadId?: string },
): Promise<{ id: string }> {
  const raw = encodeBase64Url(buildRfc2822Mime(params));
  const payload: { raw: string; threadId?: string } = { raw };
  if (params.threadId) payload.threadId = params.threadId;

  const res = await gmailFetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not send email (HTTP ${res.status}): ${errText.slice(0, 160)}`);
  }
  const data = (await res.json()) as { id?: string };
  return { id: data.id || '' };
}

export async function createGmailDraft(
  accessToken: string,
  params: { to: string; subject: string; body: string },
): Promise<{ id: string }> {
  const raw = encodeBase64Url(buildRfc2822Mime(params));
  const res = await gmailFetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/drafts',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ message: { raw } }),
    },
  );
  if (!res.ok) {
    throw new Error(`Could not save draft (HTTP ${res.status})`);
  }
  const data = (await res.json()) as { id?: string };
  return { id: data.id || '' };
}
