module.exports = {
  preset: "jest-expo",
  testMatch: ["**/tests/**/*.test.tsx"],
  moduleNameMapper: { "^query-string$": "<rootDir>/src/route-query.ts" },
};
