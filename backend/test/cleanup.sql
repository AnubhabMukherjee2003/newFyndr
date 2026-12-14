\set ON_ERROR_STOP on

BEGIN;

DELETE FROM "Interaction"
WHERE "senderId" IN (SELECT "id" FROM "User" WHERE "email" LIKE 'qa+%@finder.local')
   OR "receiverId" IN (SELECT "id" FROM "User" WHERE "email" LIKE 'qa+%@finder.local');

DELETE FROM "UserModuleAnswer"
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" LIKE 'qa+%@finder.local');

DELETE FROM "User"
WHERE "email" LIKE 'qa+%@finder.local';

DELETE FROM "RoleModule"
WHERE "roleSchemaId" IN (SELECT "id" FROM "RoleSchema" WHERE "roleName" LIKE 'QA %')
   OR "targetRoleId" IN (SELECT "id" FROM "RoleSchema" WHERE "roleName" LIKE 'QA %')
   OR "moduleId" IN (SELECT "id" FROM "Module" WHERE "key" LIKE 'qa_%');

DELETE FROM "RoleAssignment"
WHERE "sourceRoleId" IN (SELECT "id" FROM "RoleSchema" WHERE "roleName" LIKE 'QA %')
   OR "targetRoleId" IN (SELECT "id" FROM "RoleSchema" WHERE "roleName" LIKE 'QA %');

DELETE FROM "RoleSchema"
WHERE "roleName" LIKE 'QA %';

DELETE FROM "Module"
WHERE "key" LIKE 'qa_%';

COMMIT;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "User" WHERE "email" LIKE 'qa+%@finder.local') THEN
    RAISE EXCEPTION 'QA users remain after cleanup';
  END IF;
  IF EXISTS (SELECT 1 FROM "RoleSchema" WHERE "roleName" LIKE 'QA %') THEN
    RAISE EXCEPTION 'QA roles remain after cleanup';
  END IF;
  IF EXISTS (SELECT 1 FROM "Module" WHERE "key" LIKE 'qa_%') THEN
    RAISE EXCEPTION 'QA modules remain after cleanup';
  END IF;
  IF EXISTS (SELECT 1 FROM "RoleAssignment" WHERE "sourceRoleId" IN (SELECT "id" FROM "RoleSchema" WHERE "roleName" LIKE 'QA %') OR "targetRoleId" IN (SELECT "id" FROM "RoleSchema" WHERE "roleName" LIKE 'QA %')) THEN
    RAISE EXCEPTION 'QA role assignments remain after cleanup';
  END IF;
  IF EXISTS (SELECT 1 FROM "RoleModule") THEN
    RAISE EXCEPTION 'Role modules remain after cleanup';
  END IF;
  IF EXISTS (SELECT 1 FROM "UserModuleAnswer") THEN
    RAISE EXCEPTION 'User answers remain after cleanup';
  END IF;
  IF EXISTS (SELECT 1 FROM "Interaction") THEN
    RAISE EXCEPTION 'Interactions remain after cleanup';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "User" WHERE "role" = 'ADMIN') THEN
    RAISE EXCEPTION 'At least one administrator is missing after cleanup';
  END IF;
END $$;

SELECT
  (SELECT count(*) FROM "User") AS user_count,
  (SELECT count(*) FROM "RoleSchema") AS role_count,
  (SELECT count(*) FROM "RoleAssignment") AS assignment_count,
  (SELECT count(*) FROM "Module") AS module_count,
  (SELECT count(*) FROM "RoleModule") AS role_module_count,
  (SELECT count(*) FROM "UserModuleAnswer") AS answer_count,
  (SELECT count(*) FROM "Interaction") AS interaction_count,
  (SELECT count(*) FROM "User" WHERE "role"='ADMIN') AS admin_count;
