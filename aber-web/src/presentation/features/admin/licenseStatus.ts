export const licenseLabels = {
  missing: 'بيانات الرخصة غير مكتملة',
  expired: 'منتهية',
  soon: 'تنتهي خلال 30 يوماً',
  valid: 'سارية لأكثر من 30 يوماً',
};
export function licenseStatus(
  row: { license: string | null; expiry: string | null },
  today: string,
) {
  if (!row.license?.trim() || !row.expiry) return 'missing';
  const days = (Date.parse(row.expiry) - Date.parse(today)) / 86400000;
  return days < 0 ? 'expired' : days <= 30 ? 'soon' : 'valid';
}
