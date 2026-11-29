export type ToolCallRecord = {
  arguments?: Record<string, unknown> | null;
  id?: string | null;
  name?: string | null;
};

export type messageResponse = {
  author: "ai" | "user" | "tool";
  content: string;
  conversationId: string;
  toolCalls?: ToolCallRecord[];
  toolCallId?: string | null;
};
export type Message = messageResponse & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
};
