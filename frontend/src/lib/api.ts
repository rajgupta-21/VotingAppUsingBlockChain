const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

class ApiClient {
  private async request<T>(
    method: string,
    path:   string,
    body?:  unknown,
    token?: string
  ): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    // Use stored token if not explicitly provided
    const stored = typeof window !== "undefined"
      ? localStorage.getItem("votechain_access")
      : null;

    const authToken = token ?? stored;
    if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });

    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.error ?? `HTTP ${res.status}`);
    }

    // Unwrap { success, data } envelope
    return (json.data ?? json) as T;
  }

  get<T>(path: string, token?: string)                    { return this.request<T>("GET",    path, undefined, token); }
  post<T>(path: string, body: unknown, token?: string)    { return this.request<T>("POST",   path, body, token); }
  patch<T>(path: string, body: unknown, token?: string)   { return this.request<T>("PATCH",  path, body, token); }
  delete<T>(path: string, token?: string)                 { return this.request<T>("DELETE", path, undefined, token); }
}

export const api = new ApiClient();
