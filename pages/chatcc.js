// import { io } from "socket.io-client";

// const socket = io("https://dev.zuget.com", {
//   path: "/ws",
//   auth: { token: customerAccessToken },
// });

// let conversationId = null;

// socket.on("connect", () => {
//   // Customer starts/reuses the conversation using order_id
//   socket.emit("start_conversation", { order_id: 123 });
// });

// socket.on("conversation_started", (conversation) => {
//   conversationId = conversation.conversation_id;
//   socket.emit("get_conversation_messages", {
//     conversation_id: conversationId,
//     limit: 50,
//     offset: 0,
//   });
// });

// // Customer receives the Admin's reply here
// socket.on("message_received", (message) => {
//   console.log("Reply from admin:", message);

//   // Notify admin that the message was delivered and read
//   socket.emit("message_delivered", { message_id: message.message_id });
//   socket.emit("message_read", { message_id: message.message_id });
// });

// // Customer gets notified when Admin closes the chat via Socket.IO
// socket.on("conversation_closed", (conversation) => {
//   console.log("Support closed this chat:", conversation.closed_on);
// });

import React from 'react';

const ComponentName = (props) => {
  return (
    <div>
      
    </div>
  );
};

export default ComponentName;