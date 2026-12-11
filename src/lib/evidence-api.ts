type ResponseSchema<T> = {
  safeParse(body: unknown): { success: true; data: T } | { success: false };
};

export async function requestEvidence<T>(
  url: string,
  schema: ResponseSchema<T>,
  fallback: string,
  options?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch (cause) {
    throw new Error(fallback, { cause });
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
      ? body.error
      : fallback;
    throw new Error(message);
  }

  const result = schema.safeParse(body);
  if (!result.success) throw new Error(fallback);
  return result.data;
}
