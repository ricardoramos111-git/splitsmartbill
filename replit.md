# SplitSmart - Receipt Bill Splitter

## Overview

SplitSmart is a web application for splitting restaurant bills among friends. Users create a receipt, add people and menu items, then assign items to people. The app calculates each person's share including their portion of tax, service fees, and individual tip percentages. All monetary values are stored in cents (integers) in the backend and converted to dollars for display on the frontend.

The app follows a monorepo structure with a React frontend, Express backend, PostgreSQL database, and a shared directory for schemas and route definitions used by both sides.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Directory Structure
- `client/` — React SPA (Vite-powered)
- `server/` — Express API server
- `shared/` — Shared types, schemas, and route contracts (used by both client and server)
- `migrations/` — Drizzle-generated database migrations
- `script/` — Build scripts

### Frontend Architecture
- **Framework**: React with TypeScript
- **Routing**: Wouter (lightweight client-side router)
- **State/Data Fetching**: TanStack React Query with 2-second polling for collaborative editing
- **UI Components**: Shadcn/ui (new-york style) built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (emerald/teal color scheme)
- **Animations**: Framer Motion
- **Fonts**: Inter (body), Plus Jakarta Sans (display)
- **PWA**: vite-plugin-pwa with Workbox for service worker generation, offline caching, and app installability
- **Path aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

Key pages:
- `HomePage` — Landing page with receipt creation dialog, history link, and friend groups link
- `ReceiptPage` — Main receipt view with tabs for items, people, and split summary (includes paid status toggle, Apple Pay button, and host-only "Split to others" action on person rows to redistribute item quantities)
- `HistoryPage` — Receipt history with payment tracking per person
- `AddGuestsPage` — Add guests via manual entry, SMS, or QR code
- `JoinReceiptPage` — Guest name entry page when joining via QR/SMS link
- `FriendGroupsPage` — Create and manage friend groups with members

### Backend Architecture
- **Framework**: Express 5 on Node.js
- **Language**: TypeScript, run with `tsx`
- **API Pattern**: RESTful JSON API under `/api/` prefix
- **Route Contract**: Shared route definitions in `shared/routes.ts` define method, path, Zod input/output schemas — used by both server handlers and client hooks
- **Storage Layer**: `IStorage` interface in `server/storage.ts` with `DatabaseStorage` implementation using Drizzle ORM
- **Dev Server**: Vite middleware for HMR in development; static file serving in production

### Database
- **Database**: PostgreSQL (required via `DATABASE_URL` environment variable)
- **ORM**: Drizzle ORM with `drizzle-zod` for schema-to-validation integration
- **Schema Push**: `npm run db:push` uses `drizzle-kit push` (no migration files needed for development)

### Data Model (6 tables)
1. **receipts** — `id`, `title`, `tax` (cents), `serviceFee` (cents), `autoGratuity` (cents, default 0 — mandatory restaurant tip from OCR), `tableTipAmount` (integer, default 0 — table-wide tip: cents when mode="fixed", percentage integer when mode="percentage"), `tableTipMode` (text, "fixed"|"percentage", default "fixed"), `tableTipSplitMethod` (text, "even"|"proportional", default "even" — how table tip is distributed: even=equal per person, proportional=based on each person's item share), `creditCardFeePercent` (integer, percentage x100 e.g. 350=3.5%), `creditCardFeeFlat` (cents, flat dollar CC fee), `creditCardFeeMode` ("percentage"|"fixed"), `taxOnCcFee` (boolean, default false), `tipIncludedInFee` (boolean, default false — legacy, superseded by autoGratuity), `hostToken`, `hostPersonId` (nullable integer — explicit host person; falls back to `people[0]` when null), `receiptImageUrl` (object storage path), `createdAt`
2. **people** — `id`, `receiptId`, `name`, `tipPercentage` (integer, default 20), `tipFixedAmount` (cents, default 0), `tipMode` ("percentage"|"fixed"), `paidStatus` (boolean, default false), `claimed` (boolean, default false — tracks whether a guest has claimed this person via the join flow)
3. **items** — `id`, `receiptId`, `name`, `price` (cents)
4. **item_assignments** — `id`, `itemId`, `personId`, `quantity` (integer, default 1) (many-to-many linking items to people with quantity-based splitting)
5. **friend_groups** — `id`, `name`, `ownerId` (device UUID from localStorage), `createdAt`
6. **friend_group_members** — `id`, `groupId`, `name`

### API Endpoints
- `GET /api/receipts` — List all receipts (with people, items, assignments)
- `POST /api/receipts` — Create receipt
- `GET /api/receipts/:id` — Get full receipt (with people, items, assignments)
- `PATCH /api/receipts/:id` — Update receipt fields
- `POST /api/people` — Add person to receipt
- `PATCH /api/people/:id` — Update person
- `DELETE /api/people/:id` — Remove person
- `POST /api/people/:id/claim` — Claim an unclaimed person (guest join flow)
- `POST /api/items` — Add item to receipt
- `PATCH /api/items/:id` — Update item
- `DELETE /api/items/:id` — Remove item
- `PUT /api/items/:id/assignments` — Set item assignments (replace all assignments for an item)
- `POST /api/scan-receipt` — OCR receipt scanning via OpenAI Vision (accepts base64 image, returns parsed items/tax/fees)
- `POST /api/receipt-image/upload` — Upload original receipt photo to object storage (accepts base64 image + receiptId)
- `GET /objects/:dir/:file` — Serve files from object storage
- `GET /api/friend-groups` — List friend groups for owner (requires x-owner-id header)
- `POST /api/friend-groups` — Create friend group
- `PATCH /api/friend-groups/:id` — Update friend group name
- `DELETE /api/friend-groups/:id` — Delete friend group
- `POST /api/friend-groups/:groupId/members` — Add member to group
- `DELETE /api/friend-group-members/:id` — Remove member from group

### Key Design Decisions
- **Shared route contracts**: The `shared/routes.ts` file defines API routes with Zod schemas, ensuring type safety between client and server without code generation
- **Cents-based currency**: All monetary values stored as integers (cents) to avoid floating-point issues. Frontend converts to/from dollars for display
- **Per-person tip percentage**: Tip is stored per person (not per receipt), allowing different tip amounts
- **Quantity-based splitting**: Each item assignment has a quantity (default 1). When quantities differ, items split proportionally by quantity instead of equally. Hosts can edit quantities via prompt UI; non-hosts can only set their own quantity
- **No authentication**: The app is designed for quick, anonymous use — "No sign up required. Just create and share"
- **Polling for sync**: Uses 2-second refetch interval on receipt data for lightweight collaborative editing
- **Pay Host**: Guests see a "You owe $X to [Host]" card on the Bill Summary tab with a "Pay [Host]" button that opens a modal with Venmo, Apple Cash (via Messages), copy amount/host, and mark-as-paid options. Host is identified via `getHostPerson(receipt)` helper — uses `receipt.hostPersonId` if set, falls back to `receipt.people[0]`. Card hidden for hosts, $0 totals, and already-paid guests.
- **Transfer Host**: Host can reassign the "pay to" person via dropdown menu → "Transfer Host". Updates `hostPersonId` on the receipt. This changes who guests are told to pay, not who has editing privileges (that's controlled by `hostToken`).

### Build System
- **Development**: `tsx server/index.ts` with Vite middleware for HMR
- **Production Build**: Vite builds client to `dist/public/`, esbuild bundles server to `dist/index.cjs`. vite-plugin-pwa generates `sw.js` and workbox runtime in `dist/public/`
- **Build script** (`script/build.ts`): Uses an allowlist approach — specified dependencies are bundled, others are kept external

## External Dependencies

### Database
- **PostgreSQL** — Required. Connection via `DATABASE_URL` environment variable. Uses `connect-pg-simple` for session storage and `pg` Pool for connections.

### Key NPM Packages
- **drizzle-orm** + **drizzle-kit** — Database ORM and migration tooling
- **express** v5 — HTTP server
- **zod** + **drizzle-zod** — Runtime validation and schema generation
- **@tanstack/react-query** — Server state management
- **wouter** — Client-side routing
- **framer-motion** — Animations
- **shadcn/ui** ecosystem (Radix UI, class-variance-authority, tailwind-merge, clsx, lucide-react)
- **vaul** — Drawer component
- **recharts** — Charts (available via shadcn chart component)
- **react-day-picker** — Calendar component
- **vite-plugin-pwa** + **workbox-window** — PWA service worker generation and runtime caching

### Replit-Specific
- `@replit/vite-plugin-runtime-error-modal` — Error overlay in development
- `@replit/vite-plugin-cartographer` — Development tooling (dev only)
- `@replit/vite-plugin-dev-banner` — Development banner (dev only)