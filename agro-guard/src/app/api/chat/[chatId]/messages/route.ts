import type { Content } from "@google/genai";
import mongoose from "mongoose";
import { guard, jsonError, LIMITS } from "@/lib/api-guard";
import { CHAT_SYSTEM_PROMPT, REWRITE_SYSTEM_PROMPT } from "@/lib/agro-prompts";
import {
  geminiConfigured,
  geminiErrorMessage,
  generateText,
  streamText,
} from "@/lib/gemini";
import {
  citedSources,
  cleanCitations,
  NO_ANSWER,
  passagesBlock,
  toSources,
  type Source,
} from "@/lib/rag/answer";
import { searchLibrary } from "@/lib/rag/library";
import AgroChat from "@/models/agroChat";

type RouteCtx = { params: Promise<{ chatId: string }> };
type Msg = { role: string; content: string };

const MAX_QUESTION = 2000;
/** Earlier messages sent along for context. */
const HISTORY = 8;

async function standaloneQuestion(history: Content[], question: string): Promise<string> {
  if (!history.length) return question;
  try {
    return await generateText({
      system: REWRITE_SYSTEM_PROMPT,
      contents: [...history, { role: "user", parts: [{ text: question }] }],
    });
  } catch {
    return question;
  }
}

const shortTitle = (q: string) => (q.length > 60 ? `${q.slice(0, 60)}…` : q);

/** Answers from the library and streams the reply, then its sources. */
export async function POST(req: Request, ctx: RouteCtx) {
  const auth = await guard(req, LIMITS.chat);
  if ("response" in auth) return auth.response;

  const { chatId } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(chatId)) return jsonError("Invalid chat id", 400);
  const body = await req.json().catch(() => null);
  const question = typeof body?.content === "string" ? body.content.trim() : "";
  if (!question) return jsonError("Missing content", 400);
  if (question.length > MAX_QUESTION) {
    return jsonError(`Please keep questions under ${MAX_QUESTION} characters.`, 400);
  }
  if (!geminiConfigured()) return jsonError("The assistant is not set up yet.", 503);

  const chat = await AgroChat.findOne({ _id: chatId, userId: auth.user.id });
  if (!chat) return jsonError("Not found", 404);

  const history: Content[] = (chat.messages as Msg[])
    .slice(-HISTORY)
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const askedAt = new Date();
  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        if (open) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        const hits = await searchLibrary(await standaloneQuestion(history, question));
        let reply = "";
        let sources: Source[] = [];

        if (!hits.length) {
          reply = NO_ANSWER;
          send({ token: reply });
        } else {
          for await (const token of streamText({
            system: CHAT_SYSTEM_PROMPT,
            contents: [
              ...history,
              {
                role: "user",
                parts: [{ text: `${passagesBlock(hits)}\n\nQuestion: ${question}` }],
              },
            ],
          })) {
            reply += token;
            send({ token });
          }
          const all = toSources(hits);
          reply = cleanCitations(reply, all.length);
          sources = citedSources(reply, all);
        }

        // Saved together, so a failed answer leaves no question behind and can be retried.
        const now = new Date();
        await AgroChat.updateOne(
          { _id: chat._id },
          {
            $push: {
              messages: {
                $each: [
                  { role: "user", content: question, createdAt: askedAt },
                  { role: "assistant", content: reply, sources, createdAt: now },
                ],
              },
            },
            $set: {
              lastMessageAt: now,
              ...(history.length ? {} : { title: shortTitle(question) }),
            },
          }
        );
        // The final text replaces the streamed one, so invalid citations disappear.
        send({ done: true, content: reply, sources });
      } catch (err) {
        console.error("[chat]", err);
        send({ error: geminiErrorMessage(err) });
      } finally {
        if (open) controller.close();
      }
    },
    // The reader left or pressed Stop. The answer is still finished and saved.
    cancel() {
      open = false;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
