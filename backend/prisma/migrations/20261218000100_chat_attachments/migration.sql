CREATE TABLE "ChatAttachment" (
    "messageId" TEXT PRIMARY KEY REFERENCES "ChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "filename" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "content" BYTEA NOT NULL
);
