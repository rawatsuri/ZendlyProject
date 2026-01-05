# API Documentation

## Base URL
```
http://localhost:3000/api
```

## Authentication
All protected endpoints require a Bearer token in the Authorization header:
```
Authorization: Bearer <JWT_TOKEN>
```

## Response Format
```json
{
  "success": true,
  "data": { ... }
}
```

Error response:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description",
    "details": { ... }
  }
}
```

---

## Endpoints

### Health Check
```
GET /health
```
Returns service health status.

### Operator Endpoints

#### Update Operator Status
```
PUT /api/operator/status
```
**Body:**
```json
{
  "status": "AVAILABLE" | "OFFLINE"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "operator_id": 3,
    "status": "AVAILABLE",
    "last_status_change_at": "2024-01-01T00:00:00Z"
  }
}
```

#### Get Operator Status
```
GET /api/operator/status
```

#### Get Operator Subscriptions
```
GET /api/operator/subscriptions
```
Returns list of inboxes the operator is subscribed to.

---

### Inbox Endpoints

#### List Operator Inboxes
```
GET /api/inboxes
```
Returns inboxes available to the authenticated operator.

#### List All Inboxes (Manager+)
```
GET /api/inboxes/all
```
Returns all inboxes for the tenant.

#### Subscribe Operator to Inbox (Manager+)
```
POST /api/inboxes/subscribe
```
**Body:**
```json
{
  "inboxId": 1
}
```

#### Unsubscribe from Inbox (Manager+)
```
DELETE /api/inboxes/:inboxId/unsubscribe
```

---

### Conversation Endpoints

#### List Conversations
```
GET /api/conversations?page=1&limit=50&inboxId=1&state=QUEUED&sortBy=last_message_at&sortOrder=desc
```

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50, max: 100)
- `inboxId` (optional): Filter by inbox
- `state` (optional): Filter by state (QUEUED, ALLOCATED, RESOLVED)
- `operatorId` (optional): Filter by assigned operator
- `labelId` (optional): Filter by label
- `phone` (optional): Filter by phone number
- `sortBy` (optional): Sort field (last_message_at, message_count, priority_score, created_at)
- `sortOrder` (optional): Sort order (asc, desc)

**Response:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100,
    "totalPages": 2
  }
}
```

#### Get Conversation by ID
```
GET /api/conversations/:conversationId
```

#### Allocate Next Conversation
```
POST /api/conversations/allocate
```
Auto-allocates the highest priority conversation from subscribed inboxes.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "state": "ALLOCATED",
    "assigned_operator_id": 3,
    "priority_score": 0.75,
    ...
  }
}
```
or
```json
{
  "success": true,
  "data": null,
  "message": "No conversations available for allocation"
}
```

#### Claim Conversation
```
POST /api/conversations/:conversationId/claim
```
Manually claim a specific queued conversation.

#### Resolve Conversation
```
POST /api/conversations/:conversationId/resolve
```
Mark a conversation as resolved.

#### Deallocate Conversation
```
POST /api/conversations/:conversationId/deallocate
```
**Body:**
```json
{
  "reason": "OFFLINE" | "MANUAL"
}
```

#### Reassign Conversation (Manager+)
```
POST /api/conversations/:conversationId/reassign
```
**Body:**
```json
{
  "newOperatorId": 4
}
```

#### Move Conversation to Inbox
```
POST /api/conversations/:conversationId/move-inbox
```
**Body:**
```json
{
  "targetInboxId": 2
}
```

#### Attach Label
```
POST /api/conversations/:conversationId/labels/:labelId
```

#### Detach Label
```
DELETE /api/conversations/:conversationId/labels/:labelId
```

---

### Label Endpoints

#### List Labels for Inbox
```
GET /api/labels/inbox/:inboxId
```

#### Create Label
```
POST /api/labels
```
**Body:**
```json
{
  "inboxId": 1,
  "name": "Urgent",
  "color": "#FF0000"
}
```

#### Get Label by ID
```
GET /api/labels/:labelId
```

#### Update Label
```
PUT /api/labels/:labelId
```
**Body:**
```json
{
  "name": "Very Urgent",
  "color": "#FF3333"
}
```

#### Delete Label
```
DELETE /api/labels/:labelId
```

---

### Integration Endpoints

#### Get Contact Snapshot
```
GET /api/integrations/contacts/:phoneNumber
```
Retrieves contact information from the orchestrator service.

#### Get Conversation History
```
GET /api/integrations/history/:conversationId?limit=50&before=2024-01-01T00:00:00Z
```
Retrieves message history from the orchestrator service.

#### Search Conversations
```
GET /api/integrations/search?phone=+1234567890
```
Exact match search by phone number.

---

## Priority Scoring

Priority is calculated using the formula:
```
priority = alpha * normalized_message_count + beta * normalized_time_delay
```

Where:
- `alpha`: Weight for message count (default: 0.5)
- `beta`: Weight for time delay (default: 0.5)
- `normalized_message_count`: message_count / max_message_count
- `normalized_time_delay`: delay_minutes / max_delay_minutes

---

## Grace Period

When an operator changes to OFFLINE:
1. All allocated conversations enter a grace period
2. Grace period duration is configurable per tenant (default: 10 minutes)
3. A scheduled job checks for expired grace periods every minute
4. Expired conversations return to QUEUED state
5. If operator returns to AVAILABLE before expiration, grace periods are removed

---

## Roles & Permissions

| Action | OPERATOR | MANAGER | ADMIN |
|--------|----------|---------|-------|
| Update own status | ✓ | ✓ | ✓ |
| List own inboxes | ✓ | ✓ | ✓ |
| Allocate conversation | ✓ | ✓ | ✓ |
| Claim conversation | ✓ | ✓ | ✓ |
| Resolve own conversations | ✓ | ✓ | ✓ |
| Deallocate own conversations | ✓ | ✓ | ✓ |
| Reassign conversations | ✗ | ✓ | ✓ |
| Move conversations | ✗ | ✓ | ✓ |
| Create labels | ✓ | ✓ | ✓ |
| Subscribe operators | ✗ | ✓ | ✓ |
| View all inboxes | ✗ | ✓ | ✓ |
| View all conversations | ✗ | ✓ | ✓ |

---

## Idempotency

For safe retries, include an `Idempotency-Key` header:
```
Idempotency-Key: <unique-key>
```

The response will be cached for 1 hour. Same key with same operator/tenant returns cached response.

---

## Error Codes

| Code | Description |
|------|-------------|
| VALIDATION_ERROR | Request validation failed |
| NOT_FOUND | Resource not found |
| CONFLICT_ERROR | Resource conflict (duplicate, already claimed, etc.) |
| UNAUTHORIZED | Authentication required or invalid |
| FORBIDDEN | Insufficient permissions |
| ALLOCATION_ERROR | Allocation failed (race condition) |
| STATE_TRANSITION_ERROR | Invalid state transition |
| SERVICE_UNAVAILABLE | External service error |
| INTERNAL_ERROR | Server error |
