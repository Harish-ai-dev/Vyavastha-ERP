import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:20203";
    
    const resp = await fetch(`${backendUrl}/api/v1/auth/generate-key`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });

    const data = await resp.json().catch(() => null);

    if (!resp.ok) {
      let errorMessage = "Failed to generate key";
      if (typeof data?.error === "object" && data?.error?.message) {
        errorMessage = data.error.message;
      } else if (typeof data?.error === "string") {
        errorMessage = data.error;
      } else if (typeof data?.detail === "string") {
        errorMessage = data.detail;
      }
      return NextResponse.json(
        { error: errorMessage },
        { status: resp.status }
      );
    }

    return NextResponse.json(data, { status: resp.status });
  } catch (error: any) {
    console.error("Generate key error:", error);
    return NextResponse.json(
      { error: error.message || "An internal error occurred." },
      { status: 500 }
    );
  }
}
