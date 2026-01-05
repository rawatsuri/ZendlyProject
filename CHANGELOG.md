# Changelog

## [1.0.1] - 2024-12-31

### Added
- **Orchestrator Event Notifications**
  - `resolveConversation()` now sends notification to orchestrator when conversation is resolved
  - `reassignConversation()` now sends notification to orchestrator when conversation is reassigned
  - Notifications include external conversation ID and operator IDs

- **Horizontal Scaling Support**
  - Grace period job now uses Redis distributed locking
  - Multiple instances can run simultaneously without duplicate job execution
  - Configurable batch processing for expired grace periods
  - Automatic lock acquisition/release with TTL
  - Safe fallback when Redis is not configured

### Changed
- Updated `conversation.service.ts` to import and call orchestrator notification functions
- Refactored `grace-period.job.ts` with distributed locking pattern
- Added batch processing for expired grace periods (default: 10 per batch)
- Added `GRACE_PERIOD_BATCH_SIZE` environment variable

### Configuration
New environment variable:
- `GRACE_PERIOD_BATCH_SIZE=10` (default) - Number of expired grace periods to process per batch

### Documentation
- Updated `DEVELOPMENT.md` with horizontal scaling guide
- Updated troubleshooting section for distributed locking
- Added instructions for running multiple instances
- Updated `SUMMARY.md` with new features

---

## [1.0.0] - 2024-12-31

### Initial Release
- Complete backend implementation for inbox and allocation system
- 9 database models with full relationships
- 8 service modules with business logic
- 4 middleware (auth, rbac, idempotency, error handling)
- 5 API route groups with 25+ endpoints
- Background job for grace period expiration
- Priority scoring algorithm (weighted message count + time delay)
- Role-based access control (OPERATOR, MANAGER, ADMIN)
- External orchestrator integration
- Full API documentation and development guide
