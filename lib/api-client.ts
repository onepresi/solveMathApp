/**
 * POSTs JSON to one of our own API routes (app/api/*+api.ts). In development,
 * relative URLs resolve to the Expo dev server automatically. For production
 * native builds set the expo-router `origin` in app.json to your deployed server.
 *
 * Routes reply with either the result or `{ error }`; the error message is
 * thrown as-is because the server writes it for the user.
 */
export async function postJson<T>(
  path: string,
  body: unknown,
  { service, signal }: { service: string; signal?: AbortSignal }
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error(`Couldn't reach the ${service}. Check your connection and try again.`);
  }

  const data = (await res.json().catch(() => null)) as T | { error: string } | null;

  if (data && typeof data === 'object' && 'error' in data) throw new Error(data.error);

  if (!res.ok || !data) {
    // Not our JSON: the route wasn't reached (e.g. 404 from a stale dev server).
    throw new Error(
      __DEV__
        ? `The ${service} isn't responding (HTTP ${res.status}). Restart the dev server with "npx expo start" so it loads the API routes in app/api and your .env.`
        : `The ${service} isn't available right now (HTTP ${res.status}). Please try again later.`
    );
  }
  return data;
}
