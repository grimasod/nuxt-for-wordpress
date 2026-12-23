// During static prerendering (`nuxt generate`), all routes share one Node process.
// Deduplicate identical GET requests in memory so WP is queried once per resource per build.
const prerenderCache = new Map<string, Promise<unknown>>()

export const useApi = async <T = unknown>(
  path: string,
  key: string | null = null,
): Promise<T | null> => {
  const fetcher = async (): Promise<T | null> => {
    const result = await fetch(path, {
      method: 'GET',
      credentials: 'omit',
      ...(key ? { headers: { Authorization: `Basic ${btoa(`api:${key}`)}` } } : {}),
    })

    if (result.status === 200) {
      return (await result.json()) as T
    }

    console.error('api error', result.status, path)
    return null
  }

  if (import.meta.prerender) {
    const cacheKey = `${path}::${key ? 'auth' : 'anon'}`
    if (!prerenderCache.has(cacheKey)) {
      prerenderCache.set(cacheKey, fetcher())
    }
    return (await prerenderCache.get(cacheKey)) as T | null
  }

  return await fetcher()
}
