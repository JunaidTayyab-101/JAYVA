export function activeFlashSale(settings, now = Date.now()) {
  const startsAt = Date.parse(settings.flashSaleStartsAt || '');
  const endsAt = Date.parse(settings.flashSaleEndsAt || '');
  return Number.isFinite(startsAt) && Number.isFinite(endsAt) && startsAt <= now && now < endsAt
    ? { startsAt, endsAt }
    : null;
}
