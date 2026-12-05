import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-config";
import { NextResponse } from "next/server";
import { postAuthLimiter, rateLimit } from "@/lib/rate-limit";
import { z } from "zod";
import { parseSecureJson } from "@/lib/secure-request";

const profileUpdateSchema = z.object({
  full_name: z.string().min(1, "Name is required"),
  phone: z.string().nullable(),
}).strict();

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate Limiting: 10 requests per minute based on User ID
  const isAllowed = rateLimit(postAuthLimiter, session.user.id, 10);
  if (!isAllowed) {
    return NextResponse.json({ error: "Too Many Requests. Try again in a minute." }, { status: 429 });
  }

  try {
    const body = await parseSecureJson(req);
    const data = profileUpdateSchema.parse(body);

    const apiUrl = process.env.BACKEND_URL || process.env.API_URL || "http://127.0.0.1:20203";
    const token = (session as any).accessToken || (session as any).access_token || "";
    const resp = await fetch(`${apiUrl}/api/v1/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        full_name: data.full_name,
        phone: data.phone
      })
    });

    if (!resp.ok) {
       throw new Error("Failed to update profile");
    }

    const updatedUser = await resp.json();
    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
