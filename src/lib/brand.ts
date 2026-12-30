/** Public product brand — keep in sync with NEXT_PUBLIC_COMPANY_NAME when set. */
export const PRODUCT_NAME = "SerialAV";

export const PRODUCT_TAGLINE = "Certificate checks and signed custody for every serial.";

/** Standard checked-on line (Rule 7). */
export function documentsCheckedLine(date = new Date()): string {
  const d = date.toISOString().slice(0, 10);
  return `Documents checked by ${PRODUCT_NAME} on ${d}. Record consistency only; not an airworthiness determination.`;
}

export function companyNameFromEnv(): string {
  return process.env.NEXT_PUBLIC_COMPANY_NAME?.trim() || PRODUCT_NAME;
}
