import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:20203";
    
    const resp = await fetch(`${backendUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await resp.json().catch(() => null);

    if (!resp.ok) {
      let errorMessage = "Registration failed";
      if (typeof data?.error === "object" && data?.error?.message) {
        errorMessage = data.error.message;
      } else if (typeof data?.error === "string") {
        errorMessage = data.error;
      } else if (typeof data?.detail === "string") {
        errorMessage = data.detail;
      } else if (Array.isArray(data?.detail)) {
        errorMessage = data.detail.map((d: any) => d.msg || JSON.stringify(d)).join(", ");
      }
      return NextResponse.json(
        { error: errorMessage },
        { status: resp.status }
      );
    }

    return NextResponse.json(data, { status: resp.status });
  } catch (error: any) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: error.message || "An internal server error occurred. Please try again." },
      { status: 500 }
    );
  }
}
