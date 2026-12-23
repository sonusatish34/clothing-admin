"use client";

import React, { useEffect, useState, useRef } from "react";
import { createAdminSocket } from "@/lib/socket"; // Adjust import path if needed

export default function AdminChat() {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [errorMsg, setErrorMsg] = useState(null);
  const [adminUserId, setAdminUserId] = useState(null);
  const [conversationId, setConversationId] = useState(null);
  const [isConversationClosed, setIsConversationClosed] = useState(false);
  const messagesEndRef = useRef(null);
  const conversationIdRef = useRef(null);

  useEffect(() => {
    const phoneNumber = window.localStorage.getItem("user_phone");
    const storedAdminUserId = window.localStorage.getItem("app_user_id");
    const token = phoneNumber
      ? window.localStorage.getItem(`${phoneNumber}_token`)
      : null;

    setAdminUserId(storedAdminUserId);

    if (!storedAdminUserId || !token) {
      setErrorMsg("Login session not found. Please sign in again.");
      return;
    }

    const socketInstance = createAdminSocket(storedAdminUserId, token);

    // 1. Connection Lifecycle Events
    socketInstance.on("connect", () => {
      console.log("Admin Socket Connected:", socketInstance.id);
      setIsConnected(true);
      setErrorMsg(null);
    });

    socketInstance.on("disconnect", (reason) => {
      console.log("Admin Socket Disconnected:", reason);
      setIsConnected(false);
    });

    socketInstance.on("connect_error", (err) => {
      console.error("Connection Error:", err.message);
      setErrorMsg(`Connection failed: ${err.message}`);
    });

    socketInstance.on("conversation_assigned", (conversation) => {
      const assignedConversationId = conversation?.conversation_id;
      if (
        assignedConversationId === null ||
        assignedConversationId === undefined ||
        assignedConversationId === ""
      ) {
        setErrorMsg("The assigned conversation did not include a conversation ID.");
        return;
      }

      conversationIdRef.current = assignedConversationId;
      setConversationId(assignedConversationId);
      setMessages([]);
      setIsConversationClosed(false);
      setErrorMsg(null);
      socketInstance.emit("get_conversation_messages", {
        conversation_id: assignedConversationId,
        limit: 50,
        offset: 0,
      });
    });

    socketInstance.on("conversation_history", ({ conversation_id, messages: history }) => {
      if (
        conversationIdRef.current !== null &&
        String(conversation_id) === String(conversationIdRef.current)
      ) {
        setMessages(Array.isArray(history) ? history : []);
      }
    });

    // 2. Listen for incoming messages from Customer
    socketInstance.on("message_received", (data) => {
      console.log("message_received:", data);
      if (
        conversationIdRef.current !== null &&
        String(data.conversation_id) === String(conversationIdRef.current)
      ) {
        setMessages((prev) => [...prev, data]);
      }
    });

    // 3. Listen for confirmation of Admin's sent messages
    socketInstance.on("message_sent", (data) => {
      console.log("message_sent:", data);
      if (
        conversationIdRef.current !== null &&
        String(data.conversation_id) === String(conversationIdRef.current)
      ) {
        setMessages((prev) => [...prev, data]);
      }
    });

    socketInstance.on("conversation_closed", (conversation) => {
      if (
        conversationIdRef.current !== null &&
        String(conversation.conversation_id) === String(conversationIdRef.current)
      ) {
        setIsConversationClosed(true);
      }
    });

    // 4. Listen for message errors
    socketInstance.on("message_error", (err) => {
      console.error("message_error:", err);
      setErrorMsg(typeof err === "string" ? err : err?.message || "Failed to send message");
    });

    setSocket(socketInstance);

    // Cleanup on unmount
    return () => {
      socketInstance.off("connect");
      socketInstance.off("disconnect");
      socketInstance.off("connect_error");
      socketInstance.off("conversation_assigned");
      socketInstance.off("conversation_history");
      socketInstance.off("message_received");
      socketInstance.off("message_sent");
      socketInstance.off("conversation_closed");
      socketInstance.off("message_error");
      socketInstance.disconnect();
    };
  }, []);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Emit 'send_message' matching your Postman payload
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !socket || !isConnected || !conversationId || isConversationClosed) return;

    const payload = {
      conversation_id: conversationId,
      message_type: "text",
      message: inputText.trim(),
    };

    socket.emit("send_message", payload);
    setInputText("");
    setErrorMsg(null);
  };

  const handleCloseConversation = () => {
    if (!socket || !isConnected || !conversationId || isConversationClosed) return;
    socket.emit("close_conversation", { conversation_id: conversationId });
  };

  return (
    <div className="flex flex-col h-[600px] w-full max-w-2xl mx-auto border border-gray-200 rounded-xl shadow-sm bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 bg-gray-900 text-white">
        <div>
          <h2 className="font-semibold text-base">Admin Support Chat</h2>
          <p className="text-xs text-gray-400">
            Conversation #{conversationId || "Waiting for assignment"} • Admin ID: {adminUserId || "Loading..."}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium">
          {isConversationClosed ? (
            <span className="rounded-full bg-gray-700 px-2 py-1 text-gray-200">
              Closed
            </span>
          ) : (
            <button
              type="button"
              onClick={handleCloseConversation}
              disabled={!isConnected || !conversationId}
              className="rounded-md bg-red-600 px-3 py-1.5 text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Close conversation
            </button>
          )}
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isConnected ? "bg-emerald-400 animate-pulse" : "bg-red-500"
            }`}
          />
          <span>{isConnected ? "Connected" : "Disconnected"}</span>
        </div>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="bg-red-50 border-b border-red-200 text-red-700 px-4 py-2 text-xs flex justify-between items-center">
          <span>{errorMsg}</span>
          <button
            onClick={() => setErrorMsg(null)}
            className="text-red-500 font-bold ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-gray-50">
        {isConversationClosed ? (
          <div className="mb-3 rounded-lg bg-gray-200 px-3 py-2 text-center text-sm text-gray-700">
            This conversation is closed.
          </div>
        ) : null}
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-400 text-sm">
            No messages yet. Waiting for customer or admin messages...
          </div>
        ) : (
          messages.map((msg, index) => {
            const isAdmin = String(msg.sender_id) === adminUserId;
            return (
              <div
                key={msg.id || index}
                className={`flex flex-col max-w-[75%] ${
                  isAdmin ? "ml-auto items-end" : "mr-auto items-start"
                }`}
              >
                <span className="text-[11px] text-gray-400 mb-1 px-1">
                  {isAdmin ? "Admin (You)" : `Customer (#${msg.sender_id})`}
                </span>
                <div
                  className={`px-4 py-2.5 rounded-2xl text-sm shadow-xs ${
                    isAdmin
                      ? "bg-blue-600 text-white rounded-br-none"
                      : "bg-white text-gray-800 border border-gray-200 rounded-bl-none"
                  }`}
                >
                  {msg.message}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <form
        onSubmit={handleSendMessage}
        className="p-3 bg-white border-t border-gray-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={isConversationClosed ? "Conversation closed" : "Type a reply (e.g., No refund)..."}
          disabled={!isConnected || !conversationId || isConversationClosed}
          className="flex-1 px-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
        />
        <button
          type="submit"
          disabled={!isConnected || !conversationId || isConversationClosed || !inputText.trim()}
          className="px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Send
        </button>
      </form>
    </div>
  );
}