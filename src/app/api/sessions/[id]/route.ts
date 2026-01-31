import { NextRequest, NextResponse } from "next/server";
import { getSessionDetails, sendMessage } from "@/lib/devin";
import { syncSessionById } from "@/server/sync";
import { z } from "zod";

const messageSchema = z.object({
  message: z.string().min(1, "Message is required"),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id;

    if (!sessionId) {
      return NextResponse.json(
        { error: "Session ID is required" },
        { status: 400 }
      );
    }

    const details = await getSessionDetails(sessionId);

    return NextResponse.json(details);
  } catch (error) {
    console.error("Error fetching session details:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id;

    if (!sessionId) {
      return NextResponse.json(
        { error: "Session ID is required" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = messageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // Send the message to Devin
    await sendMessage(sessionId, parsed.data.message);

    // Wait a moment for Devin to process the message and update status
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Sync the session to get the updated status
    const { status } = await syncSessionById(sessionId);

    return NextResponse.json({ success: true, status });
  } catch (error) {
    console.error("Error sending message to session:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
