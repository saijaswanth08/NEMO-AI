const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
const original = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  if (
    name === "query-string" &&
    /expo-router[\\/]build[\\/]fork[\\/]getPathFromState/.test(
      context.originModulePath,
    )
  ) {
    return {
      type: "sourceFile",
      filePath: require.resolve("./src/route-query.ts"),
    };
  }
  return (original || context.resolveRequest)(context, name, platform);
};
module.exports = config;
