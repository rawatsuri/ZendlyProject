const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';

function generateToken(operatorId, tenantId, role) {
  return jwt.sign(
    { operatorId, tenantId, role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

console.log('=== Test JWT Tokens ===\n');

console.log('Admin Token (Operator ID: 1, Tenant: tenant-001):');
console.log(generateToken(1, 'tenant-001', 'ADMIN'));
console.log();

console.log('Manager Token (Operator ID: 2, Tenant: tenant-001):');
console.log(generateToken(2, 'tenant-001', 'MANAGER'));
console.log();

console.log('Operator Token (Operator ID: 3, Tenant: tenant-001):');
console.log(generateToken(3, 'tenant-001', 'OPERATOR'));
console.log();

console.log('Token format: Bearer <token>');
console.log('Tokens expire in 24 hours');
