# Test Tokens Generator

This utility helps generate test JWT tokens for development.

## Usage

```bash
node scripts/generate-test-token.js
```

## Generated Tokens

The script will generate tokens for different roles:

- **Admin Token**: Full access to all endpoints
- **Manager Token**: Manager-level permissions
- **Operator Token**: Basic operator permissions

## Example Output

```
Admin Token (Operator ID: 1, Tenant: tenant-001):
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

Manager Token (Operator ID: 2, Tenant: tenant-001):
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

Operator Token (Operator ID: 3, Tenant: tenant-001):
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Using Tokens

Add the token to your requests:

```bash
curl -X POST http://localhost:3000/api/conversations/allocate \
  -H "Authorization: Bearer <paste-token-here>"
```

## Notes

- Tokens expire in 24 hours by default
- Use only for development/testing
- Change JWT_SECRET in production
