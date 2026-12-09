import { tool } from "langchain";
import { z } from "zod";

import ContextRepo from "../../repository/context.repo.ts";
import { getSearchFromWeb } from "../web.service.ts";

/** Bind both memory tools to the authenticated user. */
export function createMemoryTools(userId: string) {
  const contextRepo = new ContextRepo();
  const getMemory = tool(
    async (_input, config) =>
      contextRepo.readonlyContext(
        String(config?.configurable?.userId ?? userId),
      ),
    {
      name: "getMemory",
      description:
        "Read the authenticated user's saved long-term facts and preferences before answering.",
      schema: z.object({}),
    },
  );

  const updateMemory = tool(
    async ({ description }: { description: string }, config) =>
      contextRepo.createContext({
        userId: String(config?.configurable?.userId ?? userId),
        description,
      }),
    {
      name: "updateMemory",
      description:
        "Save the authenticated user's useful long-term facts and preferences. Include existing useful context in the new summary so it is preserved.",
      schema: z.object({
        description: z.string().min(1).describe("The concise context to save"),
      }),
    },
  );

  return [getMemory, updateMemory];
}

export const getAccessInternet = tool(
  async ({
    query,
    topic,
  }: {
    query: string;
    topic?: "general" | "news" | "finance";
  }) => {
    try {
      return await getSearchFromWeb({ query, topic });
    } catch (error) {
      return `Web search failed: ${error instanceof Error ? error.message : "Unknown error"}`;
    }
  },
  {
    name: "getAccessInternet",
    description:
      "Search the live web for today's news, latest headlines, current events, real-time data, or recent facts. Always use this tool when asked about news or recent events.",
    schema: z.object({
      query: z.string().min(1).describe("The web search query"),
      topic: z
        .enum(["general", "news", "finance"])
        .optional()
        .describe(
          "Use 'news' for news/current events, 'finance' for markets, or 'general' otherwise",
        ),
    }),
  },
);
