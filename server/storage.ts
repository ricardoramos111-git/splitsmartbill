import { db } from "./db";
import {
  receipts, people, items, itemAssignments, treats,
  friendGroups, friendGroupMembers,
  type InsertReceipt, type Receipt,
  type InsertPerson, type Person,
  type InsertItem, type Item,
  type InsertItemAssignment, type ItemAssignment,
  type InsertTreat, type Treat,
  type InsertFriendGroup, type FriendGroup,
  type InsertFriendGroupMember, type FriendGroupMember,
  type FriendGroupWithMembers,
} from "@shared/schema";
import { eq, and, inArray, asc } from "drizzle-orm";
import type { FullReceiptResponse } from "@shared/routes";

export interface IStorage {
  // Receipts
  createReceipt(receipt: InsertReceipt & { hostToken?: string }): Promise<Receipt>;
  getReceipt(id: number): Promise<FullReceiptResponse | undefined>;
  getAllReceipts(): Promise<FullReceiptResponse[]>;
  updateReceipt(id: number, updates: Partial<InsertReceipt>): Promise<Receipt>;
  deleteReceipt(id: number): Promise<void>;
  deleteAllReceipts(): Promise<void>;
  
  getReceiptHostToken(id: number): Promise<string | null>;

  // People
  createPerson(person: InsertPerson): Promise<Person>;
  updatePerson(id: number, updates: Partial<InsertPerson>): Promise<Person>;
  deletePerson(id: number): Promise<void>;
  
  claimPerson(id: number): Promise<Person | undefined>;

  // Items
  getItem(id: number): Promise<Item | undefined>;
  createItem(item: InsertItem): Promise<Item>;
  updateItem(id: number, updates: Partial<InsertItem>): Promise<Item>;
  deleteItem(id: number): Promise<void>;

  // Assignments
  setAssignments(itemId: number, personIds: number[], quantities?: Record<string, number>): Promise<ItemAssignment[]>;

  // Treats
  setTreats(itemId: number, treatRecords: InsertTreat[]): Promise<Treat[]>;
  deleteTreatsByItemId(itemId: number): Promise<void>;

  // Friend Groups
  createFriendGroup(group: InsertFriendGroup): Promise<FriendGroup>;
  getFriendGroupsByOwner(ownerId: string): Promise<FriendGroupWithMembers[]>;
  getFriendGroup(id: number): Promise<FriendGroupWithMembers | undefined>;
  updateFriendGroup(id: number, updates: Partial<InsertFriendGroup>): Promise<FriendGroup>;
  deleteFriendGroup(id: number): Promise<void>;
  addFriendGroupMember(member: InsertFriendGroupMember): Promise<FriendGroupMember>;
  getFriendGroupMember(id: number): Promise<FriendGroupMember | undefined>;
  removeFriendGroupMember(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async createReceipt(receipt: InsertReceipt & { hostToken?: string }): Promise<Receipt> {
    const [created] = await db.insert(receipts).values(receipt).returning();
    return created;
  }

  async getReceipt(id: number): Promise<FullReceiptResponse | undefined> {
    const [receipt] = await db.select().from(receipts).where(eq(receipts.id, id));
    if (!receipt) return undefined;

    const receiptPeople = await db.select().from(people).where(eq(people.receiptId, id)).orderBy(asc(people.id));
    const receiptItems = await db.select().from(items).where(eq(items.receiptId, id));
    
    const itemIds = receiptItems.map(i => i.id);
    let receiptAssignments: ItemAssignment[] = [];
    let receiptTreats: Treat[] = [];
    
    if (itemIds.length > 0) {
      receiptAssignments = await db.select().from(itemAssignments).where(inArray(itemAssignments.itemId, itemIds));
      receiptTreats = await db.select().from(treats).where(inArray(treats.itemId, itemIds));
    }
    
    const { hostToken: _, ...safeReceipt } = receipt;
    return {
      ...safeReceipt,
      people: receiptPeople,
      items: receiptItems,
      assignments: receiptAssignments,
      treats: receiptTreats,
    } as FullReceiptResponse;
  }

  async getAllReceipts(): Promise<FullReceiptResponse[]> {
    const allReceipts = await db.select().from(receipts).orderBy(receipts.createdAt);
    const results: FullReceiptResponse[] = [];
    for (const receipt of allReceipts) {
      const receiptPeople = await db.select().from(people).where(eq(people.receiptId, receipt.id)).orderBy(asc(people.id));
      const receiptItems = await db.select().from(items).where(eq(items.receiptId, receipt.id));
      const itemIds = receiptItems.map(i => i.id);
      let receiptAssignments: ItemAssignment[] = [];
      let receiptTreats: Treat[] = [];
      if (itemIds.length > 0) {
        receiptAssignments = await db.select().from(itemAssignments).where(inArray(itemAssignments.itemId, itemIds));
        receiptTreats = await db.select().from(treats).where(inArray(treats.itemId, itemIds));
      }
      const { hostToken: _, ...safeReceipt } = receipt;
      results.push({ ...safeReceipt, people: receiptPeople, items: receiptItems, assignments: receiptAssignments, treats: receiptTreats } as FullReceiptResponse);
    }
    return results.reverse();
  }

  async getReceiptHostToken(id: number): Promise<string | null> {
    const [receipt] = await db.select({ hostToken: receipts.hostToken }).from(receipts).where(eq(receipts.id, id));
    return receipt?.hostToken ?? null;
  }

  async updateReceipt(id: number, updates: Partial<InsertReceipt>): Promise<Receipt> {
    const [updated] = await db.update(receipts).set(updates).where(eq(receipts.id, id)).returning();
    return updated;
  }

  async deleteReceipt(id: number): Promise<void> {
    const receiptItems = await db.select({ id: items.id }).from(items).where(eq(items.receiptId, id));
    const itemIds = receiptItems.map(i => i.id);
    if (itemIds.length > 0) {
      await db.delete(itemAssignments).where(inArray(itemAssignments.itemId, itemIds));
      await db.delete(treats).where(inArray(treats.itemId, itemIds));
    }
    await db.delete(items).where(eq(items.receiptId, id));
    await db.delete(people).where(eq(people.receiptId, id));
    await db.delete(receipts).where(eq(receipts.id, id));
  }

  async deleteAllReceipts(): Promise<void> {
    await db.delete(treats);
    await db.delete(itemAssignments);
    await db.delete(items);
    await db.delete(people);
    await db.delete(receipts);
  }

  async createPerson(person: InsertPerson): Promise<Person> {
    const [created] = await db.insert(people).values(person).returning();
    return created;
  }

  async updatePerson(id: number, updates: Partial<InsertPerson>): Promise<Person> {
    const [updated] = await db.update(people).set(updates).where(eq(people.id, id)).returning();
    return updated;
  }

  async deletePerson(id: number): Promise<void> {
    await db.delete(itemAssignments).where(eq(itemAssignments.personId, id));
    await db.delete(treats).where(eq(treats.recipientPersonId, id));
    await db.delete(treats).where(eq(treats.payerPersonId, id));
    await db.delete(people).where(eq(people.id, id));
  }

  async claimPerson(id: number): Promise<Person | undefined> {
    const [updated] = await db.update(people)
      .set({ claimed: true })
      .where(and(eq(people.id, id), eq(people.claimed, false)))
      .returning();
    return updated;
  }

  async getItem(id: number): Promise<Item | undefined> {
    const [item] = await db.select().from(items).where(eq(items.id, id));
    return item;
  }

  async createItem(item: InsertItem): Promise<Item> {
    const [created] = await db.insert(items).values(item).returning();
    return created;
  }

  async updateItem(id: number, updates: Partial<InsertItem>): Promise<Item> {
    const [updated] = await db.update(items).set(updates).where(eq(items.id, id)).returning();
    return updated;
  }

  async deleteItem(id: number): Promise<void> {
    await db.delete(itemAssignments).where(eq(itemAssignments.itemId, id));
    await db.delete(treats).where(eq(treats.itemId, id));
    await db.delete(items).where(eq(items.id, id));
  }

  async setAssignments(itemId: number, personIds: number[], quantities?: Record<string, number>): Promise<ItemAssignment[]> {
    await db.delete(itemAssignments).where(eq(itemAssignments.itemId, itemId));
    
    if (personIds.length === 0) return [];
    
    const newAssignments = personIds.map(personId => {
      const qty = quantities?.[String(personId)] ?? 1;
      return {
        itemId,
        personId,
        quantity: qty,
      };
    });
    return await db.insert(itemAssignments).values(newAssignments).returning();
  }

  async setTreats(itemId: number, treatRecords: InsertTreat[]): Promise<Treat[]> {
    await db.delete(treats).where(eq(treats.itemId, itemId));
    if (treatRecords.length === 0) return [];
    return await db.insert(treats).values(treatRecords).returning();
  }

  async deleteTreatsByItemId(itemId: number): Promise<void> {
    await db.delete(treats).where(eq(treats.itemId, itemId));
  }

  async createFriendGroup(group: InsertFriendGroup): Promise<FriendGroup> {
    const [created] = await db.insert(friendGroups).values(group).returning();
    return created;
  }

  async getFriendGroupsByOwner(ownerId: string): Promise<FriendGroupWithMembers[]> {
    const groups = await db.select().from(friendGroups).where(eq(friendGroups.ownerId, ownerId));
    const results: FriendGroupWithMembers[] = [];
    for (const group of groups) {
      const members = await db.select().from(friendGroupMembers).where(eq(friendGroupMembers.groupId, group.id));
      results.push({ ...group, members });
    }
    return results;
  }

  async getFriendGroup(id: number): Promise<FriendGroupWithMembers | undefined> {
    const [group] = await db.select().from(friendGroups).where(eq(friendGroups.id, id));
    if (!group) return undefined;
    const members = await db.select().from(friendGroupMembers).where(eq(friendGroupMembers.groupId, id));
    return { ...group, members };
  }

  async updateFriendGroup(id: number, updates: Partial<InsertFriendGroup>): Promise<FriendGroup> {
    const [updated] = await db.update(friendGroups).set(updates).where(eq(friendGroups.id, id)).returning();
    return updated;
  }

  async deleteFriendGroup(id: number): Promise<void> {
    await db.delete(friendGroupMembers).where(eq(friendGroupMembers.groupId, id));
    await db.delete(friendGroups).where(eq(friendGroups.id, id));
  }

  async addFriendGroupMember(member: InsertFriendGroupMember): Promise<FriendGroupMember> {
    const [created] = await db.insert(friendGroupMembers).values(member).returning();
    return created;
  }

  async getFriendGroupMember(id: number): Promise<FriendGroupMember | undefined> {
    const [member] = await db.select().from(friendGroupMembers).where(eq(friendGroupMembers.id, id));
    return member;
  }

  async removeFriendGroupMember(id: number): Promise<void> {
    await db.delete(friendGroupMembers).where(eq(friendGroupMembers.id, id));
  }
}

export const storage = new DatabaseStorage();
