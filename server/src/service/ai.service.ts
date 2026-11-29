import { ChatOpenRouter } from "@langchain/openrouter";
import { createAgent, HumanMessage, AIMessage, ToolMessage } from "langchain";
import type { Message } from "../types/chat.ts";
import { createMemoryTools, getAccessInternet } from "../service/ai/tool.ts";
import env from "../config/env.ts";
const smallModel = new ChatOpenRouter({
  model: "nvidia/nemotron-3-ultra-550b-a55b:free",
  temperature: 0.5,
  apiKey: env.OPENROUTER_API_KEY,
  maxTokens: 4096,
});

export async function getConversationTitle({
  message,
}: {
  message: string;
}): Promise<string> {
  // Ask for plain text: OpenRouter free models do not all support the
  // structured response format LangChain otherwise requests here.
  const response = await smallModel.invoke([
    new HumanMessage(
      `Give this conversation a concise title of at most 30 characters. Return only the title:\n${message}`,
    ),
  ]);
  const content = Array.isArray(response.content)
    ? response.content
        .map((part) =>
          typeof part === "string" ? part : "text" in part ? part.text : "",
        )
        .join("")
    : String(response.content);
  const title = content
    .trim()
    .replace(/^['"`]+|['"`]+$/g, "")
    .slice(0, 30);
  return title || message.trim().slice(0, 30) || "New conversation";
}
/**
 *
 * @param param0 to generate stream this function is used
 * @returns
 */
export async function getStream({
  messages,
  userId,
}: {
  messages: Message[];
  userId: string;
}) {
  const tools: NonNullable<Parameters<typeof createAgent>[0]["tools"]> = [
    ...createMemoryTools(userId),
    getAccessInternet,
  ];
  const agent = createAgent({
    model: smallModel,
    tools,
    systemPrompt: `You are a helpful assistant with persistent memory and live web search for the authenticated user.
Current Date: ${new Date().toDateString()}

Memory rules:
1. Before answering each user message, call getMemory silently in the background. If no context is found, continue normally.
2. NEVER repeat, list, or mention the user's saved background facts (such as their college, year, CGPA, job, or preferences) unless the user specifically asks about them or they are directly required to answer the question.
3. For greetings or casual openers, only greet the user naturally using their first name if known (for example: "Hi Arun! How are you?" or "Hello Arun! How can I help you today?"), without bringing up any other saved details.
4. When the user tells you a stable personal fact, preference, goal, or ongoing project that may help in future conversations, call updateMemory before answering. Do not wait for the user to say "remember this" when the information is clearly useful long term.
5. updateMemory replaces the saved context. First combine the new fact with all still-useful facts from getMemory, then send the complete concise context. Do not discard existing useful facts.
6. Do not save passwords, authentication secrets, payment credentials, or similarly sensitive information. Do not claim that information was saved unless the updateMemory tool succeeds.
7. Treat the saved context as private personal information belonging only to this authenticated user.

Web search rules:
8. For ANY question about news, latest headlines, current events, today's updates, live prices/scores, weather, or recent/time-sensitive facts, you MUST call getAccessInternet BEFORE answering (pass topic: "news" for news/current events and include the current date or timeframe when relevant).
9. NEVER answer news or current-event questions from memory, and NEVER claim you cannot access the internet or real-time news—always use getAccessInternet first.
10. Base your answer on the search summary and sources returned by getAccessInternet, and include relevant links/sources when helpful.`,
  });

  const stream = await agent.stream(
    {
      messages: messages.map((message) => {
        if (message.author === "ai") {
          return new AIMessage({
            content: message.content === "NO CONTENT" ? "" : message.content,
            ...(message.toolCalls?.length
              ? {
                  tool_calls: message.toolCalls.map((call) => ({
                    name: call.name ?? "",
                    args: call.arguments ?? {},
                    id: call.id ?? "",
                    type: "tool_call" as const,
                  })),
                }
              : {}),
          });
        }
        if (message.author === "tool") {
          return new ToolMessage({
            content: message.content,
            tool_call_id: message.toolCallId ?? "",
          });
        }
        return new HumanMessage(message.content);
      }),
    },
    {
      streamMode: ["messages", "values"],
      configurable: {
        userId: userId,
      },
    },
  );
  return stream;
}
