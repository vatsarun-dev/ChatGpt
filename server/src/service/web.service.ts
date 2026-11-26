import { tavily } from "@tavily/core";
import env from "../config/env.ts";

const tvly = tavily({ apiKey: env.TVLY_API_KEY });

export async function getSearchFromWeb({
  query,
  topic = "general",
}: {
  query: string;
  topic?: "general" | "news" | "finance";
}): Promise<string> {
  const result = await tvly.search(query, {
    maxResults: 5,
    includeAnswer: true,
    topic,
    ...(topic === "news" ? { days: 7 } : {}),
  });

  const sections: string[] = [];
  if (result.answer) {
    sections.push(`Summary: ${result.answer}`);
  }

  if (result.results?.length) {
    const formattedResults = result.results
      .map((item, index) => {
        const published = item.publishedDate
          ? ` (${item.publishedDate})`
          : "";
        return `${index + 1}. ${item.title}${published}\nURL: ${item.url}\n${item.content}`;
      })
      .join("\n\n");
    sections.push(`Sources:\n${formattedResults}`);
  }

  return sections.join("\n\n") || "No answer found";
}
