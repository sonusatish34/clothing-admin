// lib/socket.js
import { io } from "socket.io-client";
import { app_url } from "@/utils/appUrl";

export const createAdminSocket = (userId, token) => {
  return io(app_url, {
    path: "/ws",
    // Force pure WebSocket to prevent 400 "Invalid session" errors during HTTP polling
    transports: ["websocket"],
    query: {
      user_id: userId,
      token: token, // Fallback if backend reads token from query
    },
    auth: {
      token: `${token}`, // Standard Socket.IO v4 auth payload
    },
    reconnection: true,
    reconnectionAttempts: 5,
  });
};