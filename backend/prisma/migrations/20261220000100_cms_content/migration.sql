CREATE TABLE "CmsPage" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsPage_pkey" PRIMARY KEY ("slug")
);

CREATE TABLE "Faq" (
    "id" SERIAL NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Faq_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Faq_displayOrder_id_idx" ON "Faq"("displayOrder", "id");

-- Policy content is entered by an administrator after approval.
INSERT INTO "CmsPage" ("slug", "title", "content", "updatedAt") VALUES
    ('terms', 'Terms of Service', '', CURRENT_TIMESTAMP),
    ('privacy', 'Privacy Policy', '', CURRENT_TIMESTAMP),
    ('auth-notice', 'Sign-in and registration notice', 'Please review our policies before continuing.', CURRENT_TIMESTAMP);

INSERT INTO "Faq" ("question", "answer", "displayOrder", "updatedAt") VALUES
    ('How does matching work?', 'Discover shows profiles from roles assigned to your role. Match scores compare your preferences with the other member''s answers.', 1, CURRENT_TIMESTAMP),
    ('How do I start a chat?', 'When you and another member like each other, a mutual match appears. Open Matches to start a conversation.', 2, CURRENT_TIMESTAMP),
    ('How can I change my role?', 'Open Profile and choose Change role. Review the confirmation, select your new role and complete its profile questions.', 3, CURRENT_TIMESTAMP);
