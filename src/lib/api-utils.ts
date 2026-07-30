import { NextResponse } from "next/server";

/**
 * Small shared helpers for the API routes. Every route parses a JSON body and
 * returns the same `{ error: string }` envelope, and an unguarded
 * `request.json()` turns a malformed body into a 500 when it is plainly a 400.
 */

export const INVALID_JSON_MESSAGE = "Request body must be valid JSON.";
export const UNEXPECTED_ERROR_MESSAGE = "Something went wrong. Please try again.";

export type JsonBodyResult = { ok: true; body: unknown } | { ok: false };

interface JsonRequestLike {
  json: () => Promise<unknown>;
}

/** Reads and parses a JSON request body, reporting failure instead of throwing. */
export async function readJsonBody(
  request: JsonRequestLike
): Promise<JsonBodyResult> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

export function errorResponse(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function badRequest(message: string): NextResponse {
  return errorResponse(message, 400);
}

export function serverError(
  message: string = UNEXPECTED_ERROR_MESSAGE
): NextResponse {
  return errorResponse(message, 500);
}

/**
 * Logs an unexpected route failure and returns a generic 500, so internal
 * error text never leaks to the client.
 */
export function handleUnexpectedError(route: string, err: unknown): NextResponse {
  console.error(`[${route}] unhandled error:`, err);
  return serverError();
}
