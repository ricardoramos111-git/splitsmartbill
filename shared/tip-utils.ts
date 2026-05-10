const COMMON_PCTS = [15, 18, 20, 22, 25];
const SNAP_TOLERANCE = 0.5;

function trySnap(grat: number, base: number, tax: number): number | null {
  if (base <= 0 || grat <= 0) return null;
  const preTax = (grat / base) * 100;
  const postBase = base + tax;
  const postTax = postBase > 0 ? (grat / postBase) * 100 : preTax;
  return (
    COMMON_PCTS.find(p => Math.abs(postTax - p) <= SNAP_TOLERANCE) ??
    COMMON_PCTS.find(p => Math.abs(preTax - p) <= SNAP_TOLERANCE) ??
    null
  );
}

export function snapAutoGratPct(
  autoGratuity: number,
  itemsSum: number,
  serviceFee: number,
  tax: number
): number {
  if (itemsSum <= 0 || autoGratuity <= 0) return 0;
  const itemsOnlySnap = trySnap(autoGratuity, itemsSum, tax);
  if (itemsOnlySnap !== null) return itemsOnlySnap;
  const withFeeSnap = trySnap(autoGratuity, itemsSum + serviceFee, tax);
  if (withFeeSnap !== null) return withFeeSnap;
  return Math.round((autoGratuity / itemsSum) * 100);
}

export function snapsToCommonPct(
  autoGratuity: number,
  itemsSum: number,
  serviceFee: number,
  tax: number
): number | null {
  if (itemsSum <= 0 || autoGratuity <= 0) return null;
  const itemsOnlySnap = trySnap(autoGratuity, itemsSum, tax);
  if (itemsOnlySnap !== null) return itemsOnlySnap;
  const withFeeSnap = trySnap(autoGratuity, itemsSum + serviceFee, tax);
  if (withFeeSnap !== null) return withFeeSnap;
  return null;
}
