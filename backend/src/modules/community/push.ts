import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";

type PushKind = "message" | "match" | "like" | "super_like";
const copy: Record<PushKind, {title: string; body: string}> = {
  message: {title: "New message", body: "You have a new message on Match."},
  match: {title: "New match", body: "You have a new mutual match."},
  like: {title: "New interest", body: "Someone liked your profile."},
  super_like: {title: "New Super Like", body: "Someone sent you a Super Like."},
};

export const pushConfigured = Boolean(env.FIREBASE_PROJECT_ID && env.GOOGLE_APPLICATION_CREDENTIALS);

function messaging() {
  const app = getApps().find(app => app.name === "match-push") ??
    initializeApp({projectId: env.FIREBASE_PROJECT_ID, credential: applicationDefault()}, "match-push");
  return getMessaging(app);
}

async function deliver(userId: string, kind: PushKind) {
  const devices = await prisma.pushDevice.findMany({
    where: {userId, user: {isActive: true}},
    select: {token: true, updatedAt: true},
  });
  for (let offset = 0; offset < devices.length; offset += 500) {
    const batch = devices.slice(offset, offset + 500);
    const response = await messaging().sendEachForMulticast({
      tokens: batch.map(device => device.token),
      data: {recipientId: userId, kind, ...copy[kind]},
      android: {priority: "high", ttl: 24 * 60 * 60 * 1000, restrictedPackageName: "in.matchapp"},
    });
    const invalid = batch.filter((_, index) => {
      const code = response.responses[index]?.error?.code;
      return code === "messaging/registration-token-not-registered" ||
        code === "messaging/invalid-registration-token";
    });
    if (invalid.length) {
      await prisma.pushDevice.deleteMany({
        where: {userId, OR: invalid.map(device => ({token: device.token, updatedAt: device.updatedAt}))},
      });
    }
    if (response.failureCount > invalid.length) {
      console.warn("FCM delivery failed for some devices", {
        kind, failed: response.failureCount - invalid.length,
        codes: [...new Set(response.responses.map(result => result.error?.code).filter(Boolean))],
      });
    }
  }
}

// Notices are stored before this best-effort delivery. A provider outage must
// never make a successful chat send or swipe appear to have failed.
export function pushNotice(userId: string, kind: PushKind) {
  if (!pushConfigured) return;
  void deliver(userId, kind).catch(error => {
    console.warn("FCM delivery failed", {kind, code: error?.code ?? "unknown"});
  });
}
