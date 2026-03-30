/**
 * OpenAI Content Generator
 * Supports OpenAI and OpenAI-compatible APIs (DashScope, etc.)
 *
 * This provider converts Gemini format requests to OpenAI format,
 * calls the OpenAI API, and converts responses back to Gemini format.
 */

import OpenAI from "openai";
import type {
  ContentGenerator,
} from "../content-generator.js";

import type {
  GenerateContentRequest,
  GenerateContentResponse,
  CountTokensRequest,
  CountTokensResponse,
  ContentGeneratorConfig,
} from "../../types/ai-types.js";

import {
  convertGeminiToOpenAI,
  convertOpenAIToGemini,
} from "./converter.js";

export class OpenAIContentGenerator implements ContentGenerator {
  private client: OpenAI;
  private modelName: string;

  /**
   * Initializes the OpenAI content generator.
   *
   * Used to set up the OpenAI client with API credentials and configuration.
   * Supports custom baseURL for OpenAI-compatible APIs like vLLM, DashScope.
   *
   * @param config - Configuration object containing:
   *   - model: The model name (e.g., 'gpt-4', 'gpt-3.5-turbo')
   *   - apiKey: OpenAI API key for authentication
   *   - baseUrl: (Optional) Custom API endpoint for OpenAI-compatible services
   *   - timeout: (Optional) Request timeout in milliseconds (default: 120000)
   *   - maxRetries: (Optional) Maximum number of retry attempts (default: 3)
   */
  constructor(config: ContentGeneratorConfig) {
    this.modelName = config.model;

    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseUrl || "https://api.openai.com/v1",
      timeout: config.timeout || 120000, // 2 minutes default
      maxRetries: config.maxRetries || 3,
    });
  }

  /**
   * Generates content using OpenAI's chat completion API (non-streaming).
   *
   * Used for single-shot text generation with complete response.
   * Converts Gemini format → OpenAI format → calls API → converts back to Gemini format.
   *
   * @param request - GenerateContentRequest in Gemini format containing:
   *   - contents: Array of conversation messages with roles and parts
   *   - tools: (Optional) Function/tool declarations for function calling
   *   - config: (Optional) Generation parameters (temperature, maxTokens)
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<GenerateContentResponse> in Gemini format containing:
   *   - candidates: Array of generated responses with content and finish reason
   *   - usageMetadata: Token usage information (prompt, completion, total)
   */
  async generateContent(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<GenerateContentResponse> {
    // Convert Gemini format → OpenAI format
    const openAIRequest = convertGeminiToOpenAI(request, this.modelName);

    // Call OpenAI API
    const response = await this.client.chat.completions.create({
      ...openAIRequest,
      stream: false,
    });

    // Convert OpenAI response → Gemini format
    return convertOpenAIToGemini(response);
  }

  /**
   * Generates content using OpenAI's streaming chat completion API.
   *
   * Used for real-time text generation where tokens are received incrementally.
   * Enables better UX by showing partial responses as they're generated.
   *
   * @param request - GenerateContentRequest in Gemini format (same as generateContent)
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<AsyncGenerator<GenerateContentResponse>> - Async generator yielding:
   *   - Incremental response chunks in Gemini format
   *   - Each chunk contains partial text or function call information
   *   - Stream ends when generation is complete
   */
  async generateContentStream(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<AsyncGenerator<GenerateContentResponse>> {
    const openAIRequest = convertGeminiToOpenAI(request, this.modelName);

    const stream = await this.client.chat.completions.create({
      ...openAIRequest,
      stream: true,
    });

    return this.processStream(stream);
  }

  /**
   * Processes OpenAI streaming response chunks and converts them to Gemini format.
   *
   * Used internally to iterate through stream chunks and transform each one.
   * Filters out empty chunks that don't contain meaningful content.
   *
   * @param stream - AsyncIterable of OpenAI ChatCompletionChunk objects
   * @returns AsyncGenerator<GenerateContentResponse> yielding converted Gemini chunks
   */
  private async *processStream(
    stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>,
  ): AsyncGenerator<GenerateContentResponse> {
    for await (const chunk of stream) {
      // Convert each chunk from OpenAI → Gemini format
      const geminiChunk = this.convertChunkToGemini(chunk);
      if (geminiChunk) {
        yield geminiChunk;
      }
    }
  }

  /**
   * Converts a single OpenAI streaming chunk to Gemini format.
   *
   * Used to transform incremental OpenAI responses into the universal Gemini format.
   * Handles both text deltas and function call deltas from streaming responses.
   *
   * @param chunk - OpenAI ChatCompletionChunk containing:
   *   - choices: Array of completion choices
   *   - delta: Incremental content (text or tool_calls)
   * @returns GenerateContentResponse in Gemini format with partial content, or null if chunk is empty
   */
  private convertChunkToGemini(
    chunk: OpenAI.Chat.Completions.ChatCompletionChunk,
  ): GenerateContentResponse | null {
    const choice = chunk.choices[0];
    if (!choice) return null;

    const delta = choice.delta;
    const parts: any[] = [];

    // Text content
    if (delta.content) {
      parts.push({ text: delta.content });
    }

    // Tool calls
    if (delta.tool_calls) {
      for (const toolCall of delta.tool_calls) {
        if (toolCall.function) {
          parts.push({
            functionCall: {
              name: toolCall.function.name || "",
              args: toolCall.function.arguments
                ? JSON.parse(toolCall.function.arguments)
                : {},
            },
          });
        }
      }
    }

    if (parts.length === 0) return null;

    return {
      candidates: [
        {
          content: {
            role: "model",
            parts,
          },
          finishReason: choice.finish_reason || undefined,
        },
      ],
    };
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
    // Simple character-based estimation (4 chars ≈ 1 token)
    const content = JSON.stringify(request.contents);
    const totalTokens = Math.ceil(content.length / 4);

    return { totalTokens };
  }

  /**
   * Indicates whether this provider supports summarized thinking mode.
   *
   * Used by the system to determine if extended thinking tokens should be summarized.
   * OpenAI models don't have special thinking modes, so returns false.
   *
   * @returns boolean - false for OpenAI (no thinking mode support)
   */
  useSummarizedThinking(): boolean {
    return false;
  }
}
