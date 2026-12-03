export function resolveClientOrigins(frontendUrl, nodeEnv) {
  const configuredUrls = frontendUrl
    ? frontendUrl.split(",").map((url) => url.trim()).filter(Boolean)
    : nodeEnv === "production"
      ? []
      : ["http://localhost:5173"];

  if (configuredUrls.length === 0) {
    throw new Error("FRONTEND_URL must be configured in production.");
  }

  return configuredUrls.map((configuredUrl) => {
    let url;

    try {
      url = new URL(configuredUrl);
    } catch {
      throw new Error("FRONTEND_URL must contain valid absolute URLs.");
    }

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("FRONTEND_URL URLs must use HTTP or HTTPS.");
    }

    if (nodeEnv === "production" && url.protocol !== "https:") {
      throw new Error("FRONTEND_URL URLs must use HTTPS in production.");
    }

    return url.origin;
  });
}
