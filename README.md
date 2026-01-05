# Inbox & Allocation Backend Service

Backend service for multi-tenant conversation allocation and inbox management.

## Tech Stack
- Node.js + TypeScript
- Express.js
- Prisma ORM
- PostgreSQL (via Supabase)
- Redis (for idempotency and caching)

## Setup

1. Install dependencies:
```bash
npm install
```

2. Copy environment variables:
```bash
cp .env.example .env
```

3. Update `.env` with your Supabase credentials

4. Generate Prisma client:
```bash
npm run prisma:generate
```

5. Run database migrations:
```bash
npm run prisma:migrate
```

6. Start development server:
```bash
npm run dev
```

## Database Schema
- Inbox
- Operator
- OperatorInboxSubscription
- ConversationRef
- Label
- ConversationLabel
- OperatorStatus
- GracePeriodAssignment
- TenantConfig

## API Endpoints

### Operator Status
- `POST /api/operator/status` - Update status (AVAILABLE/OFFLINE)
- `GET /api/operator/status` - Get current status

### Inboxes
- `GET /api/inboxes` - List subscribed inboxes

### Conversations
- `GET /api/conversations` - List with filters and pagination
- `POST /api/conversations/allocate` - Auto-allocate next conversation
- `POST /api/conversations/:conversationId/claim` - Manually claim
- `POST /api/conversations/:conversationId/resolve` - Resolve conversation
- `POST /api/conversations/:conversationId/deallocate` - Return to queue
- `POST /api/conversations/:conversationId/reassign` - Reassign to operator
- `POST /api/conversations/:conversationId/move-inbox` - Move to inbox

### Labels
- `GET /api/labels` - List labels
- `POST /api/labels` - Create label
- `PUT /api/labels/:labelId` - Update label
- `DELETE /api/labels/:labelId` - Delete label
- `POST /api/conversations/:conversationId/labels/:labelId` - Attach label
- `DELETE /api/conversations/:conversationId/labels/:labelId` - Detach label

### Search
- `GET /api/search?phone=...` - Search by phone number

### Orchestrator Integration
- `GET /api/history/:conversationId` - Get conversation history
- `GET /api/contacts/:phoneNumber` - Get contact snapshot

## Priority Scoring
Priority = alpha * normalized_message_count + beta * normalized_delay

## Grace Period
When operator goes offline, conversations remain allocated for a grace period before returning to queue.

## Orchestrator Notifications
- Sends event notifications when conversations are resolved
- Sends event notifications when conversations are reassigned
- Proxies conversation history and contact snapshots

## Horizontal Scaling
- Supports multiple backend instances
- Redis distributed locking prevents duplicate job execution
- Configurable batch processing for efficiency
