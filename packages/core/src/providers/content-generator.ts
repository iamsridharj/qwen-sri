/**
 * Unified interface for all AI providers
 */

import type {
  GenerateContentRequest,
  GenerateContentResponse,
  CountTokensRequest,
  CountTokensResponse,
  ContentGeneratorConfig,
} from "../types/ai-types.js";

/**
 * ContentGenerator - Unified interface for all AI providers
 *
 * All providers (OpenAI, Anthropic, Qwen, Gemini) implement this interface.
 * This allows switching providers without changing application code.
 */
export interface ContentGenerator {
  generateContent(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<GenerateContentResponse>;

  generateContentStream(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<AsyncGenerator<GenerateContentResponse>>;

  countTokens(request: CountTokensRequest): Promise<CountTokensResponse>;

  useSummarizedThinking(): boolean;
}

/**
 * Factory function to create a content generator
 */
export async function createContentGenerator(
  config: ContentGeneratorConfig,
): Promise<ContentGenerator> {
  const { authType } = config;

  switch (authType) {
    case "openai": {
      const { OpenAIContentGenerator } =
        await import("./openai/openai-content-generator.js");
      return new OpenAIContentGenerator(config);
    }
    case "anthropic": {
      const { AnthropicContentGenerator } =
        await import("./anthropic/anthropic-content-generator.js");
      return new AnthropicContentGenerator(config);
    }
    case "qwen-oauth": {
      const { QwenContentGenerator } =
        await import("./qwen/qwen-content-generator.js");
      return new QwenContentGenerator(config);
    }
    case "gemini":
    case "vertex-ai": {
      const { GeminiContentGenerator } =
        await import("./gemini/gemini-content-generator.js");
      return new GeminiContentGenerator(config);
    }
    default:
      throw new Error(`Unsupported auth type: ${authType}`);
  }
}
