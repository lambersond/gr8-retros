/** Sends JSON and gives back the reply. Rejects unless the server accepted it. */
export async function saveJson(
  url: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body: unknown,
  signal?: AbortSignal,
) {
  const resp = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
    signal,
  })
  if (!resp.ok) throw new Error(`${method} ${url} answered ${resp.status}`)
  return resp.json()
}
