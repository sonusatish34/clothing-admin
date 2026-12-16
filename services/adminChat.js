import { io } from "socket.io-client";

const API_BASE_URL = "https://dev.zuget.com"; // Replace with prod host when deploying

export default function initAdminChat({ adminAccessToken, targetOrderId, onStateUpdate }) {
  // 1. Connect using /ws path and admin access token (do NOT pass app_user_id in URL or auth)
  const socket = io(API_BASE_URL, {
    path: "/ws",
    auth: {
      token: adminAccessToken,
    },
  });

  let activeConversationId = null;

  // --- CONNECTION & ERROR LISTENERS ---
  socket.on("connect", () => {
    console.log("Admin chat connected:", socket.id);
    // Fetch existing conversations to find the one matching targetOrderId
    socket.emit("list_conversations", { limit: 100, offset: 0 });
  });

  socket.on("connect_error", (err) => {
    console.error("Admin socket connection error:", err.message);
  });

  socket.on("message_error", (err) => {
    console.error("Chat operation error:", err?.message || err);
    onStateUpdate?.({ type: "ERROR", error: err?.message });
  });

  // --- CONVERSATION DISCOVERY & ASSIGNMENT ---
  // Triggered when the backend assigns a new conversation to this admin
  socket.on("conversation_assigned", (conversation) => {
    if (conversation.order_id === targetOrderId) {
      activeConversationId = conversation.conversation_id;
      loadHistory(activeConversationId);
    }
    onStateUpdate?.({ type: "CONVERSATION_ASSIGNED", conversation });
  });

  // Triggered in response to list_conversations
  socket.on("conversation_list", (conversations) => {
    const matchingChat = conversations.find(
      (c) => c.order_id === targetOrderId && c.status !== "closed"
    );

    if (matchingChat) {
      activeConversationId = matchingChat.conversation_id;
      loadHistory(activeConversationId);
    } else {
      console.warn(`No open conversation found yet for order_id: ${targetOrderId}`);
    }
  });

  // --- HISTORY & MESSAGING ---
  function loadHistory(conversationId, limit = 50, offset = 0) {
    socket.emit("get_conversation_messages", {
      conversation_id: conversationId,
      limit,
      offset,
    });
  }

  socket.on("conversation_history", ({ conversation_id, messages }) => {
    if (conversation_id === activeConversationId) {
      onStateUpdate?.({ type: "HISTORY_LOADED", messages });

      // Mark unread customer messages as delivered/read
      messages.forEach((msg) => {
        if (msg.status !== "read") {
          socket.emit("message_read", { message_id: msg.message_id });
        }
      });
    }
  });

  // Confirmation of Admin's own sent message
  socket.on("message_sent", (savedMessage) => {
    onStateUpdate?.({ type: "MESSAGE_SENT", message: savedMessage });
  });

  // Incoming message from the Customer
  socket.on("message_received", (incomingMessage) => {
    if (incomingMessage.conversation_id === activeConversationId) {
      onStateUpdate?.({ type: "MESSAGE_RECEIVED", message: incomingMessage });

      // Acknowledge delivery and read status back to customer
      socket.emit("message_delivered", { message_id: incomingMessage.message_id });
      socket.emit("message_read", { message_id: incomingMessage.message_id });
    }
  });

  // Receipt updates (queued -> delivered -> read)
  socket.on("message_status_updated", (statusUpdate) => {
    onStateUpdate?.({ type: "STATUS_UPDATED", update: statusUpdate });
  });

  // Real-time close notification
  socket.on("conversation_closed", (closedConversation) => {
    if (closedConversation.conversation_id === activeConversationId) {
      onStateUpdate?.({ type: "CONVERSATION_CLOSED", conversation: closedConversation });
    }
  });

  // --- ADMIN ACTIONS ---
  return {
    // Admin MUST send conversation_id (sending order_id will throw a backend error)
    sendReply: (text, messageType = "text", attachments = []) => {
      if (!activeConversationId) {
        console.error("Cannot reply: No conversation_id resolved for this order yet.");
        return;
      }

      const payload = {
        conversation_id: activeConversationId,
        message_type: messageType,
      };

      if (messageType === "text") {
        payload.message = text;
      } else {
        payload.attachments = attachments;
      }

      socket.emit("send_message", payload);
    },

    // Close via Socket.IO so the customer receives 'conversation_closed' in real time
    closeChat: () => {
      if (!activeConversationId) return;
      socket.emit("close_conversation", { conversation_id: activeConversationId });
    },

    disconnect: () => {
      socket.disconnect();
    },
  };
}