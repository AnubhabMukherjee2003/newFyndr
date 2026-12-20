import { createServer } from "node:http";
import type { Express } from "express";
import { Server } from "socket.io";
import { activeSession } from "../../middleware/auth";
import { env } from "../../config/env";

export function createChatServer(app: Express) {
  const server = createServer(app);
  const io = new Server(server, {
    path: "/api/chat/socket.io",
    transports: ["websocket"],
    maxHttpBufferSize: 8192,
    cors: {origin: env.CORS_ORIGIN.split(",").map(value => value.trim())},
  });
  io.use(async (socket, next) => {
    try {
      const session = await activeSession(socket.handshake.auth.token);
      socket.data.session = session;
      next();
    } catch {
      next(new Error("Chat authentication failed"));
    }
  });
  const room = (id: string) => "member:" + id;
  io.on("connection", socket => {
    const {userId, exp} = socket.data.session;
    socket.join(room(userId));
    // Long-lived sessions must authenticate again when their access token expires.
    const expiry = setTimeout(() => socket.disconnect(true), Math.min(2147483647, Math.max(0, exp * 1000 - Date.now())));
    socket.once("disconnect", () => clearTimeout(expiry));
  });
  // The client can only receive a change signal. Message contents and writes
  // go through the authenticated mutual-match HTTP routes.
  const changed = (a: string, b: string) => {
    io.to(room(a)).emit("chat:changed", {peerId: b});
    io.to(room(b)).emit("chat:changed", {peerId: a});
  };
  const noticeChanged = (id: string) => io.to(room(id)).emit("notice:changed");
  const matchingChanged = (id: string, peerId: string) => io.to(room(id)).emit("matching:changed",{peerId});
  const deactivate = (id: string) => io.in(room(id)).disconnectSockets(true);
  app.addListener("chat:changed", changed);
  app.addListener("notice:changed", noticeChanged);
  app.addListener("matching:changed", matchingChanged);
  app.addListener("chat:deactivated", deactivate);
  server.once("close", () => {
    app.off("chat:changed", changed);
    app.off("notice:changed", noticeChanged);
    app.off("matching:changed", matchingChanged);
    app.off("chat:deactivated", deactivate);
  });
  return server;
}
