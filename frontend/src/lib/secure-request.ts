import { NextResponse } from "next/server";

const DEFAULT_MAX_SIZE = 1 * 1024 * 1024; // 1MB limit to prevent DoS via massive payloads

export async function parseSecureJson(req: Request, maxBytes: number = DEFAULT_MAX_SIZE) {
  // 1. Check Content-Length header to reject massive payloads instantly
  const contentLength = req.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > maxBytes) {
    throw new Error("Payload Too Large");
  }

  // 2. Ensure content type is strictly JSON (prevents tricking the parser)
  const contentType = req.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    throw new Error("Unsupported Media Type: Only JSON is allowed");
  }

  try {
    // 3. Read body text manually to enforce strict limit (in case content-length was spoofed)
    const text = await req.text();
    const byteLength = new TextEncoder().encode(text).length;
    
    if (byteLength > maxBytes) {
      throw new Error("Payload Too Large");
    }

    // 4. Safely parse JSON. 
    // Native JSON.parse is inherently safe from Prototype Pollution in modern V8 engines 
    // UNLESS the parsed object is later deep-merged unsafely (which we prevent using Zod).
    return JSON.parse(text);
  } catch (error: any) {
    if (error.message === "Payload Too Large") {
      throw error;
    }
    throw new Error("Malformed JSON Payload");
  }
}
