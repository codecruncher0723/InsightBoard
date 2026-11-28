process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key-123";

module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/tests/**/*.test.ts"],
  clearMocks: true,
  testTimeout: 60000
};