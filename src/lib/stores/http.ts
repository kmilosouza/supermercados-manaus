const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

export async function fetchJson<T>(url: URL | string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json", "Accept-Language": "pt-BR,pt;q=0.9" },
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`o site respondeu com erro (HTTP ${res.status}).`);
  return res.json() as Promise<T>;
}
