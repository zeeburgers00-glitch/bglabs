export interface ChatMediaItem {
  id: string;
  kind: 'video' | 'image';
  title: string;
  url: string;
  previewUrl: string;
  downloadUrl: string;
  durationSec?: number;
  width?: number;
  height?: number;
  author?: string;
}

export interface MediaSearchResult {
  ok: boolean;
  configured: boolean;
  type: 'videos' | 'photos';
  query: string;
  items: ChatMediaItem[];
  message: string;
}

export function getMediaCapabilities() {
  return {
    pexelsConfigured: Boolean(process.env.PEXELS_API_KEY?.trim()),
    replicateConfigured: Boolean(process.env.REPLICATE_API_TOKEN?.trim()),
    falConfigured: Boolean(process.env.FAL_KEY?.trim()),
    elevenLabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
  };
}

/**
 * Searches real, watermark-free HD stock/avatar video clips and photos via Pexels API.
 * Strictly reads PEXELS_API_KEY from server environment variables.
 */
export async function searchPexelsMedia(params: {
  query: string;
  type: 'videos' | 'photos';
  perPage?: number;
  orientation?: 'landscape' | 'portrait' | 'square';
}): Promise<MediaSearchResult> {
  const apiKey = process.env.PEXELS_API_KEY?.trim() ?? '';
  const query = params.query.trim().slice(0, 120);
  const type = params.type === 'photos' ? 'photos' : 'videos';
  const perPage = Math.max(1, Math.min(12, Math.floor(params.perPage ?? 6)));

  if (!apiKey) {
    return {
      ok: false,
      configured: false,
      type,
      query,
      items: [],
      message: 'Add PEXELS_API_KEY in Settings > Secrets to search free HD avatar clips and photos.',
    };
  }

  if (!query) {
    return {
      ok: false,
      configured: true,
      type,
      query,
      items: [],
      message: 'Enter a search term for clips or photos.',
    };
  }

  const endpoint = new URL(
    type === 'videos'
      ? 'https://api.pexels.com/videos/search'
      : 'https://api.pexels.com/v1/search',
  );
  endpoint.searchParams.set('query', query);
  endpoint.searchParams.set('per_page', String(perPage));
  if (params.orientation) {
    endpoint.searchParams.set('orientation', params.orientation);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(endpoint.toString(), {
      method: 'GET',
      headers: {
        Authorization: apiKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        type,
        query,
        items: [],
        message:
          res.status === 401
            ? 'PEXELS_API_KEY was rejected by Pexels (HTTP 401). Please check Settings > Secrets.'
            : `Pexels returned HTTP ${res.status}.`,
      };
    }

    if (type === 'videos') {
      const json = (await res.json()) as {
        videos?: Array<{
          id?: number;
          duration?: number;
          width?: number;
          height?: number;
          image?: string;
          url?: string;
          user?: { name?: string };
          video_files?: Array<{
            link?: string;
            quality?: string;
            file_type?: string;
            width?: number;
            height?: number;
          }>;
        }>;
      };

      const items: ChatMediaItem[] = (json.videos ?? [])
        .map((v) => {
          const mp4Files = (v.video_files ?? []).filter(
            (f) => f.link && (f.file_type === 'video/mp4' || f.link.includes('.mp4')),
          );
          const preferred =
            mp4Files.find((f) => f.quality === 'hd' && (f.width ?? 0) <= 1920) ??
            mp4Files.find((f) => f.quality === 'sd') ??
            mp4Files[0];
          if (!preferred?.link) return null;
          return {
            id: `pexels_vid_${v.id ?? Math.random().toString(36).slice(2, 8)}`,
            kind: 'video' as const,
            title: `${query} clip (${v.duration ?? 0}s)`,
            url: preferred.link,
            previewUrl: v.image || '',
            downloadUrl: preferred.link,
            durationSec: v.duration,
            width: preferred.width ?? v.width,
            height: preferred.height ?? v.height,
            author: v.user?.name,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      return {
        ok: true,
        configured: true,
        type,
        query,
        items,
        message:
          items.length > 0
            ? `Found ${items.length} HD video clips for "${query}".`
            : `No video clips found for "${query}".`,
      };
    }

    const json = (await res.json()) as {
      photos?: Array<{
        id?: number;
        alt?: string;
        width?: number;
        height?: number;
        photographer?: string;
        src?: { large?: string; medium?: string; original?: string };
      }>;
    };

    const items: ChatMediaItem[] = (json.photos ?? [])
      .map((p) => {
        const display = p.src?.large || p.src?.medium || p.src?.original;
        if (!display) return null;
        return {
          id: `pexels_img_${p.id ?? Math.random().toString(36).slice(2, 8)}`,
          kind: 'image' as const,
          title: p.alt || `${query} photo`,
          url: display,
          previewUrl: p.src?.medium || display,
          downloadUrl: p.src?.original || display,
          width: p.width,
          height: p.height,
          author: p.photographer,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return {
      ok: true,
      configured: true,
      type,
      query,
      items,
      message:
        items.length > 0
          ? `Found ${items.length} photos for "${query}".`
          : `No photos found for "${query}".`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      type,
      query,
      items: [],
      message:
        err instanceof Error && err.name === 'AbortError'
          ? 'Pexels request timed out.'
          : 'Could not reach Pexels right now.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
