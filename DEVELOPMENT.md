# Development Guide

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (or Supabase account)
- Redis (optional, for idempotency)
- npm or yarn

## Getting Started

### 1. Clone and Install

```bash
# Install dependencies
npm install
```

### 2. Environment Setup

Copy `.env.example` to `.env` and update the values:

```bash
cp .env.example .env
```

Required environment variables:
- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET`: Secret for JWT token signing
- `PORT`: Server port (default: 3000)

Optional for development:
- `REDIS_URL`: Redis connection for idempotency
- `ORCHESTRATOR_BASE_URL`: External orchestrator service URL
- `ORCHESTRATOR_API_KEY`: API key for orchestrator

### 3. Database Setup

```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed test data
npm run prisma:seed

# Optional: Open Prisma Studio to view data
npm run prisma:studio
```

### 4. Start Development Server

```bash
npm run dev
```

Server will start at `http://localhost:3000`

---

## Project Structure

```
src/
├── db/
│   └── client.ts              # Prisma client singleton
├── services/                  # Business logic layer
│   ├── allocation.service.ts  # Auto-allocation & claiming
│   ├── conversation.service.ts # Lifecycle operations
│   ├── operator.service.ts    # Status & grace periods
│   ├── inbox.service.ts       # Inbox management
│   ├── label.service.ts       # Label CRUD
│   ├── orchestrator.service.ts # External integration
│   └── tenant-config.service.ts # Tenant configuration
├── middleware/                # Express middleware
│   ├── auth.middleware.ts     # JWT authentication
│   ├── rbac.middleware.ts     # Role-based access control
│   ├── idempotency.middleware.ts # Idempotency handling
│   └── error.middleware.ts    # Global error handler
├── routes/                    # API route handlers
│   ├── operator.routes.ts
│   ├── inbox.routes.ts
│   ├── conversation.routes.ts
│   ├── label.routes.ts
│   └── integrations.routes.ts
├── jobs/                      # Background jobs
│   └── grace-period.job.ts    # Grace period expiration checker
├── utils/                     # Utility functions
│   ├── priority.ts            # Priority scoring algorithm
│   ├── validators.ts          # Input validation
│   └── errors.ts              # Custom error classes
├── types/                     # TypeScript type definitions
│   └── index.ts
├── validators/                # Request validators
│   └── index.ts
├── app.ts                     # Express app configuration
└── index.ts                   # Application entry point

prisma/
├── schema.prisma              # Database schema
└── seed.ts                    # Database seeding
```

---

## Database Schema

### Core Entities

#### Inbox
- Represents a phone number queue for a tenant
- Unique phone number per tenant

#### Operator
- User with role (OPERATOR, MANAGER, ADMIN)
- Belongs to a tenant

#### ConversationRef
- Customer conversation with state (QUEUED, ALLOCATED, RESOLVED)
- Tracks message count, priority score
- Assigned to at most one operator

#### Label
- Inbox-specific labels for categorization
- Created by operators

#### GracePeriodAssignment
- Tracks grace period when operator goes offline
- Conversations return to queue after expiration

---

## Key Concepts

### Priority Scoring

Conversations are prioritized using a weighted algorithm:

```typescript
priority = alpha * (message_count / max_message_count) + 
           beta * (delay_minutes / max_delay_minutes)
```

- Higher priority = more urgent conversation
- Configurable per tenant (alpha, beta)
- Default: 50% weight to message count, 50% to time delay

### Allocation Flow

1. Operator requests allocation
2. System finds queued conversations from subscribed inboxes
3. Calculates priority for each (max 100)
4. Selects highest priority conversation
5. Atomically updates state to ALLOCATED
6. Returns conversation to operator

If another operator claims it during step 5, the operation fails safely.

### Grace Period

When operator goes OFFLINE:
1. System finds all allocated conversations
2. Creates GracePeriodAssignment entries
3. Conversations remain allocated
4. Scheduled job checks for expirations
5. Expired conversations return to QUEUED

If operator returns to AVAILABLE before expiration:
1. Grace periods are removed
2. Conversations remain allocated

### Idempotency

For operations that should be safe to retry:
1. Include `Idempotency-Key` header
2. First request executes and caches response
3. Subsequent requests with same key return cached response
4. Cache expires after 1 hour

---

## Development Workflow

### Adding a New Endpoint

1. **Define types** in `src/types/index.ts`
2. **Implement business logic** in `src/services/`
3. **Add validators** in `src/validators/index.ts`
4. **Create route handler** in `src/routes/`
5. **Test with API client** (Postman, curl, etc.)

### Database Changes

1. **Update schema** in `prisma/schema.prisma`
2. **Generate Prisma client**: `npm run prisma:generate`
3. **Create migration**: `npm run prisma:migrate`
4. **Update service layer** to use new fields

### Adding Background Jobs

1. **Create job class** in `src/jobs/`
2. **Implement logic** with cron scheduling
3. **Start job** in `src/app.ts`
4. **Test** by running the job manually

---

## Testing

### Manual Testing with curl

**Update operator status:**
```bash
curl -X PUT http://localhost:3000/api/operator/status \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"AVAILABLE"}'
```

**Allocate conversation:**
```bash
curl -X POST http://localhost:3000/api/conversations/allocate \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**List conversations:**
```bash
curl http://localhost:3000/api/conversations \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Running Tests

Add test scripts to `package.json`:
```json
"test": "jest",
"test:watch": "jest --watch",
"test:coverage": "jest --coverage"
```

---

## Deployment

### Build

```bash
npm run build
```

### Production Start

```bash
NODE_ENV=production npm start
```

### Environment Variables

Required for production:
- `DATABASE_URL`: Production PostgreSQL URL
- `JWT_SECRET`: Strong secret key
- `NODE_ENV`: Set to `production`

Recommended:
- `REDIS_URL`: Redis for idempotency
- `ORCHESTRATOR_BASE_URL`: Production orchestrator URL

### Docker (Optional)

Create `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
CMD ["npm", "start"]
```

Build and run:
```bash
docker build -t inbox-service .
docker run -p 3000:3000 inbox-service
```

### Horizontal Scaling

This application supports horizontal scaling using distributed locking:

1. **Required for Multiple Instances:**
   - `REDIS_URL`: Must be configured for distributed locking
   - All instances must connect to the same Redis instance

2. **How It Works:**
   - Grace period job uses Redis distributed locking
   - Only one instance runs the job at a time
   - Other instances skip if lock is acquired by another
   - Lock TTL prevents deadlocks

3. **Configuration:**
   ```
   # Environment variables for scaling
   REDIS_URL=redis://redis-cluster.example.com:6379
   GRACE_PERIOD_CHECK_INTERVAL=60000
   GRACE_PERIOD_BATCH_SIZE=10
   ```

4. **Testing Multiple Instances:**
   ```bash
   # Instance 1
   NODE_ENV=production PORT=3000 npm start

   # Instance 2
   NODE_ENV=production PORT=3001 npm start

   # Instance 3
   NODE_ENV=production PORT=3002 npm start
   ```

5. **Load Balancing:**
   - Use Nginx, AWS ALB, or similar load balancer
   - Configure health checks on `/health` endpoint
   - Distribute traffic across all instances

6. **Monitoring:**
   - Watch for "Lock not acquired" logs in non-primary instances
   - Ensure lock acquisition rate is consistent
   - Monitor Redis connection health

---

## Troubleshooting

### Database Connection Issues

- Verify `DATABASE_URL` is correct
- Check if PostgreSQL is running
- Ensure Prisma client is generated: `npm run prisma:generate`

### JWT Errors

- Verify `JWT_SECRET` is set in `.env`
- Check token hasn't expired
- Verify token includes required fields

### Grace Period Job Not Running

- Check `GRACE_PERIOD_CHECK_INTERVAL` env var
- Verify job is started in `app.ts`
- Check logs for errors
- If using Redis for distributed locking, ensure `REDIS_URL` is configured
- Check if lock is being acquired: Look for "Lock not acquired, another instance is running" in logs
- Manually clear Redis lock if stuck: `DEL lock:grace-period-job`

### Prisma Migrations Fail

- Ensure you have a clean database state
- Check for conflicting migrations
- Reset database if needed: `prisma migrate reset`

---

## Best Practices

1. **Always use transactions** for multi-step database operations
2. **Validate input** before processing
3. **Handle errors** gracefully with proper error codes
4. **Log errors** with context for debugging
5. **Use idempotency keys** for operations that should be retry-safe
6. **Implement RBAC** checks for sensitive operations
7. **Keep services thin** - business logic in services, routes only handle HTTP
8. **Document changes** - update this file and API docs when modifying endpoints
9. **Test edge cases** - race conditions, state transitions, etc.
10. **Monitor background jobs** - ensure they're running without errors

---

## Performance Considerations

- Database indexes on frequently queried fields (state, inbox_id, etc.)
- Limit query results (pagination)
- Use connection pooling (Prisma default)
- Cache frequently accessed data (Redis)
- Optimize priority calculation (batch operations)
- Limit grace period checks to expired entries only

---

## Security

- Never commit `.env` file
- Use strong JWT secrets in production
- Validate all input
- Implement rate limiting (TODO)
- Use HTTPS in production
- Sanitize error messages in production
- Regularly update dependencies
