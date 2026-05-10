const STORAGE_KEY = "splitsmart_host_tokens";

function getHostTokens(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function markReceiptAsOwned(receiptId: number, hostToken: string): void {
  const tokens = getHostTokens();
  tokens[String(receiptId)] = hostToken;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

export function isReceiptOwner(receiptId: number): boolean {
  return String(receiptId) in getHostTokens();
}

export function getHostToken(receiptId: number): string | undefined {
  return getHostTokens()[String(receiptId)];
}

export function removeHostToken(receiptId: number): void {
  const tokens = getHostTokens();
  delete tokens[String(receiptId)];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

export function clearAllHostTokens(): void {
  localStorage.removeItem(STORAGE_KEY);
}

const MY_PERSON_KEY = "splitsmart_my_persons";

function getMyPersons(): Record<string, number> {
  try {
    const raw = localStorage.getItem(MY_PERSON_KEY);
    if (raw) return JSON.parse(raw);
    const legacy = localStorage.getItem("splitsmart_guest_persons");
    if (legacy) return JSON.parse(legacy);
    return {};
  } catch {
    return {};
  }
}

export function markMyPerson(receiptId: number, personId: number): void {
  const persons = getMyPersons();
  persons[String(receiptId)] = personId;
  localStorage.setItem(MY_PERSON_KEY, JSON.stringify(persons));
}

export function getMyPersonId(receiptId: number): number | undefined {
  return getMyPersons()[String(receiptId)];
}

export function markGuestPerson(receiptId: number, personId: number): void {
  markMyPerson(receiptId, personId);
}

export function getGuestPersonId(receiptId: number): number | undefined {
  return getMyPersonId(receiptId);
}

export function getHostPerson(receipt: { hostPersonId?: number | null; people: { id: number; name: string }[] }) {
  if (receipt.hostPersonId) {
    const found = receipt.people.find(p => p.id === receipt.hostPersonId);
    if (found) return found;
  }
  return receipt.people.length > 0 ? receipt.people[0] : null;
}

const OWNER_ID_KEY = "splitsmart_owner_id";

export function getOwnerId(): string {
  let id = localStorage.getItem(OWNER_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(OWNER_ID_KEY, id);
  }
  return id;
}
