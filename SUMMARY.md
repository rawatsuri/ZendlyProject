# System Summary - Inbox & Allocation Backend

## 📋 Project Overview

A complete, production-ready backend service for multi-tenant conversation allocation and inbox management using **Node.js + Express + Prisma + PostgreSQL (Supabase)**.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Express App                          │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Middleware Layer                       │   │
│  │  • Auth (JWT)                                      │   │
│  │  • RBAC (Role-Based Access Control)                 │   │
│  │  • Idempotency (Redis)                             │   │
│  │  • Error Handling                                   │   │
│  └─────────────────────────────────────────────────────┘   │
│                         ▼                                  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │               Route Handlers                        │   │
│  │  • Operator Routes                                 │   │
│  │  • Inbox Routes                                    │   │
│  │  • Conversation Routes                             │   │
│  │  • Label Routes                                    │   │
│  │  • Integrations Routes                              │   │
│  └─────────────────────────────────────────────────────┘   │
│                         ▼                                  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                Service Layer                        │   │
│  │  • Allocation Service (Priority scoring)             │   │
│  │  • Conversation Service (Lifecycle)                 │   │
│  │  • Operator Service (Status & Grace)               │   │
│  │  • Inbox Service                                   │   │
│  │  • Label Service                                   │   │
│  │  • Orchestrator Service (External)                  │   │
│  │  • Tenant Config Service                            │   │
│  └─────────────────────────────────────────────────────┘   │
│                         ▼                                  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Database (Prisma)                      │   │
│  │  • PostgreSQL (Supabase)                            │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            ▲
                            │
                    ┌───────┴────────┐
                    │  Background    │
                    │     Jobs       │
                    │  • Grace       │
                    │    Period      │
                    └────────────────┘
```

---

## 📦 What's Been Built

### 1. **Database Schema** (9 Models)
- `TenantConfig` - Tenant-level configuration
- `Inbox` - Phone number queues
- `Operator` - Users with roles (OPERATOR, MANAGER, ADMIN)
- `OperatorInboxSubscription` - Operator-to-inbox mapping
- `ConversationRef` - Customer conversations with states
- `Label` - Inbox-specific labels
- `ConversationLabel` - Label-to-conversation links
- `OperatorStatus` - Operator availability tracking
- `GracePeriodAssignment` - Grace period for offline operators

### 2. **Service Layer** (8 Services)
- `allocation.service.ts` - Auto-allocation with priority scoring
- `conversation.service.ts` - Full lifecycle operations
- `operator.service.ts` - Status updates & grace periods
- `inbox.service.ts` - Inbox management & subscriptions
- `label.service.ts` - Label CRUD operations
- `orchestrator.service.ts` - External service integration
- `tenant-config.service.ts` - Tenant configuration

### 3. **Middleware** (4 Middlewares)
- `auth.middleware.ts` - JWT authentication
- `rbac.middleware.ts` - Role-based permissions
- `idempotency.middleware.ts` - Safe retry handling
- `error.middleware.ts` - Global error handling

### 4. **API Routes** (5 Route Groups)
- `/api/operator` - Status, subscriptions
- `/api/inboxes` - List, subscribe, unsubscribe
- `/api/conversations` - Full CRUD & lifecycle
- `/api/labels` - Label management
- `/api/integrations` - Orchestrator proxy

### 5. **Utilities** (3 Utility Modules)
- `priority.ts` - Priority scoring algorithm
- `validators.ts` - Input validation
- `errors.ts` - Custom error classes

### 6. **Background Jobs**
- `grace-period.job.ts` - Scheduled grace period expiration check

---

## 🎯 Key Features Implemented

### ✅ Auto-Allocation
- Priority-based conversation selection
- Atomic operations to prevent race conditions
- Weighted scoring (message count + time delay)
- Configurable per tenant

### ✅ Grace Periods
- Conversations stay allocated when operator goes offline
- Configurable grace window
- Automatic return to queue after expiration
- Clean restoration when operator returns

### ✅ Conversation Lifecycle
- States: QUEUED → ALLOCATED → RESOLVED
- Manual claim capability
- Resolve, deallocate, reassign
- Move between inboxes

### ✅ Role-Based Access Control
- Three roles: OPERATOR, MANAGER, ADMIN
- Granular permissions per endpoint
- Owner-or-manager checks

### ✅ Idempotency
- Safe retry for network failures
- Redis-backed caching
- 1-hour TTL

### ✅ Labeling System
- Inbox-specific labels
- Color coding
- Attach/detach to conversations
- CRUD operations

### ✅ Search & Filtering
- Exact phone number search
- Multi-field filters
- Sorting options
- Pagination support

### ✅ External Integration
- Orchestrator service proxy
- Conversation history with pagination
- Contact snapshots (read-only)
- Event notifications on resolve & reassign

### ✅ Horizontal Scaling
- Redis distributed locking for background jobs
- Supports multiple instances safely
- Only one instance runs grace period job at a time
- Batch processing for efficiency (configurable size)

---

## 📊 File Structure

```
inbox-allocation-service/
├── prisma/
│   ├── schema.prisma              # Database schema (9 models)
│   └── seed.ts                    # Sample data seeding
├── src/
│   ├── db/
│   │   └── client.ts              # Prisma client
│   ├── services/                  # Business logic (8 services)
│   │   ├── allocation.service.ts
│   │   ├── conversation.service.ts
│   │   ├── operator.service.ts
│   │   ├── inbox.service.ts
│   │   ├── label.service.ts
│   │   ├── orchestrator.service.ts
│   │   └── tenant-config.service.ts
│   ├── middleware/                # HTTP middleware (4)
│   │   ├── auth.middleware.ts
│   │   ├── rbac.middleware.ts
│   │   ├── idempotency.middleware.ts
│   │   └── error.middleware.ts
│   ├── routes/                    # API routes (5)
│   │   ├── operator.routes.ts
│   │   ├── inbox.routes.ts
│   │   ├── conversation.routes.ts
│   │   ├── label.routes.ts
│   │   └── integrations.routes.ts
│   ├── jobs/                      # Background jobs
│   │   └── grace-period.job.ts
│   ├── utils/                     # Utilities (3)
│   │   ├── priority.ts
│   │   ├── validators.ts
│   │   └── errors.ts
│   ├── types/                     # TypeScript types
│   │   └── index.ts
│   ├── validators/                # Request validators
│   │   └── index.ts
│   ├── app.ts                     # Express app
│   └── index.ts                   # Entry point
├── .env.example                   # Environment template
├── .eslintrc.js                   # ESLint config
├── .gitignore                     # Git ignore rules
├── tsconfig.json                  # TypeScript config
├── package.json                   # Dependencies & scripts
├── API_DOCUMENTATION.md           # Complete API reference
├── DEVELOPMENT.md                 # Dev guide & deployment
└── README.md                     # Project overview
```

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your DATABASE_URL and JWT_SECRET
```

### 3. Setup Database
```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### 4. Start Server
```bash
npm run dev
```

Server runs at `http://localhost:3000`

---

## 📝 API Endpoints (Total: 25+)

### Operator (3 endpoints)
- `PUT /api/operator/status` - Update status
- `GET /api/operator/status` - Get status
- `GET /api/operator/subscriptions` - Get subscriptions

### Inboxes (4 endpoints)
- `GET /api/inboxes` - List subscribed inboxes
- `GET /api/inboxes/all` - List all (Manager+)
- `POST /api/inboxes/subscribe` - Subscribe operator
- `DELETE /api/inboxes/:id/unsubscribe` - Unsubscribe

### Conversations (10+ endpoints)
- `GET /api/conversations` - List with filters
- `GET /api/conversations/:id` - Get by ID
- `POST /api/conversations/allocate` - Auto-allocate
- `POST /api/conversations/:id/claim` - Manual claim
- `POST /api/conversations/:id/resolve` - Resolve
- `POST /api/conversations/:id/deallocate` - Deallocate
- `POST /api/conversations/:id/reassign` - Reassign (Manager+)
- `POST /api/conversations/:id/move-inbox` - Move inbox
- `POST /api/conversations/:id/labels/:labelId` - Attach label
- `DELETE /api/conversations/:id/labels/:labelId` - Detach label

### Labels (5 endpoints)
- `GET /api/labels/inbox/:inboxId` - List labels
- `POST /api/labels` - Create label
- `GET /api/labels/:id` - Get label
- `PUT /api/labels/:id` - Update label
- `DELETE /api/labels/:id` - Delete label

### Integrations (3 endpoints)
- `GET /api/integrations/contacts/:phone` - Contact snapshot
- `GET /api/integrations/history/:conversationId` - History
- `GET /api/integrations/search?phone=...` - Search

---

## 🔐 Security Features

- ✅ JWT Authentication
- ✅ Role-Based Access Control
- ✅ Input Validation (express-validator)
- ✅ SQL Injection Protection (Prisma)
- ✅ Idempotency for safe retries
- ✅ Graceful error handling
- ✅ CORS support

---

## 🎨 Priority Scoring Algorithm

```
priority = alpha * (message_count / max_message_count) +
           beta * (delay_minutes / max_delay_minutes)
```

- Default: 50% message count, 50% time delay
- Configurable per tenant
- Normalized to 0-1 range
- Sorted: Highest priority first

---

## ⏱️ Grace Period Flow

```
Operator OFFLINE
    ↓
Create GracePeriodAssignment entries
    ↓
Conversations remain allocated
    ↓
Scheduled job checks every minute
    ↓
Expired → Return to QUEUED
    ↓
Operator AVAILABLE (before expiration)
    ↓
Remove grace periods, keep allocations
```

---

## 📚 Documentation

- **README.md** - Project overview & quick start
- **API_DOCUMENTATION.md** - Complete API reference
- **DEVELOPMENT.md** - Development guide & deployment
- **SUMMARY.md** - This file (system summary)

---

## 🔧 Tech Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL (via Supabase)
- **ORM**: Prisma
- **Validation**: express-validator
- **Jobs**: node-cron
- **HTTP Client**: axios
- **Auth**: JWT (jsonwebtoken)
- **Idempotency**: Redis (optional)

---

## ✨ What Makes This Production-Ready?

1. **Type Safety** - Full TypeScript coverage
2. **Error Handling** - Comprehensive error classes & middleware
3. **Transactions** - Atomic database operations
4. **Idempotency** - Safe retry support
5. **Validation** - Input validation on all endpoints
6. **RBAC** - Role-based permissions
7. **Background Jobs** - Scheduled task support
8. **Configuration** - Environment-based config
9. **Documentation** - Complete API & dev docs
10. **Testing Ready** - Structure supports unit/integration tests

---

## 🎓 Learning Points Covered

- ✅ Multi-tenant architecture
- ✅ Priority-based allocation algorithms
- ✅ State machine design (conversation lifecycle)
- ✅ Grace period patterns
- ✅ Idempotency patterns
- ✅ Role-based access control
- ✅ Background job scheduling
- ✅ External service integration
- ✅ RESTful API design
- ✅ Database indexing strategies

---

## 🚧 Next Steps (Optional Enhancements)

1. **Testing** - Add Jest unit & integration tests
2. **Rate Limiting** - Implement rate limiting middleware
3. **Caching** - Add Redis caching for frequent queries
4. **Monitoring** - Add logging, metrics (Prometheus, Grafana)
5. **WebSocket Support** - Real-time conversation updates
6. **File Uploads** - Attachments support
7. **Webhooks** - Event notifications to external systems
8. **Admin Dashboard** - UI for management
9. **API Versioning** - Support multiple API versions
10. **Circuit Breaker** - Fail-safe for external service calls

---

## 📞 Support

For detailed documentation:
- API Endpoints: See `API_DOCUMENTATION.md`
- Development Guide: See `DEVELOPMENT.md`
- Database Schema: See `prisma/schema.prisma`

---

**System Status**: ✅ Complete and Ready for Development
