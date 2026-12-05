import {
  api,
  getAccessToken,
  refreshApi,
} from "../../auth/service/authService.js";

export const getConversationsApi = () => api.get("/person1/conversations");
export const getMessagesApi = (conversationId) =>
  api.get(`/person1/conversations/${conversationId}/messages`);

export async function streamChatApi({ message, conversationId, onConversationId, onText }) {
  const sendChatRequest = () => {
    const token = getAccessToken();
    return fetch(`${api.defaults.baseURL}/person1/chat`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        message,
        ...(conversationId ? { conversationId } : {}),
      }),
    });
  };

  let response = await sendChatRequest();

  if (response.status === 401) {
    try {
      await refreshApi();
      response = await sendChatRequest();
    } catch {
      // Let the 401 handler below report the error.
    }
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const details = Array.isArray(error.errors)
      ? error.errors.map((item) => item?.msg).filter(Boolean).join(" · ")
      : "";
    throw new Error(details || error.message || "Could not send the message");
  }

  const contentType = response.headers.get("Content-Type")?.split(";")[0];
  if (contentType?.trim().toLowerCase() !== "text/event-stream") {
    await response.body?.cancel();
    throw new Error("The server did not return a chat event stream");
  }

  const newConversationId = response.headers.get("X-Conversation-Id");
  if (newConversationId) onConversationId(newConversationId);
  if (!response.body) throw new Error("The server did not return a chat stream");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const readEvents = (events) => {
    for (const event of events) {
      const text = event
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).replace(/^ /, ""))
        .join("\n");
      if (text) onText(text);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const events = buffer.split("\n\n");
      buffer = events.pop() || "";
      readEvents(events);
      if (done) break;
    }
    if (buffer) readEvents([buffer]);
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
