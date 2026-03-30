/**
 * Gemini Content Generator (Google AI)
 *
 * This is the simplest provider - uses native Gemini format!
 * No format conversion needed since our universal format IS Gemini format.
 * This demonstrates why Gemini was chosen as the universal format.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import type {
  GenerateContentRequest,
  GenerateContentResponse,
  CountTokensRequest,
  CountTokensResponse,
  ContentGeneratorConfig,
} from '../../types/ai-types.js';
import type { ContentGenerator } from '../content-generator.js';

export class GeminiContentGenerator implements ContentGenerator {
  private client: GoogleGenerativeAI;
  private modelName: string;

  /**
   * Initializes the Gemini content generator.
   *
   * Used to set up the Google Generative AI client with API credentials.
   * Requires a valid Gemini API key from Google AI Studio.
   *
   * @param config - Configuration object containing:
   *   - model: Gemini model name (e.g., 'gemini-pro', 'gemini-pro-vision')
   *   - apiKey: Google AI API key for authentication (required)
   * @throws Error if apiKey is not provided
   */
  constructor(config: ContentGeneratorConfig) {
    this.modelName = config.model;

    if (!config.apiKey) {
      throw new Error('Gemini API key is required');
    }

    this.client = new GoogleGenerativeAI(config.apiKey);
  }

  /**
   * Generates content using Google's Gemini API (non-streaming).
   *
   * Used for single-shot text generation with complete response.
   * No format conversion needed - passes request directly to Gemini API!
   *
   * @param request - GenerateContentRequest in native Gemini format containing:
   *   - contents: Array of conversation messages with roles and parts
   *   - tools: (Optional) Function declarations for function calling
   *   - config: (Optional) Temperature, maxTokens, etc.
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<GenerateContentResponse> in native Gemini format containing:
   *   - candidates: Array of generated responses
   *   - usageMetadata: Token usage information
   */
  async generateContent(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<GenerateContentResponse> {
    const model = this.client.getGenerativeModel({
      model: this.modelName,
    });

    // No conversion needed! Gemini uses the same format
    const result = await model.generateContent({
      contents: request.contents as any,
      tools: request.tools as any,
      generationConfig: {
        temperature: request.config?.temperature,
        maxOutputTokens: request.config?.maxTokens,
      },
    });

    return result.response as any;
  }

  /**
   * Generates content using Google's Gemini streaming API.
   *
   * Used for real-time text generation where tokens are received incrementally.
   * No format conversion needed - native Gemini streaming!
   *
   * @param request - GenerateContentRequest in native Gemini format
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<AsyncGenerator<GenerateContentResponse>> - Async generator yielding:
   *   - Incremental response chunks in native Gemini format
   *   - Each chunk contains partial text or function call information
   */
  async generateContentStream(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<AsyncGenerator<GenerateContentResponse>> {
    const model = this.client.getGenerativeModel({
      model: this.modelName,
    });

    const result = await model.generateContentStream({
      contents: request.contents as any,
      tools: request.tools as any,
      generationConfig: {
        temperature: request.config?.temperature,
        maxOutputTokens: request.config?.maxTokens,
      },
    });

    return this.convertStream(result.stream);
  }

  /**
   * Pass-through helper for Gemini streaming chunks.
   *
   * Used to maintain consistent interface - just yields chunks as-is.
   * No conversion needed since already in Gemini format.
   *
   * @param stream - AsyncGenerator of Gemini response chunks
   * @returns AsyncGenerator<GenerateContentResponse> yielding the same chunks
   */
  private async *convertStream(
    stream: AsyncGenerator<any>,
  ): AsyncGenerator<GenerateContentResponse> {
    for await (const chunk of stream) {
      yield chunk as GenerateContentResponse;
    }
  }

  /**
   * Counts tokens using Gemini's native token counting API.
   *
   * Used for accurate token budget management before making requests.
   * Gemini provides exact token counts unlike other providers' estimations.
   *
   * @param request - CountTokensRequest containing:
   *   - contents: Array of conversation messages to count tokens for
   * @returns Promise<CountTokensResponse> containing:
   *   - totalTokens: Exact token count from Gemini API
   */
  async countTokens(
    request: CountTokensRequest,
  ): Promise<CountTokensResponse> {
    const model = this.client.getGenerativeModel({
      model: this.modelName,
    });

    const result = await model.countTokens({
      contents: request.contents as any,
    });

    return {
      totalTokens: result.totalTokens,
    };
  }

  /**
   * Indicates whether this provider supports summarized thinking mode.
   *
   * Used by the system to determine if extended thinking tokens should be summarized.
   * Gemini models don't have special thinking modes, so returns false.
   *
   * @returns boolean - false for Gemini (no thinking mode support)
   */
  useSummarizedThinking(): boolean {
    return false;
  }
}
