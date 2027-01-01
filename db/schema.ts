import {
  sqliteTable,
  text,
  integer,
  primaryKey,
} from "drizzle-orm/sqlite-core";
export const projects = sqliteTable(
  "projects",
  {
    owner: text("owner").notNull(),
    id: text("id").notNull(),
    name: text("name").notNull(),
    body: text("body").notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [primaryKey({ columns: [t.owner, t.id] })],
);
export const limits = sqliteTable("limits", {
  owner: text("owner").primaryKey(),
  bucket: integer("bucket").notNull(),
  used: integer("used").notNull(),
});
