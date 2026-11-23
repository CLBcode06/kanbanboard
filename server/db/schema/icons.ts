import { sqliteTable, text} from "drizzle-orm/sqlite-core";

export const icons = sqliteTable("icons", {
    id: text('id')
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID()),
    title: text('title').notNull(),
    altText: text('alt_text').notNull(),
    imageLoc: text('image_loc').notNull()
});