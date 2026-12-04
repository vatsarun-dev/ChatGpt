import type { Response } from "express";
import type { AuthenticatedRequest } from "../../types/auth.ts";
import { getConversationTitle, getStream } from "../../service/ai.service.ts";
import ConversationRepo from "../../repository/conversation.repo.ts";
import MessageRepo from "../../repository/message.repo.ts";
import UserRepo from "../../repository/user.repo.ts";
import * as error from "../../shared/error/globalError.ts";
import { AIMessage, ToolMessage } from "langchain";

function extractTextContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (
        part &&
        typeof part === "object" &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return part.text;
      }
      return "";
    })
    .join("");
}
export default class ChatService {
  private conversationRepo = new ConversationRepo();
  private messageRepo = new MessageRepo();
  private userRepo = new UserRepo();
  async chatService(req: AuthenticatedRequest, res: Response) {
    const { message, conversationId } = req.body as {
      message: string;
      conversationId?: string;
    };
    const user = req.user;

    // A valid JWT can outlive the account in the database it was issued from
    // (for example, after switching the deployed database). Do not start an
    // AI request or write conversation data for a missing account.
    const existingUser = await this.userRepo.findById(user.id);
    if (!existingUser) {
      throw new error.UNAUTHORIZED("User not found. Please sign in again.");
    }

    let activeConversationId = conversationId;
    if (!activeConversationId) {
      const title = await getConversationTitle({ message });
      const conversation = await this.conversationRepo.createConversation({
        title,
        userId: user.id,
      });
      activeConversationId = String(conversation._id);
    } else {
      const conversation =
        await this.conversationRepo.findById(activeConversationId);
      if (!conversation || String(conversation.userId) !== user.id) {
        res.status(404).json({ message: "Conversation not found" });
        return;
      }
    }

    await this.messageRepo.createMessage({
      content: message,
      author: "user",
      conversationId: activeConversationId,
    });

    const messages =
      await this.messageRepo.findByConversationId(activeConversationId);
    const stream = await getStream({ messages, userId: user.id });

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.setHeader("X-Conversation-Id", activeConversationId);
    res.flushHeaders();
    let aiMessage: string = "";

    try {
      for await (const [mode, data] of stream) {
        if (mode === "messages") {
          const [token] = data;
          if (
            typeof token?.getType === "function" &&
            token.getType() !== "ai"
          ) {
            continue;
          }
          const content = extractTextContent(token?.content);
          if (!content) continue;

          aiMessage += content;
          const event = content
            .split("\n")
            .map((line) => `data: ${line}`)
            .join("\n");
          res.write(`${event}\n\n`);
          (res as Response & { flush?: () => void }).flush?.();
        } else if (mode === "values") {
          const newMessage = data.messages.at(-1);

          if (
            newMessage &&
            AIMessage.isInstance(newMessage) &&
            newMessage.tool_calls?.length
          ) {
            await this.messageRepo.createMessage({
              content: extractTextContent(newMessage.text) || "NO CONTENT",
              author: "ai",
              conversationId: activeConversationId,
              toolCalls: newMessage.tool_calls.map((call) => ({
                name: call.name,
                arguments: call.args ?? {},
                id: call.id ?? null,
              })),
            });
          } else if (newMessage && ToolMessage.isInstance(newMessage)) {
            await this.messageRepo.createMessage({
              content: extractTextContent(newMessage.text) || "no response",
              author: "tool",
              conversationId: activeConversationId,
              toolCallId: newMessage.tool_call_id,
            });
          }
        }
      }

      if (aiMessage.trim()) {
        await this.messageRepo.createMessage({
          content: aiMessage,
          author: "ai",
          conversationId: activeConversationId,
        });
      }
      await this.conversationRepo.touch(activeConversationId);
      res.end();
    } catch (error) {
      // Once SSE headers/chunks have been sent, Express cannot send a JSON error
      // response. Close the stream so the client can detect the interrupted reply.
      res.destroy(error instanceof Error ? error : undefined);
    }
  }

  async getConversations(req: AuthenticatedRequest) {
    return this.conversationRepo.findByUserId(req.user.id);
  }

  async getConversationMessages(
    req: AuthenticatedRequest,
    conversationId: string,
  ) {
    const conversation = await this.conversationRepo.findById(conversationId);
    if (!conversation || String(conversation.userId) !== req.user.id) {
      return null;
    }
    const messages = await this.messageRepo.findByConversationId(conversationId);
    return messages.filter(
      (message) => message.author !== "tool" && !message.toolCalls?.length,
    );
  }
}
