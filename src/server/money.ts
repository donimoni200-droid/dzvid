/**
 * Money rules of the platform. ALL amounts are integers in DZD (never floats).
 *
 *  subtotal            = pricePerVideo × videoCount
 *  brandFee            = round(subtotal × brandFeePercent / 100)
 *  total               = subtotal + brandFee          (what the brand pays via Chargily)
 *  platformCommission  = round(subtotal × creatorCommissionPercent / 100)
 *  creatorEarnings     = subtotal − platformCommission
 *
 * The percentages are snapshotted on the Order row at creation time, so later
 * PlatformSetting changes never affect existing orders.
 */

export interface CalcOrderAmountsInput {
  pricePerVideo: number;
  videoCount: number;
  brandFeePercent: number;
  creatorCommissionPercent: number;
}

export interface OrderAmounts {
  subtotal: number;
  brandFee: number;
  total: number;
  platformCommission: number;
  creatorEarnings: number;
}

function assertPositiveInt(value: number, name: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer (DZD amounts)`);
  }
}

export function calcOrderAmounts(input: CalcOrderAmountsInput): OrderAmounts {
  const {
    pricePerVideo,
    videoCount,
    brandFeePercent,
    creatorCommissionPercent,
  } = input;

  assertPositiveInt(pricePerVideo, "pricePerVideo");
  assertPositiveInt(videoCount, "videoCount");
  if (
    !Number.isInteger(brandFeePercent) ||
    brandFeePercent < 0 ||
    brandFeePercent > 100
  ) {
    throw new Error("brandFeePercent must be an integer between 0 and 100");
  }
  if (
    !Number.isInteger(creatorCommissionPercent) ||
    creatorCommissionPercent < 0 ||
    creatorCommissionPercent > 100
  ) {
    throw new Error(
      "creatorCommissionPercent must be an integer between 0 and 100",
    );
  }

  const subtotal = pricePerVideo * videoCount;
  const brandFee = Math.round((subtotal * brandFeePercent) / 100);
  const platformCommission = Math.round(
    (subtotal * creatorCommissionPercent) / 100,
  );
  const total = subtotal + brandFee;
  const creatorEarnings = subtotal - platformCommission;

  return { subtotal, brandFee, total, platformCommission, creatorEarnings };
}

/** True when a brandFee percent + commission percent snapshot pair is valid. */
export function isValidPercentPair(
  brandFeePercent: number,
  creatorCommissionPercent: number,
): boolean {
  return (
    Number.isInteger(brandFeePercent) &&
    Number.isInteger(creatorCommissionPercent) &&
    brandFeePercent >= 0 &&
    brandFeePercent <= 100 &&
    creatorCommissionPercent >= 0 &&
    creatorCommissionPercent <= 100
  );
}
