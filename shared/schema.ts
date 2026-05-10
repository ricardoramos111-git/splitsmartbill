import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===
export const receipts = pgTable("receipts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  tax: integer("tax").notNull().default(0), // in cents
  serviceFee: integer("service_fee").notNull().default(0), // in cents
  creditCardFeePercent: integer("credit_card_fee_percent").notNull().default(0), // percentage x100 (e.g., 350 = 3.50%)
  creditCardFeeFlat: integer("credit_card_fee_flat").notNull().default(0), // in cents
  creditCardFeeMode: text("credit_card_fee_mode").notNull().default("percentage"), // "percentage" or "fixed"
  taxOnCcFee: boolean("tax_on_cc_fee").notNull().default(false),
  tipIncludedInFee: boolean("tip_included_in_fee").notNull().default(false),
  autoGratuity: integer("auto_gratuity").notNull().default(0),
  tableTipAmount: integer("table_tip_amount").notNull().default(0),
  tableTipMode: text("table_tip_mode", { enum: ["fixed", "percentage"] }).notNull().default("fixed"),
  tableTipSplitMethod: text("table_tip_split_method", { enum: ["even", "proportional"] }).notNull().default("even"),
  hostToken: text("host_token"),
  hostPersonId: integer("host_person_id"),
  receiptImageUrl: text("receipt_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const people = pgTable("people", {
  id: serial("id").primaryKey(),
  receiptId: integer("receipt_id").notNull(),
  name: text("name").notNull(),
  tipPercentage: integer("tip_percentage").notNull().default(15),
  tipFixedAmount: integer("tip_fixed_amount").notNull().default(0), // in cents
  tipMode: text("tip_mode").notNull().default("percentage"), // "percentage" or "fixed"
  paidStatus: boolean("paid_status").notNull().default(false),
  groupName: text("group_name"),
  claimed: boolean("claimed").notNull().default(false),
});

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  receiptId: integer("receipt_id").notNull(),
  name: text("name").notNull(),
  price: integer("price").notNull(), // in cents
});

export const itemAssignments = pgTable("item_assignments", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull(),
  personId: integer("person_id").notNull(),
  quantity: integer("quantity").notNull().default(1),
  isCovering: boolean("is_covering").notNull().default(false),
});

export const treats = pgTable("treats", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull(),
  recipientPersonId: integer("recipient_person_id").notNull(),
  payerPersonId: integer("payer_person_id").notNull(),
  quantity: integer("quantity").notNull().default(1),
});

export const friendGroups = pgTable("friend_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  ownerId: text("owner_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const friendGroupMembers = pgTable("friend_group_members", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull(),
  name: text("name").notNull(),
});

// === BASE SCHEMAS ===
export const insertReceiptSchema = createInsertSchema(receipts).omit({ id: true, createdAt: true, hostToken: true, hostPersonId: true });
export const insertPersonSchema = createInsertSchema(people).omit({ id: true });
export const insertItemSchema = createInsertSchema(items).omit({ id: true });
export const insertItemAssignmentSchema = createInsertSchema(itemAssignments).omit({ id: true });
export const insertTreatSchema = createInsertSchema(treats).omit({ id: true });
export const insertFriendGroupSchema = createInsertSchema(friendGroups).omit({ id: true, createdAt: true });
export const insertFriendGroupMemberSchema = createInsertSchema(friendGroupMembers).omit({ id: true });

// === EXPLICIT API CONTRACT TYPES ===
export type Receipt = typeof receipts.$inferSelect;
export type InsertReceipt = z.infer<typeof insertReceiptSchema>;

export type Person = typeof people.$inferSelect;
export type InsertPerson = z.infer<typeof insertPersonSchema>;

export type Item = typeof items.$inferSelect;
export type InsertItem = z.infer<typeof insertItemSchema>;

export type ItemAssignment = typeof itemAssignments.$inferSelect;
export type InsertItemAssignment = z.infer<typeof insertItemAssignmentSchema>;

export type FriendGroup = typeof friendGroups.$inferSelect;
export type InsertFriendGroup = z.infer<typeof insertFriendGroupSchema>;

export type FriendGroupMember = typeof friendGroupMembers.$inferSelect;
export type InsertFriendGroupMember = z.infer<typeof insertFriendGroupMemberSchema>;

export type Treat = typeof treats.$inferSelect;
export type InsertTreat = z.infer<typeof insertTreatSchema>;

export type FriendGroupWithMembers = FriendGroup & { members: FriendGroupMember[] };

// Request Types
export type CreateReceiptRequest = InsertReceipt;
export type UpdateReceiptRequest = Partial<InsertReceipt>;

export type CreatePersonRequest = InsertPerson;
export type UpdatePersonRequest = Partial<InsertPerson>;

export type CreateItemRequest = InsertItem;
export type UpdateItemRequest = Partial<InsertItem>;

export type CreateAssignmentRequest = InsertItemAssignment;

// Full Receipt View (with all related data)
export type FullReceiptResponse = Receipt & {
  people: Person[];
  items: Item[];
  assignments: ItemAssignment[];
  treats: Treat[];
};
