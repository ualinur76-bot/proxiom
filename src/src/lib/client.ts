export class ApiError extends Error {
  constructor(public status: number, public code: string, public fields?: string[]) {
    super(code);
  }
}

/** JSON in, JSON out. Without a body it is a GET. */
export async function api<T = any>(url: string, data?: unknown, method = data === undefined ? "GET" : "POST"): Promise<T> {
  const form = data instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: data === undefined || form ? undefined : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : form ? data : JSON.stringify(data),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, out.error ?? (res.status === 413 ? "too_large" : "server"), out.fields);
  return out;
}

export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // older browsers and in-app web views
    const el = Object.assign(document.createElement("textarea"), { value: text });
    (document.querySelector("dialog[open]") ?? document.body).append(el);
    el.select();
    document.execCommand("copy");
    el.remove();
  }
}
