export function socketOptionsForEnvironment(nodeEnvironment) {
  const production = nodeEnvironment === "production";
  return {
    cors: { origin: production ? false : true },
    maxHttpBufferSize: 10 * 1024,
    ...(production ? {
      allowRequest: (request, callback) => callback(null, isSameOriginRequest(request))
    } : {})
  };
}

export function isSameOriginRequest(request) {
  const origin = request.headers.origin;
  if (typeof origin !== "string") return false;
  const forwarded = value => typeof value === "string" ? value.split(",", 1)[0].trim() : "";
  const protocol = forwarded(request.headers["x-forwarded-proto"]) || (request.socket?.encrypted ? "https" : "http");
  const host = forwarded(request.headers["x-forwarded-host"]) || request.headers.host;
  if (!host) return false;
  try {
    return new URL(origin).origin === new URL(protocol + "://" + host).origin;
  } catch {
    return false;
  }
}
