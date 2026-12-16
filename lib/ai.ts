/**
 * lib/ai.ts
 *
 * Provider-agnostic AI configuration via the Vercel AI Gateway.
 *
 * The app no longer calls any single provider SDK directly. Instead, the
 * AI SDK routes through the gateway, which supports models from Anthropic,
 * OpenAI, Google, xAI, Meta, Mistral, and dozens more behind one API key.
 *
 * Configure via environment variables:
 *   AI_GATEWAY_API_KEY  - Vercel AI Gateway key (required)
 *   AI_MODEL            - gateway model ID (default: anthropic/claude-sonnet-4.5)
 */

import { gateway } from "@ai-sdk/gateway";
import type { LanguageModelV3 } from "@ai-sdk/provider";

const DEFAULT_MODEL = "anthropic/claude-sonnet-4.5";

export function getAIModel(): LanguageModelV3 {
  const apiKey = process.env.AI_GATEWAY_API_KEY;
  if (!apiKey) {
    throw new Error(
      "AI_GATEWAY_API_KEY is not set. Add it to .env.local or your deployment environment."
    );
  }

  const modelId = process.env.AI_MODEL || DEFAULT_MODEL;
  return gateway(modelId);
}

export { gateway };
