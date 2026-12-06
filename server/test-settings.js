export function readTestSettings(env, poolLength) {
  const rawPoolSize = env.TEST_POOL;
  let poolSize = null;
  if (typeof rawPoolSize === "string" && /^\d+$/.test(rawPoolSize.trim())) {
    const parsed = Number(rawPoolSize.trim());
    if (Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= poolLength) poolSize = parsed;
  }

  const fast = env.FAST === "1";
  return {
    poolSize,
    fast,
    timers: fast ? { LOT_SECONDS: 4, BID_SECONDS: 3, HOLD_SECONDS: 2 } : null
  };
}
