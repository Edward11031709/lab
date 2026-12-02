export function eligibleGuest(createdAt: string, trustedMarker: boolean, hasRole: boolean, now: number) {
  const created = Date.parse(createdAt);
  return trustedMarker && !hasRole && Number.isFinite(created) && created < now - 30 * 86400000;
}