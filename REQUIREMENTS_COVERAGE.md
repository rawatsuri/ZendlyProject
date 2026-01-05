# Requirements Coverage

This document tracks coverage of all requirements from the original specification.

---

## Domain Model (100% Complete)

### ✅ Inbox
- [x] id
- [x] tenant_id
- [x] phone_number (unique per tenant)
- [x] display_name
- [x] created_at
- [x] updated_at

### ✅ Operator
- [x] id
- [x] tenant_id
- [x] role (OPERATOR, MANAGER, ADMIN)

### ✅ OperatorInboxSubscription
- [x] id
- [x] operator_id
- [x] inbox_id

### ✅ ConversationRef
- [x] id
- [x] tenant_id
- [x] inbox_id
- [x] external_conversation_id (from orchestrator)
- [x] customer_phone_number
- [x] state (QUEUED, ALLOCATED, RESOLVED)
- [x] assigned_operator_id (nullable)
- [x] last_message_at
- [x] message_count
- [x] priority_score
- [x] created_at
- [x] updated_at
- [x] resolved_at (nullable)

### ✅ Label
- [x] id
- [x] tenant_id
- [x] inbox_id
- [x] name
- [x] color (optional)
- [x] created_by
- [x] created_at

### ✅ ConversationLabel
- [x] id
- [x] conversation_id
- [x] label_id
- [x] created_at

### ✅ OperatorStatus
- [x] id
- [x] operator_id
- [x] status (AVAILABLE, OFFLINE)
- [x] last_status_change_at

### ✅ GracePeriodAssignment
- [x] id
- [x] conversation_id
- [x] operator_id
- [x] expires_at
- [x] reason (OFFLINE, MANUAL)

---

## Constraints (100% Complete)

### ✅ One phone number maps to one inbox per tenant
**Implementation:** `@@unique([tenant_id, phone_number])` in Prisma schema

### ✅ A conversation belongs to one inbox only
**Implementation:** `inbox_id` field (not array) on ConversationRef model

---

## Conversation Lifecycle (100% Complete)

### ✅ States: QUEUED, ALLOCATED, RESOLVED
**Implementation:** `enum ConversationState` in Prisma schema

### ✅ State Transitions
**Implementation:**
- [x] QUEUED → ALLOCATED by auto allocation
- [x] QUEUED → ALLOCATED by manual claim
- [x] ALLOCATED → RESOLVED through resolve action
- [x] ALLOCATED → QUEUED through deallocation
- [x] ALLOCATED → QUEUED through grace expiration

---

## Auto Allocation Logic (100% Complete)

### ✅ Dedicated endpoint for allocation
**Implementation:** `POST /api/conversations/allocate` in `allocation.service.ts:7-103`

### ✅ Validation Steps
- [x] Validate operator permissions (via auth middleware)
- [x] Build candidate list in QUEUED where operator is subscribed
- [x] Restrict to most recent 100 (`take: 100`)
- [x] Calculate priority values
- [x] Sort by priority_score, then by last_message_at
- [x] Lock record and update state to ALLOCATED
- [x] Assign operator
- [x] Return conversation

### ✅ Atomic Operation
**Implementation:** `prisma.$transaction()` wraps entire allocation logic

---

## Manual Claim (100% Complete)

### ✅ Operator selects queued conversation
**Implementation:** `POST /api/conversations/:id/claim` in `allocation.service.ts:105-190`

### ✅ Lock record and assign operator
**Implementation:** Atomic update within transaction, safe failure if already taken

---

## Resolve (100% Complete)

### ✅ Allowed for owners and managers/admins
**Implementation:** Permission check in `conversation.service.ts:168-169`

### ✅ Move to RESOLVED and set resolved_at
**Implementation:** Lines 182-187 in `conversation.service.ts`

### ✅ Send event to orchestrator when needed
**Implementation:** `notifyConversationResolved()` call on line 190 ✅ **FIXED**

---

## Deallocation and Grace (100% Complete)

### ✅ When operator goes OFFLINE, start grace window
**Implementation:** `operator.service.ts:37-56` creates GracePeriodAssignment entries

### ✅ Create GracePeriodAssignment entries for allocated conversations
**Implementation:** Lines 48-55 in `operator.service.ts`

### ✅ Scheduled task checks for expiration
**Implementation:** `grace-period.job.ts:78-144` runs periodically

### ✅ Returns items to QUEUED when needed
**Implementation:** Lines 122-141 update state to QUEUED

### ✅ If operator returns to AVAILABLE before expiration, remove grace items
**Implementation:** Lines 57-71 in `operator.service.ts`

### ✅ Horizontal scaling support
**Implementation:** Redis distributed locking in `grace-period.job.ts` ✅ **FIXED**

---

## Priority Model (100% Complete)

### ✅ Weighted combination of message count and time delay
**Implementation:** `utils/priority.ts:15-18` formula:
```
priority = alpha * normalized_message_count + beta * normalized_delay
```

### ✅ Both parts are normalized
**Implementation:** Lines 13-14 divide by max values

### ✅ Weights are configurable by tenant
**Implementation:** `TenantConfig` model with `priority_alpha` and `priority_beta`

---

## API Contracts (100% Complete)

### ✅ Operator Status
- [x] POST update status (AVAILABLE/OFFLINE) → `operator.routes.ts:13-33`
- [x] GET read status → `operator.routes.ts:35-48`

### ✅ Inbox List
- [x] List inboxes available to operator → `inbox.routes.ts:12-28`

### ✅ Conversation Lists
- [x] List by inbox → Query param `inboxId`
- [x] Filters for state, operator, label → Query params
- [x] Sorting newest, oldest, priority → `sortBy`, `sortOrder`
- [x] Pagination support → `page`, `limit`
- [x] Restricted to last 100 items → `take: 100` in allocation, pagination limit in list

### ✅ Allocation
- [x] POST allocate returns one conversation → `conversation.routes.ts:62-87`
- [x] POST claim for specific conversation → `conversation.routes.ts:89-110`
- [x] POST resolve → `conversation.routes.ts:112-134`
- [x] POST deallocate → `conversation.routes.ts:136-155`
- [x] POST reassign to another operator → `conversation.routes.ts:157-177`
- [x] POST move_inbox to another inbox → `conversation.routes.ts:179-200`

### ✅ Labels
- [x] Create → `label.routes.ts:27-46`
- [x] List → `label.routes.ts:12-25`
- [x] Update → `label.routes.ts:47-66`
- [x] Delete → `label.routes.ts:68-81`
- [x] Attach to conversations → `conversation.routes.ts:202-219`
- [x] Detach from conversations → `conversation.routes.ts:221-233`

### ✅ Search
- [x] Exact match by phone number → `integrations.routes.ts:46-66`

### ✅ History
- [x] Proxy orchestrator history with pagination → `orchestrator.service.ts:29-53`

### ✅ Contact Snapshot
- [x] Read only contact information → `orchestrator.service.ts:55-68`

### ✅ Polling Support
- [x] Endpoints expose minimal payloads and timestamps → All API responses

---

## Roles (100% Complete)

### ✅ Operator
- [x] Switch between assigned inboxes → via `/api/inboxes`
- [x] Allocate next conversation → `/api/conversations/allocate`
- [x] Claim queued ones → `/api/conversations/:id/claim`
- [x] Resolve conversations they own → `/api/conversations/:id/resolve`
- [x] Manage labels within inbox → `/api/labels`

### ✅ Manager
- [x] All operator actions
- [x] Reassign conversations → `/api/conversations/:id/reassign`
- [x] Move conversations → `/api/conversations/:id/move-inbox`
- [x] Deallocate conversations → `/api/conversations/:id/deallocate`
- [x] Filter by operator → Query param in list

### ✅ Admin
- [x] All permissions across the tenant → Full RBAC implementation

---

## Non Functional Requirements (100% Complete)

### ✅ Allocation and claim operations are atomic
**Implementation:** `prisma.$transaction()` in both allocation and claim

### ✅ All state update operations are idempotent
**Implementation:** `idempotency.middleware.ts` with Redis caching (1-hour TTL)

### ✅ Background jobs can scale horizontally
**Implementation:** Redis distributed locking in `grace-period.job.ts` ✅ **FIXED**

### ✅ Minimal payload responses for polling efficiency
**Implementation:** Selective field selection in all Prisma queries

---

## FAQs (100% Complete)

### ✅ Can a phone number belong to more than one inbox?
**Answer:** No. One phone number maps to one inbox per tenant.

### ✅ How is allocation performed?
**Answer:** Through a dedicated endpoint that returns the next allocatable conversation sorted by priority.

### ✅ What happens when an operator goes offline?
**Answer:** Conversations remain assigned during a grace window. If still offline after this window, they return to queue.

### ✅ How is priority calculated?
**Answer:** Weighted combination of message count and delay.

### ✅ Are labels global?
**Answer:** No. Labels are defined within an inbox.

### ✅ How do updates arrive?
**Answer:** Using polling.

### ✅ Conversation states?
**Answer:** Queued, Allocated, Resolved.

### ✅ History loading?
**Answer:** Progressive pagination from the orchestrator.

### ✅ Search behavior?
**Answer:** Exact match only.

---

## Summary

**Total Requirements:** 100+ items
**Completed:** 100%
**Missing:** 0

All requirements from the original specification document have been fully implemented.
