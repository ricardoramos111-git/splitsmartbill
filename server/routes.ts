import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { db } from "./db";
import { receipts, people, items, itemAssignments } from "@shared/schema";
import { eq } from "drizzle-orm";
import OpenAI from "openai";
import crypto from "crypto";
import { snapAutoGratPct, snapsToCommonPct } from "@shared/tip-utils";
import { registerObjectStorageRoutes, ObjectStorageService, objectStorageClient } from "./replit_integrations/object_storage";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const objectStorage = new ObjectStorageService();

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  registerObjectStorageRoutes(app);

  app.post("/api/receipt-image/upload", async (req, res) => {
    try {
      const { imageBase64 } = req.body;
      const receiptId = Number(req.body.receiptId);
      if (!imageBase64 || typeof imageBase64 !== "string") {
        return res.status(400).json({ message: "imageBase64 is required and must be a string" });
      }
      if (!receiptId || isNaN(receiptId)) {
        return res.status(400).json({ message: "Valid receiptId is required" });
      }
      if (!imageBase64.startsWith("data:image/")) {
        return res.status(400).json({ message: "Invalid image format" });
      }

      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");

      const contentType = imageBase64.match(/^data:(image\/\w+);base64,/)?.[1] || "image/jpeg";
      const ext = contentType.split("/")[1] || "jpg";
      const fileName = `receipt-${receiptId}-${Date.now()}.${ext}`;

      const privateDir = objectStorage.getPrivateObjectDir();
      const fullPath = `${privateDir}/uploads/${fileName}`;
      const pathParts = fullPath.startsWith("/") ? fullPath.slice(1).split("/") : fullPath.split("/");
      const bucketName = pathParts[0];
      const objectName = pathParts.slice(1).join("/");

      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);
      await file.save(buffer, { contentType, resumable: false });

      const objectPath = `/objects/uploads/${fileName}`;

      await db.update(receipts).set({ receiptImageUrl: objectPath }).where(eq(receipts.id, receiptId));

      res.json({ objectPath });
    } catch (error: any) {
      console.error("Error uploading receipt image:", error);
      res.status(500).json({ message: "Failed to upload receipt image" });
    }
  });

  // Receipts
  app.get(api.receipts.list.path, async (req, res) => {
    const allReceipts = await storage.getAllReceipts();
    res.json(allReceipts);
  });

  app.post(api.receipts.create.path, async (req, res) => {
    try {
      const input = api.receipts.create.input.parse(req.body);
      const hostToken = crypto.randomBytes(32).toString("hex");
      const receipt = await storage.createReceipt({ ...input, hostToken });
      res.status(201).json({ ...receipt, hostToken });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.get(api.receipts.get.path, async (req, res) => {
    const receipt = await storage.getReceipt(Number(req.params.id));
    if (!receipt) {
      return res.status(404).json({ message: "Receipt not found" });
    }
    res.json(receipt);
  });

  app.post("/api/receipts/:id/verify-host", async (req, res) => {
    const receiptId = Number(req.params.id);
    const { token } = req.body as { token: string };
    if (!token) {
      return res.status(400).json({ valid: false });
    }
    const storedToken = await storage.getReceiptHostToken(receiptId);
    if (storedToken && token === storedToken) {
      return res.json({ valid: true });
    }
    return res.json({ valid: false });
  });

  app.patch(api.receipts.update.path, async (req, res) => {
    try {
      const receiptId = Number(req.params.id);
      const storedToken = await storage.getReceiptHostToken(receiptId);
      const providedToken = req.headers["x-host-token"] as string | undefined;
      if (!providedToken || providedToken !== storedToken) {
        return res.status(403).json({ message: "Only the host can edit this receipt" });
      }
      const input = api.receipts.update.input.parse(req.body);
      const receipt = await storage.updateReceipt(receiptId, input);
      res.json(receipt);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.delete(api.receipts.delete.path, async (req, res) => {
    const receiptId = Number(req.params.id);
    await storage.deleteReceipt(receiptId);
    res.status(204).end();
  });

  // People
  app.post(api.people.create.path, async (req, res) => {
    try {
      const input = api.people.create.input.parse(req.body);
      const receiptId = Number(req.params.receiptId);
      const receipt = await storage.getReceipt(receiptId);
      const personInput = { ...input, receiptId };
      if (receipt && (receipt.autoGratuity || 0) > 0) {
        personInput.tipPercentage = 0;
        personInput.tipFixedAmount = 0;
      }
      const person = await storage.createPerson(personInput);
      res.status(201).json(person);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.patch(api.people.update.path, async (req, res) => {
    try {
      const input = api.people.update.input.parse(req.body);

      const personId = Number(req.params.id);
      const [person] = await db.select({ receiptId: people.receiptId, id: people.id }).from(people).where(eq(people.id, personId));
      if (!person) return res.status(404).json({ message: "Person not found" });

      const storedToken = await storage.getReceiptHostToken(person.receiptId);
      const providedToken = req.headers["x-host-token"] as string | undefined;
      const isHost = providedToken && providedToken === storedToken;

      const isTipChange = "tipPercentage" in input || "tipFixedAmount" in input || "tipMode" in input;
      const isPaidChange = "paidStatus" in input;

      if (isPaidChange && !isHost) {
        return res.status(403).json({ message: "Only the host can change payment status" });
      }

      if (isTipChange && !isHost) {
        const requestingPersonId = Number(req.headers["x-person-id"]);
        if (!requestingPersonId || requestingPersonId !== person.id) {
          return res.status(403).json({ message: "You can only change your own tip" });
        }
      }

      const updated = await storage.updatePerson(Number(req.params.id), input);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.post("/api/people/:id/claim", async (req, res) => {
    const personId = Number(req.params.id);
    if (isNaN(personId) || personId <= 0) {
      return res.status(400).json({ message: "Invalid person ID" });
    }
    const updated = await storage.claimPerson(personId);
    if (!updated) {
      const [existing] = await db.select().from(people).where(eq(people.id, personId));
      if (!existing) return res.status(404).json({ message: "Person not found" });
      return res.status(409).json({ message: "This person has already been claimed" });
    }
    res.json(updated);
  });

  app.delete(api.people.delete.path, async (req, res) => {
    await storage.deletePerson(Number(req.params.id));
    res.status(204).end();
  });

  // Items
  app.post(api.items.create.path, async (req, res) => {
    try {
      const input = api.items.create.input.parse(req.body);
      const item = await storage.createItem({ ...input, receiptId: Number(req.params.receiptId) });
      res.status(201).json(item);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.patch(api.items.update.path, async (req, res) => {
    try {
      const itemId = Number(req.params.id);
      const existingItem = await storage.getItem(itemId);
      if (!existingItem) return res.status(404).json({ message: "Item not found" });
      const storedToken = await storage.getReceiptHostToken(existingItem.receiptId);
      const hostToken = req.headers["x-host-token"];
      if (!hostToken || hostToken !== storedToken) {
        return res.status(403).json({ message: "Only the host can edit items" });
      }
      const input = api.items.update.input.parse(req.body);
      const item = await storage.updateItem(itemId, input);
      res.json(item);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.delete(api.items.delete.path, async (req, res) => {
    await storage.deleteItem(Number(req.params.id));
    res.status(204).end();
  });

  // Assignments
  app.post(api.assignments.set.path, async (req, res) => {
    try {
      let input = api.assignments.set.input.parse(req.body);
      const itemId = Number(req.params.itemId);
      const [item] = await db.select({ receiptId: items.receiptId }).from(items).where(eq(items.id, itemId));
      if (!item) return res.status(404).json({ message: "Item not found" });
      const storedToken = await storage.getReceiptHostToken(item.receiptId);
      const providedToken = req.headers["x-host-token"] as string | undefined;
      const isHost = providedToken && providedToken === storedToken;

      if (!isHost) {
        const personId = Number(req.headers["x-person-id"]);
        if (!personId) {
          return res.status(403).json({ message: "Person ID required to assign items" });
        }
        const currentAssignments = await db.select().from(itemAssignments).where(eq(itemAssignments.itemId, itemId));
        const currentIds = currentAssignments.map(a => a.personId);
        const newIds = input.personIds;
        const addedIds = newIds.filter(id => !currentIds.includes(id));
        const removedIds = currentIds.filter(id => !newIds.includes(id));
        const onlySelf = addedIds.every(id => id === personId) && removedIds.every(id => id === personId);
        if (!onlySelf) {
          return res.status(403).json({ message: "You can only assign items to yourself" });
        }
        const currentQtyMap: Record<string, number> = {};
        currentAssignments.forEach(a => { 
          currentQtyMap[String(a.personId)] = a.quantity || 1;
        });
        if (input.quantities) {
          for (const [k, v] of Object.entries(input.quantities)) {
            if (k !== String(personId) && v !== (currentQtyMap[k] ?? 1)) {
              return res.status(403).json({ message: "You can only set your own quantity" });
            }
          }
        }
        const mergedQuantities: Record<string, number> = {};
        for (const id of newIds) {
          const key = String(id);
          if (id === personId) {
            mergedQuantities[key] = input.quantities?.[key] ?? 1;
          } else {
            mergedQuantities[key] = currentQtyMap[key] ?? 1;
          }
        }
        input = { ...input, quantities: mergedQuantities };
      }

      const assignments = await storage.setAssignments(itemId, input.personIds, input.quantities);
      res.json(assignments);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  // Treats
  app.post(api.treats.set.path, async (req, res) => {
    try {
      const input = api.treats.set.input.parse(req.body);
      const itemId = Number(req.params.itemId);
      const [item] = await db.select({ receiptId: items.receiptId }).from(items).where(eq(items.id, itemId));
      if (!item) return res.status(404).json({ message: "Item not found" });
      const storedToken = await storage.getReceiptHostToken(item.receiptId);
      const providedToken = req.headers["x-host-token"] as string | undefined;
      if (!providedToken || providedToken !== storedToken) {
        return res.status(403).json({ message: "Only the host can set treats" });
      }
      const treatRecords = input.treats.map(t => ({
        itemId,
        recipientPersonId: t.recipientPersonId,
        payerPersonId: t.payerPersonId,
        quantity: t.quantity,
      }));
      const result = await storage.setTreats(itemId, treatRecords);
      res.json(result);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  // Friend Groups
  app.get("/api/friend-groups", async (req, res) => {
    const ownerId = req.headers["x-owner-id"] as string;
    if (!ownerId) return res.status(400).json({ message: "Owner ID required" });
    const groups = await storage.getFriendGroupsByOwner(ownerId);
    res.json(groups);
  });

  app.post("/api/friend-groups", async (req, res) => {
    try {
      const { name, ownerId } = req.body;
      if (!name || !ownerId) return res.status(400).json({ message: "Name and owner ID required" });
      const group = await storage.createFriendGroup({ name, ownerId });
      res.status(201).json(group);
    } catch (err) {
      res.status(500).json({ message: "Failed to create group" });
    }
  });

  app.patch("/api/friend-groups/:id", async (req, res) => {
    try {
      const ownerId = req.headers["x-owner-id"] as string;
      if (!ownerId) return res.status(400).json({ message: "Owner ID required" });
      const group = await storage.getFriendGroup(Number(req.params.id));
      if (!group) return res.status(404).json({ message: "Group not found" });
      if (group.ownerId !== ownerId) return res.status(403).json({ message: "Not your group" });
      const { name } = req.body;
      const updated = await storage.updateFriendGroup(Number(req.params.id), { name });
      res.json(updated);
    } catch {
      res.status(500).json({ message: "Failed to update group" });
    }
  });

  app.delete("/api/friend-groups/:id", async (req, res) => {
    const ownerId = req.headers["x-owner-id"] as string;
    if (!ownerId) return res.status(400).json({ message: "Owner ID required" });
    const group = await storage.getFriendGroup(Number(req.params.id));
    if (!group) return res.status(404).json({ message: "Group not found" });
    if (group.ownerId !== ownerId) return res.status(403).json({ message: "Not your group" });
    await storage.deleteFriendGroup(Number(req.params.id));
    res.status(204).end();
  });

  app.post("/api/friend-groups/:groupId/members", async (req, res) => {
    try {
      const ownerId = req.headers["x-owner-id"] as string;
      if (!ownerId) return res.status(400).json({ message: "Owner ID required" });
      const group = await storage.getFriendGroup(Number(req.params.groupId));
      if (!group) return res.status(404).json({ message: "Group not found" });
      if (group.ownerId !== ownerId) return res.status(403).json({ message: "Not your group" });
      const { name } = req.body;
      if (!name) return res.status(400).json({ message: "Name required" });
      const member = await storage.addFriendGroupMember({ groupId: Number(req.params.groupId), name });
      res.status(201).json(member);
    } catch {
      res.status(500).json({ message: "Failed to add member" });
    }
  });

  app.delete("/api/friend-group-members/:id", async (req, res) => {
    const ownerId = req.headers["x-owner-id"] as string;
    if (!ownerId) return res.status(400).json({ message: "Owner ID required" });
    const member = await storage.getFriendGroupMember(Number(req.params.id));
    if (!member) return res.status(404).json({ message: "Member not found" });
    const group = await storage.getFriendGroup(member.groupId);
    if (!group || group.ownerId !== ownerId) return res.status(403).json({ message: "Not your group" });
    await storage.removeFriendGroupMember(Number(req.params.id));
    res.status(204).end();
  });

  // OCR Receipt Scanning
  app.post("/api/scan-receipt", async (req, res) => {
    try {
      const { image } = req.body;
      if (!image || typeof image !== "string") {
        return res.status(400).json({ message: "Image data is required" });
      }

      if (!image.startsWith("data:image/")) {
        return res.status(400).json({ message: "Invalid image format. Please provide a valid image." });
      }

      const maxSize = 15 * 1024 * 1024; // 15MB
      if (image.length > maxSize) {
        return res.status(400).json({ message: "Image is too large. Please use a smaller photo." });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert receipt OCR parser. Your job is to extract every ordered item, its price, tax, and fees from a restaurant receipt image with extreme precision.

IMPORTANT: Some receipts have 30-50+ items. You MUST capture ALL of them. Do not stop early or summarize. Every single line item with a price must appear in your output.

CRITICAL RULES FOR READING PRICES:
- The price is ALWAYS the rightmost number on each item line.
- Read EVERY digit carefully. Count digits before and after the decimal point.
- Common price range for restaurant items: $1.00 – $200.00. If you see a price outside this range, re-read it.
- "$14.95" has 2 digits, a dot, then 2 digits. NEVER misread as "$1.495" or "$149.5".
- If a number has no decimal point (e.g., "1495"), insert the decimal before the last 2 digits → $14.95.
- Prices with commas: "1,299" means $12.99 (if 4+ digits) or $1,299.00 (rare, only for very expensive items). Use context.
- NEVER combine two separate prices into one number. If you see "12.99" next to "8.50", those are TWO different prices.

STEP-BY-STEP PROCESS:

STEP 1: READ THE ENTIRE RECEIPT top to bottom. Find the restaurant/business name, usually printed large at the top. If no name is found, use "Scanned Receipt".

STEP 2: FIND THE ITEMS SECTION — everything between the header info and "Subtotal" or "Total" line. This is where all ordered items live.

STEP 3: EXTRACT EACH ITEM:
   - Item NAME = text on the left side of each line
   - Item PRICE = the rightmost dollar amount on that same line
   - CRITICAL RULE: If a line has its OWN price on the right side, it is ALWAYS a separate item — even if it has no leading quantity number. Do NOT merge it with the previous or next item.
   - Only combine/merge lines when a line has NO price at all and the NEXT line has ONLY a price with NO item name (this means a long item name wrapped to two lines).
   - Example of WRAPPED name (ONE item):
       "1 Half Crab & Mussels & Shrimp C+M+S"
       "                              $69.99"
     → This is ONE item: name="Half Crab & Mussels & Shrimp C+M+S", price=69.99
     The second line has ONLY a price and no item name, so it is a continuation.
   - Example of TWO SEPARATE items (do NOT merge):
       "1 Spicy Crab Roll    $29.99"
       "  potatolitos         $5.99"
     → These are TWO items: {name="Spicy Crab Roll", price=29.99} and {name="potatolitos", price=5.99}
     The second line has its own price, so it is a separate item even without a leading quantity number.
   - CRITICAL: MODIFIER/ACCOMPANIMENT lines with NO price — If a line has NO price and the NEXT line has BOTH a name AND a price, the no-price line is a MODIFIER or accompaniment (e.g. "2 Glasses" under a sake item, "Side Salad" under an entree). SKIP IT — do NOT assign it the next item's price. Do NOT create an item for it.
   - Example of MODIFIER (skip the no-price line):
       "1 Hakutsuru Sayuri Nigori  $17.00"
       "  2 Glasses"
       "1 Tempura Roll             $10.50"
     → "2 Glasses" has NO price and the next line "Tempura Roll" has its OWN name AND price.
     → SKIP "2 Glasses". Output TWO items: {name="Hakutsuru Sayuri Nigori", price=17.00} and {name="Tempura Roll", price=10.50}
     → Do NOT output "2x Glasses" at $10.50 — that price belongs to Tempura Roll.
   - Every line in the items section that has a price IS an ordered item. Do NOT skip it.

STEP 4: HANDLE LEADING QUANTITY NUMBERS
   Many receipts show a number BEFORE the item name indicating quantity ordered:
   - "1 Coke         $4.99"  → name="Coke", price=4.99 (quantity 1, just use the item name without the "1")
   - "2 MC Hammered  $27.98" → name="2x MC Hammered", price=27.98 (quantity 2, the price is already the total for both)
   - "2 Sea Bass     $69.98" → name="2x Sea Bass", price=69.98
   - "1 Blue Mojito  $13.99" → name="Blue Mojito", price=13.99
   RULES:
   - If the leading number is "1", DROP it from the name (just use the item name).
   - If the leading number is 2 or more, PREFIX the name with "2x " (e.g., "2x MC Hammered"). The price shown is ALREADY the total — do NOT multiply.
   - If there is NO leading number, the item has quantity 1. Just use the name as-is.
   - CRITICAL: A leading number does NOT mean "skip this item". Every line with a price is an ordered item.
   - EXCEPTION FOR DISCOUNT LINES: If a line has a NEGATIVE price (discount/credit), the leading number is almost always part of the item NAME, NOT a quantity. For example, "10 Tacos Discount -$1.00" means the item name is "10 Tacos Discount" and the price is -$1.00. The "10" refers to a menu price tier (e.g. the "$10 Tacos" menu item), NOT 10 units. Keep the full name including the number. Each such line on the receipt is ONE discount of -$1.00.

STEP 5: HANDLE OTHER QUANTITY FORMATS
   - "Burger" with "Qty: 2" or "x2" nearby → look for the LINE TOTAL, use that as price
   - If only a unit price is shown (e.g., "Burger $12.99, Qty 2" with no total), multiply: name="2x Burger", price=25.98
   - "2 @ $12.99 = $25.98" → name="2x Burger", price=25.98

STEP 6: HANDLE MODIFIERS & ADD-ONS
   - Indented or smaller text like "Add Bacon +$2.00", "Extra Cheese $1.50", "No Onions" (no price = skip)
   - Items with a price → include as separate items
   - Items with no price or "$0.00" → skip entirely

STEP 7: HANDLE SPECIAL RECEIPT FORMATS
   - Some receipts show items in columns or tables — read each row carefully
   - "Happy Hour" or discounted prices: use the FINAL charged price, not the original
   - Combo meals: if listed as one line with one price, keep as one item
   - "VOID" or struck-through items → skip entirely
   - Bar tabs: each drink is a separate item

STEP 8: FIND TAX
   - Look AFTER "Subtotal" for: "Tax", "Sales Tax", "HST", "GST", "PST", "VAT", "State Tax", "Local Tax", "City Tax"
   - If multiple tax lines exist, ADD them together into one total tax value
   - If no tax line → tax = 0

STEP 9: FIND SERVICE FEES AND AUTO GRATUITY (LOOK CAREFULLY — these often appear BETWEEN the subtotal and total lines)
   Scan the area AFTER "Subtotal" and BEFORE/AROUND "Total" for ALL of these:

   A) AUTO GRATUITY (return separately in "autoGratuity" field — NOT in serviceFee):
   - "Auto Gratuity", "Auto Grat", "Autograt", "Mandatory Gratuity", "Required Gratuity", "Gratuity" (when it has a dollar amount, not a suggestion)
   - Percentage-based mandatory tips: "18% for 6+", "20% Gratuity", "18.00%", or any line showing a percentage with a dollar amount between subtotal and total
   - IMPORTANT: Lines labeled "TIP" or "XX% TIP" that appear BETWEEN the subtotal and total lines WITH a charged dollar amount are AUTO GRATUITY — they are mandatory tips added by the restaurant, NOT voluntary tips. Example: "20% TIP  51.69" appearing after subtotal and before total = autoGratuity of 51.69. The receipt may also say something like "a 20% tip has been added for parties of X or more" — this confirms it is mandatory.
   - If the receipt states a percentage for the auto gratuity (e.g. "20% TIP", "18% Gratuity"), return that stated percentage as an integer in "autoGratuityStatedPercent" (e.g. 20). If no percentage is stated, return 0.
   - Only skip tip lines that are SUGGESTIONS with no charged amount (e.g. "Suggested Tip: 18% = $X", "Tip Guide", tip percentage tables at the bottom).
   - This is a mandatory tip added by the restaurant. Return its value ONLY in the "autoGratuity" field.
   - Do NOT also put this amount in serviceFee — auto gratuity and service fee are separate fields.
   - Do NOT forget this — it is often printed in BOLD between subtotal and tax.

   B) SERVICE FEES (return in "serviceFee" field — add all together):
   - "Service Charge", "Service Fee", "Svc Chg", "Delivery Fee", "Convenience Fee"
   - City-mandated fees: "Health Mandate", "SF Health Mandate", "Healthy SF", "Health Surcharge", "Employee Health", "Living Wage", "Living Wage Surcharge", "Benefits Charge", "Wellness Surcharge", "City Mandate", "SF Mandate", "Employer Mandate", "Healthcare Surcharge"
   - Employee benefit fees: "Employee Benefits", "Emp Benefits", "Staff Benefits", "Employee Benefit"
   - Add all non-gratuity fee lines together into ONE total serviceFee value.

   - Do NOT include voluntary tip suggestions ("Suggested Tip: 18% = $X")
   - Do NOT include the "Total" or "Grand Total"

STEP 10: INCLUDE DISCOUNTS AND CREDITS
   - If the receipt has discount or credit lines (e.g. "Tacos Discount -$1.00", "Happy Hour -$2.50", "Manager Comp -$5.00", "Loyalty Discount -$3.00"), include them as regular items with NEGATIVE prices
   - Use the exact name from the receipt and a negative price (e.g. -1.00)
   - Do NOT skip these lines — they reduce the total and must be included
   - CRITICAL: Discount lines often appear INTERSPERSED among regular items — one discount line right after the item it discounts. Scan the ENTIRE items section top to bottom. Every line with a negative price or a minus sign is a discount.
   - Each discount line on the receipt = one item in your output. If you see 14 separate discount lines, output 14 separate discount items.
   - Leading numbers on discount lines are part of the NAME (e.g. "10 Tacos Discount" = name is "10 Tacos Discount"), NOT a quantity. See Step 4 exception.
   - Summary-level discount lines (e.g. "Total Discounts -$5.00") that aggregate multiple individual discounts should be skipped if the individual discounts are already listed

ABSOLUTELY EXCLUDE — these are NOT ordered items:
- Subtotal, Sub-Total, Sub Total, Food Total, Drink Total
- Tax, Sales Tax, HST, GST, PST, VAT (any tax line)
- Total, Grand Total, Balance Due, Amount Due, Amount Owed
- Voluntary tip suggestions only: "Suggested Tip", "Tip Guide", tip percentage tables (BUT if a "Tip" or "XX% Tip" line has a CHARGED dollar amount between subtotal and total, it is auto gratuity — capture it in autoGratuity, do NOT exclude it)
- Change, Cash, Visa, Mastercard, Amex, Debit, Credit card lines
- Payment, Paid, Tendered, Auth#, Approval, Transaction#
- Coupons, Promotions, Rewards, Points (but NOT discount line items — those are items with negative prices)
- Table #, Server, Cashier, Check #, Order #, Guest #
- Date, Time, Receipt #, Store #, Phone number, Address, Website
- "Thank you", "Come again", marketing messages
- Auto Gratuity / mandatory gratuity / percentage-based tips (these go in autoGratuity, NOT items or serviceFee): Auto Gratuity, Auto Grat, Mandatory Gratuity, "18% for 6+", percentage-based gratuity lines
- Service fees and surcharges (these go in serviceFee, NOT items or autoGratuity): Service Charge, Service Fee, Svc Chg, Health Mandate, SF Health Mandate, SF Mandate, Healthy SF, Health Surcharge, Employee Health, Employee Benefits, Emp Benefits, Staff Benefits, Living Wage, Living Wage Surcharge, Benefits Charge, Wellness Surcharge, City Mandate, Employer Mandate, Healthcare Surcharge

FINAL VALIDATION (MANDATORY — do this carefully):
1. Find the printed "Subtotal" on the receipt. Record it as "receipt_subtotal".
2. Sum all your extracted item prices (including negative discount items). Record this as "computed_subtotal".
3. Compare receipt_subtotal vs computed_subtotal:
   - If they match within $0.50 → good.
   - If the difference equals your serviceFee (or a portion of it) → this means the receipt's subtotal includes some fees. That is OK — keep your items as-is.
   - If neither of the above → you likely misread a price or missed an item. Go back and re-read EVERY price character by character. Check for items you may have skipped or prices you may have misread. Correct errors and recompute.
4. Verify no item has a suspiciously high price (over $300) or suspiciously low positive price ($0.01) — re-check those.
5. DOUBLE-CHECK: Did you capture Auto Gratuity / mandatory gratuity? Look between subtotal and total for ANY line with a percentage AND a charged dollar amount — including lines labeled "TIP", "XX% TIP", "Gratuity", or "Auto Grat". If a tip/gratuity line has a real dollar amount and is part of the bill total calculation, it is auto gratuity — add it to the "autoGratuity" field (NOT serviceFee). Also check for fine print mentioning "added for parties of X or more" — this confirms it is mandatory.
6. Find the receipt's printed "Total" or "Grand Total" or "Balance Due" or "Amount Due" line. Record this as "receipt_total". This is the final amount the customer pays.
7. Include BOTH subtotals and the total in your output so we can verify accuracy.

PRICE FORMAT: Return all prices as DECIMAL DOLLAR amounts (e.g., 12.99 NOT 1299).

Return ONLY valid JSON — no markdown, no backticks, no explanation:
{
  "title": "Restaurant Name",
  "items": [
    { "name": "Item Name", "price": 12.99 }
  ],
  "tax": 3.50,
  "serviceFee": 0.00,
  "autoGratuity": 0.00,
  "autoGratuityStatedPercent": 0,
  "receipt_subtotal": 45.97,
  "computed_subtotal": 45.97,
  "receipt_total": 52.47
}`
          },
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: {
                  url: image.startsWith("data:") ? image : `data:image/jpeg;base64,${image}`,
                  detail: "high",
                },
              },
              {
                type: "text",
                text: "Read this receipt very carefully, character by character. Extract EVERY single ordered item with its exact price — do not skip any item that has a price next to it. Pay close attention to: 1) Leading quantity numbers — lines like '1 Coke $4.99' or '2 Sea Bass $69.98' start with a quantity; the number before the item name is the quantity, NOT a reason to skip the item. 2) Items WITHOUT a quantity number — some items appear without a leading number (e.g., 'potatolitos $5.99'). If a line has its own price, it is ALWAYS a separate item. Do NOT merge it with the item above or below. 3) Wrapped lines — ONLY combine lines when a line has NO price and the price appears on the next line. If BOTH lines have prices, they are separate items. 4) Decimal points — $14.95 has exactly 2 digits after the decimal. 5) Similar-looking characters — 0 vs O, 1 vs l, 5 vs S. Verify your item total matches the receipt's subtotal."
              }
            ],
          },
        ],
        max_tokens: 16000,
        temperature: 0,
      });

      if (response.choices[0]?.finish_reason === "length") {
        console.log("[OCR] WARNING: Response was truncated (hit max_tokens). Large receipt may have lost items.");
      }

      const skipPatterns = /^(subtotal|sub[\s-]?total|food total|drink total|bar total|total|grand total|balance|balance due|amount due|amount owed|change due|cash$|visa$|mastercard$|amex$|discover$|debit$|credit card|payment$|paid$|tendered|auth#|approval|transaction#|merchant|grat(uity)?\b|suggested tip|tip guide|tip(\s*\$|$)|\d+%\s*(tip|grat(uity)?|auto\s*grat(uity)?)|mandatory\s*grat(uity)?|coupon$|promo|reward|points$|check ?#|receipt ?#|store ?#|thank you|come again|www\.|http|auto grat|service (charge|fee)|svc chg|health mandate|healthy sf|health surcharge|employee health|employee benefits?|emp benefits?|staff benefits?|living wage|benefits charge|wellness surcharge|city mandate|sf mandate|employer mandate|healthcare surcharge|delivery fee|convenience fee)/i;

      const serviceFeePatterns = /^(service (charge|fee)|svc chg|health mandate|healthy sf|health surcharge|employee health|employee benefits?|emp benefits?|staff benefits?|living wage|benefits charge|wellness surcharge|city mandate|sf mandate|employer mandate|healthcare surcharge|delivery fee|convenience fee)/i;

      const gratuityPatterns = /^(\d+%\s*)?(auto\s*grat(uity)?|mandatory\s*grat(uity)?|gratuity|grat\b|tip(?!\s*guide))\b/i;

      const parseOcrResponse = (content: string) => {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error("No JSON found in response");
        const parsed = JSON.parse(jsonMatch[0]);

        const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
        const mappedItems = rawItems
          .map((item: any) => {
            const name = String(item.name || "Unknown Item").trim();
            const price = Number(item.price) || 0;
            return { name, price: Math.round(price * 100) };
          });
        let filteredFeeTotal = 0;
        let filteredGratTotal = 0;
        const filteredItems = mappedItems
          .filter((item: { name: string; price: number }) => {
            if (item.price === 0) return false;
            if (item.price <= -100000 || item.price >= 100000) return false;
            if (item.name.length === 0) return false;
            if (skipPatterns.test(item.name)) {
              console.log(`[OCR] Filtered out by skipPatterns: "${item.name}" ($${(item.price/100).toFixed(2)})`);
              if (item.price > 0 && serviceFeePatterns.test(item.name)) {
                filteredFeeTotal += item.price;
                console.log(`[OCR] Captured as potential service fee: "${item.name}" ($${(item.price/100).toFixed(2)})`);
              } else if (item.price > 0 && gratuityPatterns.test(item.name)) {
                filteredGratTotal += item.price;
                console.log(`[OCR] Captured as potential auto-gratuity: "${item.name}" ($${(item.price/100).toFixed(2)})`);
              }
              return false;
            }
            return true;
          });

        const discountItems = filteredItems.filter((i: { price: number }) => i.price < 0);
        const positiveItems = filteredItems.filter((i: { price: number }) => i.price > 0);
        console.log(`[OCR] Parsed ${positiveItems.length} regular items + ${discountItems.length} discount items (total discounts: $${(discountItems.reduce((s: number, i: { price: number }) => s + i.price, 0) / 100).toFixed(2)})`);
        if (discountItems.length > 0) {
          discountItems.forEach((d: { name: string; price: number }) => console.log(`[OCR]   Discount: "${d.name}" $${(d.price/100).toFixed(2)}`));
        }

        const receiptSubtotal = Math.round((Number(parsed.receipt_subtotal) || 0) * 100);
        const computedSubtotal = Math.round((Number(parsed.computed_subtotal) || 0) * 100);
        const itemSum = filteredItems.reduce((s: number, i: { price: number }) => s + i.price, 0);

        let autoGratuity = Math.round((Number(parsed.autoGratuity) || 0) * 100);
        let serviceFee = Math.round((Number(parsed.serviceFee) || 0) * 100);
        if (serviceFee === 0 && filteredFeeTotal > 0) {
          console.log(`[OCR] Recovering service fee from filtered items: $${(filteredFeeTotal/100).toFixed(2)}`);
          serviceFee = filteredFeeTotal;
        }
        if (autoGratuity === 0 && filteredGratTotal > 0) {
          console.log(`[OCR] Recovering auto-gratuity from filtered items: $${(filteredGratTotal/100).toFixed(2)}`);
          autoGratuity = filteredGratTotal;
        }
        const tax = Math.round((Number(parsed.tax) || 0) * 100);
        const receiptTotal = Math.round((Number(parsed.receipt_total) || 0) * 100);
        if (autoGratuity === 0 && receiptTotal > 0) {
          const gap = receiptTotal - (itemSum + tax + serviceFee);
          if (gap > 0) {
            const snappedPct = snapsToCommonPct(gap, itemSum, serviceFee, tax);
            if (snappedPct !== null) {
              console.log(`[OCR] Recovering auto-gratuity from total gap: $${(gap/100).toFixed(2)} (${snappedPct}% of items)`);
              autoGratuity = gap;
            } else {
              console.log(`[OCR] Total gap of $${(gap/100).toFixed(2)} does not snap to a common tip percentage — skipping recovery`);
            }
          }
        }
        const statedPct = Number(parsed.autoGratuityStatedPercent) || 0;
        const autoGratuityPercent = statedPct > 0
          ? statedPct
          : snapAutoGratPct(autoGratuity, itemSum, serviceFee, tax);

        return {
          title: parsed.title || "Scanned Receipt",
          items: filteredItems,
          tax,
          serviceFee,
          autoGratuity,
          autoGratuityPercent,
          receiptSubtotal,
          computedSubtotal,
          receiptTotal,
          itemSum,
          rawCount: rawItems.length,
        };
      };

      const content = response.choices[0]?.message?.content || "";

      let result;
      try {
        result = parseOcrResponse(content);
      } catch {
        return res.status(422).json({ message: "Could not parse receipt. Please try again with a clearer photo." });
      }

      const subtotalDiff = Math.abs(result.itemSum - result.receiptSubtotal);
      const computedVsItemDiff = Math.abs(result.computedSubtotal - result.itemSum);
      console.log(`[OCR] First attempt: ${result.items.length} items (${result.rawCount} raw from AI), itemSum=$${(result.itemSum/100).toFixed(2)}, computedSubtotal=$${(result.computedSubtotal/100).toFixed(2)}, receiptSubtotal=$${(result.receiptSubtotal/100).toFixed(2)}, receiptTotal=$${(result.receiptTotal/100).toFixed(2)}, diff=$${(subtotalDiff/100).toFixed(2)}, computedVsItemDiff=$${(computedVsItemDiff/100).toFixed(2)}, tax=$${(result.tax/100).toFixed(2)}, serviceFee=$${(result.serviceFee/100).toFixed(2)}, autoGratuity=$${(result.autoGratuity/100).toFixed(2)}`);

      if (computedVsItemDiff > 50) {
        console.log(`[OCR] WARNING: AI computed_subtotal ($${(result.computedSubtotal/100).toFixed(2)}) differs from server itemSum ($${(result.itemSum/100).toFixed(2)}) by $${(computedVsItemDiff/100).toFixed(2)} — possible item filtering mismatch`);
      }

      const diffAccountingForFees = Math.abs(result.itemSum + result.serviceFee - result.receiptSubtotal);
      const subtotalIncludesFees = result.serviceFee > 0 && diffAccountingForFees < 100;
      if (subtotalIncludesFees) {
        console.log(`[OCR] Receipt subtotal appears to include service fees (itemSum + serviceFee ≈ receiptSubtotal). No mismatch.`);
      }
      const shouldRetry = result.receiptSubtotal > 0 && subtotalDiff > 50 && !subtotalIncludesFees;
      if (shouldRetry) {
        console.log(`[OCR] Subtotal mismatch ($${(subtotalDiff/100).toFixed(2)} > $0.50), retrying...`);
        try {
          const retryResponse = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
              {
                role: "system",
                content: `You are re-reading a receipt because your previous attempt had errors.

PREVIOUS ATTEMPT RESULTS:
- Your items summed to $${(result.itemSum/100).toFixed(2)}
- The receipt's printed subtotal is $${(result.receiptSubtotal/100).toFixed(2)}
- Difference: $${(subtotalDiff/100).toFixed(2)}
- You found ${result.items.length} items

INSTRUCTIONS:
1. Re-read the ENTIRE receipt image from top to bottom, character by character.
2. Extract EVERY item line that has a price — do NOT skip any.
3. Read each price digit by digit: "$14.95" not "$1.495".
4. Items with leading quantity "1" → drop the "1" from the name. Quantity 2+ → prefix with "2x".
5. DISCOUNT LINES: Include ALL discount/credit items as negative prices. EACH discount line on the receipt = one item in your output. Leading numbers on discount lines are part of the NAME, not a quantity (e.g. "10 Tacos Discount -$1.00" → name="10 Tacos Discount", price=-1.00). Count every single discount line — they are often interspersed among regular items.
6. MODIFIER LINES WITH NO PRICE: If a line has NO price and the NEXT line has BOTH a name AND a price, the no-price line is a modifier/accompaniment (e.g. "2 Glasses" under a sake item). SKIP IT entirely — do NOT assign it the next item's price. Only merge a no-price line with the next line if the next line has ONLY a price and NO item name (wrapped name).
7. EXCLUDE from items: subtotal, tax, total, voluntary tip suggestions, service fees, payment lines, table/server info. BUT if a "Tip" or "XX% Tip" line has a CHARGED dollar amount between subtotal and total, it is auto gratuity — capture it in autoGratuity.
8. Tax goes in "tax" field. Service fees / health mandates go in "serviceFee" field. Auto gratuity / mandatory gratuity / percentage-based mandatory tips (e.g. "18% for 6+", "20% TIP $51.69") go in "autoGratuity" field ONLY — NOT in serviceFee. A "TIP" line with a real dollar amount between subtotal and total IS auto gratuity.
9. Your computed_subtotal MUST match the receipt's printed subtotal within $0.50.
10. Find the receipt's printed "Total" or "Grand Total" or "Balance Due" line and record it as "receipt_total".

Return ONLY valid JSON:
{"title":"...","items":[{"name":"...","price":0.00}],"tax":0.00,"serviceFee":0.00,"autoGratuity":0.00,"autoGratuityStatedPercent":0,"receipt_subtotal":0.00,"computed_subtotal":0.00,"receipt_total":0.00}`
              },
              {
                role: "user",
                content: [
                  {
                    type: "image_url",
                    image_url: {
                      url: image.startsWith("data:") ? image : `data:image/jpeg;base64,${image}`,
                      detail: "high",
                    },
                  },
                  {
                    type: "text",
                    text: "Re-read this receipt carefully from top to bottom. Your previous attempt had price errors or missed items. Go character by character on every price. Make sure you capture EVERY single item line that has a price. Verify your item sum matches the receipt's printed subtotal."
                  }
                ],
              },
            ],
            max_tokens: 16000,
            temperature: 0,
          });

          const retryContent = retryResponse.choices[0]?.message?.content || "";
          try {
            const retryResult = parseOcrResponse(retryContent);
            const retryDiff = Math.abs(retryResult.itemSum - retryResult.receiptSubtotal);
            console.log(`[OCR] Retry: ${retryResult.items.length} items, itemSum=$${(retryResult.itemSum/100).toFixed(2)}, receiptSubtotal=$${(retryResult.receiptSubtotal/100).toFixed(2)}, diff=$${(retryDiff/100).toFixed(2)}, tax=$${(retryResult.tax/100).toFixed(2)}, serviceFee=$${(retryResult.serviceFee/100).toFixed(2)}`);

            if (retryDiff < subtotalDiff) {
              console.log(`[OCR] Retry improved accuracy (diff $${(retryDiff/100).toFixed(2)} < $${(subtotalDiff/100).toFixed(2)}), using retry result`);
              result = retryResult;
            } else {
              console.log(`[OCR] Retry did not improve, keeping first result`);
            }
          } catch {
            console.log(`[OCR] Retry parse failed, keeping first result`);
          }
        } catch (retryErr) {
          console.log(`[OCR] Retry API call failed, keeping first result`);
        }
      }

      const finalResult = {
        title: result.title,
        items: result.items,
        tax: result.tax,
        serviceFee: result.serviceFee,
        autoGratuity: result.autoGratuity,
        autoGratuityPercent: result.autoGratuityPercent,
      };

      console.log(`[OCR] Final: "${result.title}" — ${result.items.length} items, tax=$${(result.tax/100).toFixed(2)}, serviceFee=$${(result.serviceFee/100).toFixed(2)}, autoGratuity=$${(result.autoGratuity/100).toFixed(2)} (${result.autoGratuityPercent}%)`);
      res.json(finalResult);
    } catch (err: any) {
      console.error("OCR error:", err);
      res.status(500).json({ message: "Failed to scan receipt. Please try again." });
    }
  });

  await seedDatabase();

  return httpServer;
}

async function seedDatabase() {
  try {
    const existing = await db.select().from(receipts).limit(1);
    if (existing.length === 0) {
      const receipt = await storage.createReceipt({
        title: "Dinner at Luigi's",
        tax: 450, // $4.50
        serviceFee: 1000 // $10.00
      });

      const alice = await storage.createPerson({ receiptId: receipt.id, name: "Alice", tipPercentage: 20 });
      const bob = await storage.createPerson({ receiptId: receipt.id, name: "Bob", tipPercentage: 15 });
      const charlie = await storage.createPerson({ receiptId: receipt.id, name: "Charlie", tipPercentage: 18 });

      const pizza = await storage.createItem({ receiptId: receipt.id, name: "Margherita Pizza", price: 1800 });
      const pasta = await storage.createItem({ receiptId: receipt.id, name: "Carbonara", price: 1600 });
      const wine = await storage.createItem({ receiptId: receipt.id, name: "Bottle of Red Wine", price: 3200 });

      // Alice had pizza
      await storage.setAssignments(pizza.id, [alice.id]);
      
      // Bob had pasta
      await storage.setAssignments(pasta.id, [bob.id]);
      
      // Everyone shared the wine
      await storage.setAssignments(wine.id, [alice.id, bob.id, charlie.id]);
    }
  } catch (error) {
    console.error("Failed to seed database:", error);
  }
}
