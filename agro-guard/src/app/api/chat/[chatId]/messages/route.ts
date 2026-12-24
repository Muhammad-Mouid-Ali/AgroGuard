import mongoose from "mongoose";
import type { Content } from "@google/generative-ai";
import { connectDB } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth-jwt";
import AgroChat from "@/models/agroChat";
import {
  getGeminiClient,
  geminiChatModelCandidates,
  geminiErrorMessage,
  geminiExtraUserHint,
} from "@/lib/gemini";
import { AGRO_CHAT_SYSTEM_PROMPT } from "@/lib/agro-prompts";

type RouteCtx = { params: Promise<{ chatId: string }> };

type Msg = { role: string; content: string };

/**
 * Stream assistant reply (SSE). Persists the user message first, then streams tokens,
 * then saves the full assistant message when the stream completes.
 */
export async function POST(req: Request, ctx: RouteCtx) {
  const user = getUserFromRequest(req);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { chatId } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    return new Response(JSON.stringify({ error: "Invalid chat id" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: { content?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!content) {
    return new Response(JSON.stringify({ error: "Missing content" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  await connectDB();
  const chat = await AgroChat.findOne({ _id: chatId, userId: user.id });
  if (!chat) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  chat.messages.push({
    role: "user",
    content,
    createdAt: new Date(),
  });
  if (chat.messages.length === 1) {
    chat.title =
      content.slice(0, 48) + (content.length > 48 ? "…" : "");
  }
  chat.lastMessageAt = new Date();
  await chat.save();

  let genAI;
  try {
    genAI = getGeminiClient();
  } catch (e) {
    console.error(e);
    return new Response(
      JSON.stringify({ error: "Gemini is not configured (GEMINI_API_KEY)." }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  const msgs = chat.messages as Msg[];
  const lastUser = msgs[msgs.length - 1];
  if (!lastUser || lastUser.role !== "user") {
    return new Response(JSON.stringify({ error: "Invalid chat state" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const history: Content[] = [];
  for (let i = 0; i < msgs.length - 1; i++) {
    const m = msgs[i];
    if (m.role === "user") {
      history.push({ role: "user", parts: [{ text: m.content }] });
    } else if (m.role === "assistant") {
      history.push({ role: "model", parts: [{ text: m.content }] });
    }
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let fullAssistant = "";
      try {
        const candidates = geminiChatModelCandidates();
        let emittedAnyToken = false;
        let lastErr: unknown = null;

        for (const modelName of candidates) {
          try {
            const model = genAI.getGenerativeModel({
              model: modelName,
              systemInstruction: AGRO_CHAT_SYSTEM_PROMPT,
            });
            const chatSession = model.startChat({ history });
            const streamResult = await chatSession.sendMessageStream(
              lastUser.content
            );

            for await (const chunk of streamResult.stream) {
              let token = "";
              try {
                token = chunk.text();
              } catch {
                /* ignore empty / invalid chunk */
              }
              if (token) {
                emittedAnyToken = true;
                fullAssistant += token;
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ token })}\n\n`)
                );
              }
            }
            // success on this model
            lastErr = null;
            break;
          } catch (err) {
            lastErr = err;
            // If we already started emitting tokens, we cannot safely retry another model.
            if (emittedAnyToken) break;
          }
        }

        if (lastErr && !fullAssistant.trim()) {
          throw lastErr;
        }

        chat.messages.push({
          role: "assistant",
          content: fullAssistant.trim() || "(No response)",
          createdAt: new Date(),
        });
        chat.lastMessageAt = new Date();
        await chat.save();

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`)
        );
        controller.close();
      } catch (e) {
        console.error("Gemini stream error:", e);
        const detail = geminiErrorMessage(e);
        const hint = geminiExtraUserHint(e);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              error: `${detail} — ${hint}`,
            })}\n\n`
          )
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
