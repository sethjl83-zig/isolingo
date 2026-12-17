/** Parse poolIds navigation params from expo-router (string JSON or string[]). */
export function parsePoolIdsParam(
  poolIdsParam: string | string[] | undefined,
): string[] {
  if (!poolIdsParam) return [];
  if (Array.isArray(poolIdsParam)) {
    return poolIdsParam.filter(Boolean);
  }
  try {
    const parsed = JSON.parse(poolIdsParam) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
    }
  } catch {
    // Fall through to single-ID handling
  }
  return poolIdsParam.length > 0 ? [poolIdsParam] : [];
}
