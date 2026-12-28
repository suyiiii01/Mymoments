import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const ts = (name: string) =>
  integer(name, { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());

export const photographers = sqliteTable("photographers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  bio: text("bio").notNull().default(""),
  city: text("city").notNull().default(""),
  specialty: text("specialty").notNull().default(""),
  ownerKey: text("owner_key"),
  followersBase: integer("followers_base").notNull().default(0),
  deliveredBase: integer("delivered_base").notNull().default(0),
  createdAt: ts("created_at"),
});

export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  photographerId: integer("photographer_id").notNull(),
  name: text("name").notNull(),
  city: text("city").notNull().default(""),
  eventDate: text("event_date").notNull().default(""),
  createdAt: ts("created_at"),
});

export const photos = sqliteTable("photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  photographerId: integer("photographer_id").notNull(),
  eventId: integer("event_id"),
  kind: text("kind", { enum: ["public", "private"] }).notNull().default("private"),
  seedKey: text("seed_key"),
  blobKey: text("blob_key"),
  matchThumb: text("match_thumb"),
  caption: text("caption").notNull().default(""),
  likesBase: integer("likes_base").notNull().default(0),
  createdAt: ts("created_at"),
});

export const likes = sqliteTable(
  "likes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    photoId: integer("photo_id").notNull(),
    visitorKey: text("visitor_key").notNull(),
    createdAt: ts("created_at"),
  },
  (t) => [uniqueIndex("likes_photo_visitor").on(t.photoId, t.visitorKey)],
);

export const follows = sqliteTable(
  "follows",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    photographerId: integer("photographer_id").notNull(),
    visitorKey: text("visitor_key").notNull(),
    createdAt: ts("created_at"),
  },
  (t) => [uniqueIndex("follows_photog_visitor").on(t.photographerId, t.visitorKey)],
);

export const bookings = sqliteTable("bookings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  photographerId: integer("photographer_id").notNull(),
  name: text("name").notNull(),
  contact: text("contact").notNull().default(""),
  eventType: text("event_type").notNull(),
  eventDate: text("event_date").notNull().default(""),
  city: text("city").notNull().default(""),
  budget: text("budget").notNull().default(""),
  message: text("message").notNull().default(""),
  status: text("status", { enum: ["new", "accepted", "declined"] }).notNull().default("new"),
  createdAt: ts("created_at"),
});

export const downloads = sqliteTable("downloads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  photoId: integer("photo_id").notNull(),
  visitorKey: text("visitor_key").notNull(),
  createdAt: ts("created_at"),
});
