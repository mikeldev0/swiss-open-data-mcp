/** JSON as it crosses HTTP/storage boundaries. Undefined object fields are omitted on the wire. */
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | JsonObject;
export type JsonObject = { readonly [key: string]: JsonValue | undefined };

/** Parsing establishes the JSON type, not the shape promised by a specific protocol. */
export function parseJson(text: string): JsonValue {
  return JSON.parse(text);
}

/** Prerendered attributes must not break progressive enhancement if missing or malformed. */
export function readJsonAttribute(text: string | undefined): JsonValue | undefined {
  if (!text) return;
  try {
    return parseJson(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return undefined;
  }
}

export function isJsonArray(value: JsonValue | undefined): value is readonly JsonValue[] {
  return Array.isArray(value);
}

export function isJsonObject(value: JsonValue | undefined): value is JsonObject {
  return (
    value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)
  );
}
