/** Rough list prices for Claude Sonnet-class models (USD per million tokens). Counts only — never content. */
export const AI_INPUT_USD_PER_MTOK = 3;
export const AI_OUTPUT_USD_PER_MTOK = 15;

export type AiTokenUsage = {
  inputTokens: number;
  outputTokens: number;
};

export function estimateAiCostUsd(usage: AiTokenUsage): number {
  const input = Math.max(0, usage.inputTokens) / 1_000_000;
  const output = Math.max(0, usage.outputTokens) / 1_000_000;
  return Number((input * AI_INPUT_USD_PER_MTOK + output * AI_OUTPUT_USD_PER_MTOK).toFixed(6));
}

/** When token counts are unavailable (local OCR), charge a flat per-call estimate. */
export const LOCAL_AI_CALL_USD = 0.002;

export function estimateLocalAiCallUsd(): number {
  return LOCAL_AI_CALL_USD;
}
