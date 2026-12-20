export const TEST_MONGODB_URI =
  'mongodb://localhost:27018/identity_test_db?replicaSet=rs0&directConnection=true';
export const TEST_INTERNAL_API_KEY = 'e2e-internal-key-0123456789-abcdef-0123456789';

process.env.MONGODB_URI ??= TEST_MONGODB_URI;
process.env.INTERNAL_API_KEY = TEST_INTERNAL_API_KEY;
