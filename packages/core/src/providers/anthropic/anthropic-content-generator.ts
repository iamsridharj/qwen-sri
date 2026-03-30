/**
 * Anthropic (Claude) Content Generator
 *
 * This provider converts Gemini format requests to Anthropic format,
 * calls the Claude API, and converts responses back to Gemini format.
 * Handles Anthropic-specific requirements like separating system messages.
 */

import Anthropic from "@anthropic-ai/sdk";
import type {
  GenerateContentRequest,
  GenerateContentResponse,
  CountTokensRequest,
  CountTokensResponse,
  ContentGeneratorConfig,
} from "../../types/ai-types.js";
import type { ContentGenerator } from "../content-generator.js";
import {
  convertGeminiToAnthropic,
  convertAnthropicToGemini,
  convertAnthropicStreamToGemini,
} from "./converter.js";

export class AnthropicContentGenerator implements ContentGenerator {
  private client: Anthropic;
  private modelName: string;

  /**
   * Initializes the Anthropic (Claude) content generator.
   *
   * Used to set up the Anthropic SDK client with API credentials and configuration.
   *
   * @param config - Configuration object containing:
   *   - model: Claude model name (e.g., 'claude-3-opus-20240229', 'claude-3-sonnet-20240229')
   *   - apiKey: Anthropic API key for authentication
   *   - baseURL: (Optional) Custom API endpoint
   *   - timeout: (Optional) Request timeout in milliseconds (default: 120000)
   *   - maxRetries: (Optional) Maximum number of retry attempts (default: 3)
   */
  constructor(config: ContentGeneratorConfig) {
    this.modelName = config.model;

    this.client = new Anthropic({
      apiKey: config.apiKey,
      baseURL: config.baseUrl,
      timeout: config.timeout || 120000,
      maxRetries: config.maxRetries || 3,
    });
  }

  /**
   * Generates content using Anthropic's Messages API (non-streaming).
   *
   * Used for single-shot text generation with complete response.
   * Converts Gemini format → Anthropic format → calls API → converts back to Gemini format.
   *
   * @param request - GenerateContentRequest in Gemini format containing:
   *   - contents: Array of conversation messages (system messages extracted separately)
   *   - tools: (Optional) Function/tool declarations for tool use
   *   - config: (Optional) Generation parameters (temperature, maxTokens)
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<GenerateContentResponse> in Gemini format containing:
   *   - candidates: Array of generated responses with content and stop_reason
   *   - usageMetadata: Token usage (input_tokens, output_tokens, total)
   */
  async generateContent(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<GenerateContentResponse> {
    // Convert Gemini → Anthropic format
    const anthropicRequest = convertGeminiToAnthropic(request, this.modelName);

    // Call Anthropic API
    const response = await this.client.messages.create(anthropicRequest);

    // Convert Anthropic → Gemini format
    return convertAnthropicToGemini(response);
  }

  /**
   * Generates content using Anthropic's streaming Messages API.
   *
   * Used for real-time text generation where tokens are received incrementally.
   * Claude streaming provides better UX for long-form content generation.
   *
   * @param request - GenerateContentRequest in Gemini format (same as generateContent)
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<AsyncGenerator<GenerateContentResponse>> - Async generator yielding:
   *   - Incremental response chunks in Gemini format
   *   - Each chunk contains partial text or tool use information
   *   - Stream ends when message is complete
   */
  async generateContentStream(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<AsyncGenerator<GenerateContentResponse>> {
    const anthropicRequest = convertGeminiToAnthropic(request, this.modelName);

    // Anthropic streaming
    const stream = await this.client.messages.create({
      ...anthropicRequest,
      stream: true,
    });

    return convertAnthropicStreamToGemini(stream);
  }

  /**
   * Estimates token count for a given request.
   *
   * Used for budget management and API cost estimation before making requests.
   * Uses a simple heuristic (4 characters ≈ 1 token) for fast estimation.
   *
   * @param request - CountTokensRequest containing:
   *   - contents: Array of conversation messages to count tokens for
   * @returns Promise<CountTokensResponse> containing:
   *   - totalTokens: Estimated total token count for the input
   */
  async countTokens(request: CountTokensRequest): Promise<CountTokensResponse> {
    // Simple estimation (4 chars ≈ 1 token)
    const content = JSON.stringify(request.contents);
    const totalTokens = Math.ceil(content.length / 4);
    return { totalTokens };
  }

  /**
   * Indicates whether this provider supports summarized thinking mode.
   *
   * Used by the system to determine if extended thinking tokens should be summarized.
   * Claude models support extended thinking, so returns true.
   *
   * @returns boolean - true for Claude (extended thinking support)
   */
  useSummarizedThinking(): boolean {
    // Claude supports extended thinking
    return true;
  }
}
