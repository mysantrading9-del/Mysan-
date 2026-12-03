export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

const WIKI_HEADERS = {
  'User-Agent': 'MYSAN-AI-Assistant/1.0 (https://mysanbatiment.com)',
  Accept: 'application/json',
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function searchWikipedia(lang: 'fr' | 'en', query: string, limit = 3): Promise<WebSearchResult[]> {
  const host = lang === 'fr' ? 'fr.wikipedia.org' : 'en.wikipedia.org';
  const searchUrl = new URL(`https://${host}/w/api.php`);
  searchUrl.searchParams.set('action', 'query');
  searchUrl.searchParams.set('list', 'search');
  searchUrl.searchParams.set('srsearch', query.slice(0, 200));
  searchUrl.searchParams.set('format', 'json');
  searchUrl.searchParams.set('srlimit', String(limit));

  const res = await fetch(searchUrl.toString(), {
    headers: WIKI_HEADERS,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: { search?: Array<{ title: string; pageid: number; snippet: string }> };
  };
  const items = data?.query?.search || [];
  if (items.length === 0) return [];

  const titles = items.map((i) => i.title).join('|');
  const extractUrl = new URL(`https://${host}/w/api.php`);
  extractUrl.searchParams.set('action', 'query');
  extractUrl.searchParams.set('prop', 'extracts');
  extractUrl.searchParams.set('exintro', '1');
  extractUrl.searchParams.set('explaintext', '1');
  extractUrl.searchParams.set('exchars', '900');
  extractUrl.searchParams.set('titles', titles);
  extractUrl.searchParams.set('format', 'json');

  const extRes = await fetch(extractUrl.toString(), {
    headers: WIKI_HEADERS,
    signal: AbortSignal.timeout(5000),
  });
  const extMap = new Map<string, string>();
  if (extRes.ok) {
    const extData = (await extRes.json()) as {
      query?: { pages?: Record<string, { title?: string; extract?: string }> };
    };
    const pages = Object.values(extData?.query?.pages || {});
    for (const p of pages) {
      if (p.title && p.extract) {
        extMap.set(p.title, p.extract.trim());
      }
    }
  }

  return items.map((item) => ({
    title: `${item.title} (Wikipédia ${lang.toUpperCase()})`,
    url: `https://${host}/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
    snippet: extMap.get(item.title) || stripHtml(item.snippet),
  }));
}

async function searchDuckDuckGo(query: string): Promise<WebSearchResult[]> {
  const url = new URL('https://api.duckduckgo.com/');
  url.searchParams.set('q', query.slice(0, 200));
  url.searchParams.set('format', 'json');
  url.searchParams.set('no_html', '1');
  url.searchParams.set('skip_disambig', '1');

  const res = await fetch(url.toString(), {
    headers: WIKI_HEADERS,
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    Heading?: string;
    AbstractText?: string;
    AbstractURL?: string;
    RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
  };

  const results: WebSearchResult[] = [];
  if (data.AbstractText && data.AbstractURL && data.AbstractURL.startsWith('https://')) {
    results.push({
      title: data.Heading || 'DuckDuckGo Instant Answer',
      url: data.AbstractURL,
      snippet: data.AbstractText,
    });
  }
  for (const topic of (data.RelatedTopics || []).slice(0, 3)) {
    if (topic.Text && topic.FirstURL && topic.FirstURL.startsWith('https://')) {
      results.push({
        title: topic.Text.split(' - ')[0].slice(0, 80) || 'Source Web',
        url: topic.FirstURL,
        snippet: topic.Text,
      });
    }
  }
  return results;
}

export async function searchWebFallback(query: string): Promise<WebSearchResult[]> {
  const cleaned = query.replace(/https?:\/\/\S+/g, '').trim();
  if (!cleaned) return [];

  const [wikiFr, wikiEn, ddg] = await Promise.allSettled([
    searchWikipedia('fr', cleaned, 3),
    searchWikipedia('en', cleaned, 2),
    searchDuckDuckGo(cleaned),
  ]);

  const combined: WebSearchResult[] = [];
  const seen = new Set<string>();

  for (const res of [wikiFr, ddg, wikiEn]) {
    if (res.status === 'fulfilled') {
      for (const item of res.value) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          combined.push(item);
        }
      }
    }
  }

  return combined.slice(0, 6);
}
