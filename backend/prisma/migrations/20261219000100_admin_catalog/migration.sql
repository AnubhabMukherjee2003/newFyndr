ALTER TABLE "User" ADD COLUMN "adminVerified" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "DiscoveryPolicy" (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  "minExperience" INTEGER CHECK ("minExperience" >= 0)
);
INSERT INTO "DiscoveryPolicy" (id) VALUES (1);
CREATE TABLE "MembershipPlan" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  "pricePaise" INTEGER NOT NULL CHECK ("pricePaise" >= 0),
  interval TEXT NOT NULL CHECK (interval IN ('month','year','once')),
  features TEXT[] NOT NULL DEFAULT '{}',
  published BOOLEAN NOT NULL DEFAULT false,
  popular BOOLEAN NOT NULL DEFAULT false,
  position INTEGER NOT NULL DEFAULT 0
);
INSERT INTO "MembershipPlan" (id,name,description,"pricePaise",interval,features,published,popular,position) VALUES
('premium','Premium','For people actively looking to build or join startups.',49900,'month',ARRAY['Unlimited swipes','Higher interest limit','See who liked you','Advanced filters','Rewind swipe','Ad-free experience','Monthly profile boost','Priority discovery'],true,true,1),
('pro','Pro','More visibility and insights.',99900,'month',ARRAY['Unlimited interests','Featured profile badge','Global discovery','Profile analytics','Revenue visibility'],true,false,2),
('free','Free','Create your profile and discover people.',0,'month',ARRAY['Profile creation','Limited swipes','Limited interests','Receive interests','Accept or reject interests','Chat after a match','Blurred likes','Ads enabled'],true,false,3);
