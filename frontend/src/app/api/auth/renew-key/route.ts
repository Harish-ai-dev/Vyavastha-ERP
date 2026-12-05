import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:8001";

    const resp = await fetch(`${backendUrl}/api/auth/renew-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await resp.json().catch(() => null);

    if (!resp.ok) {
      return NextResponse.json(
        { error: data?.detail || "License renewal failed" },
        { status: resp.status }
      );
    }

    return NextResponse.json(data, { status: resp.status });
  } catch (error: any) {
    console.error("License renewal proxy error:", error);
    return NextResponse.json(
      { error: error.message || "Unable to connect to authentication server." },
      { status: 500 }
    );
  }
}
