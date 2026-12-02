CREATE TYPE "Role" AS ENUM ('ADMIN','USER','STORE_OWNER');
CREATE TABLE "User" (
 "id" UUID PRIMARY KEY, "name" VARCHAR(60) NOT NULL, "email" VARCHAR(254) NOT NULL UNIQUE,
 "address" VARCHAR(400) NOT NULL, "passwordHash" TEXT NOT NULL, "role" "Role" NOT NULL DEFAULT 'USER',
 "sessionVersion" INTEGER NOT NULL DEFAULT 0, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT user_name_length CHECK (char_length(btrim("name")) BETWEEN 20 AND 60),
 CONSTRAINT user_address_required CHECK (char_length(btrim("address")) BETWEEN 1 AND 400),
 CONSTRAINT user_email_normalized CHECK ("email" = lower(btrim("email")))
);
CREATE TABLE "Store" (
 "id" UUID PRIMARY KEY, "name" VARCHAR(60) NOT NULL, "email" VARCHAR(254) NOT NULL, "address" VARCHAR(400) NOT NULL,
 "ownerId" UUID UNIQUE REFERENCES "User"("id") ON DELETE RESTRICT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT store_name_length CHECK (char_length(btrim("name")) BETWEEN 20 AND 60),
 CONSTRAINT store_address_required CHECK (char_length(btrim("address")) BETWEEN 1 AND 400),
 CONSTRAINT store_email_normalized CHECK ("email" = lower(btrim("email")))
);
CREATE TABLE "Rating" (
 "id" UUID PRIMARY KEY, "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "storeId" UUID NOT NULL REFERENCES "Store"("id") ON DELETE CASCADE,
 "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 UNIQUE ("userId", "storeId")
);
CREATE TABLE "Session" (
 "id" UUID PRIMARY KEY, "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE, "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "User_role_name_idx" ON "User"("role","name");
CREATE INDEX "User_name_id_idx" ON "User"("name","id");
CREATE INDEX "Store_name_id_idx" ON "Store"("name","id");
CREATE INDEX "Rating_storeId_updatedAt_id_idx" ON "Rating"("storeId","updatedAt","id");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
-- Enforce cross-table roles even for writes outside the HTTP API.
CREATE FUNCTION check_store_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW."ownerId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "User" WHERE id = NEW."ownerId" AND role = 'STORE_OWNER' FOR SHARE) THEN
   RAISE EXCEPTION 'Store owner must have STORE_OWNER role' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER store_owner_role BEFORE INSERT OR UPDATE ON "Store" FOR EACH ROW EXECUTE FUNCTION check_store_owner();
CREATE FUNCTION check_rating_user() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM "User" WHERE id = NEW."userId" AND role = 'USER' FOR SHARE) THEN
   RAISE EXCEPTION 'Only normal users may rate stores' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER rating_user_role BEFORE INSERT OR UPDATE ON "Rating" FOR EACH ROW EXECUTE FUNCTION check_rating_user();
CREATE FUNCTION protect_user_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.role <> OLD.role AND (EXISTS (SELECT 1 FROM "Store" WHERE "ownerId" = NEW.id) OR EXISTS (SELECT 1 FROM "Rating" WHERE "userId" = NEW.id)) THEN
   RAISE EXCEPTION 'Cannot change role of an associated user' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER user_role_relationship BEFORE UPDATE OF role ON "User" FOR EACH ROW EXECUTE FUNCTION protect_user_role();
