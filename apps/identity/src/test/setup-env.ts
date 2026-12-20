export const TEST_MONGODB_URI =
  'mongodb://localhost:27018/identity_test_db?replicaSet=rs0&directConnection=true';
export const TEST_INTERNAL_API_KEY = 'e2e-internal-key-0123456789-abcdef-0123456789';
export const TEST_JWT_SECRET = 'e2e-jwt-secret-0123456789-abcdef-0123456789-xyz';

process.env.MONGODB_URI ??= TEST_MONGODB_URI;
process.env.INTERNAL_API_KEY = TEST_INTERNAL_API_KEY;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_ACCESS_TTL_SECONDS = '900';
