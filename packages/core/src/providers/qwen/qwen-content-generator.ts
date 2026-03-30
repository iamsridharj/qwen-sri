/**
 * Qwen Content Generator with OAuth2
 *
 * This provider uses DashScope's OpenAI-compatible API with OAuth2 authentication.
 * Manages OAuth token lifecycle (authentication, refresh, expiry) automatically.
 * Uses OpenAI-compatible format internally but requires special auth handling.
 */

import type {
  GenerateContentRequest,
  GenerateContentResponse,
  CountTokensRequest,
  CountTokensResponse,
  ContentGeneratorConfig,
} from '../../types/ai-types.js';
import type { ContentGenerator } from '../content-generator.js';

export class QwenContentGenerator implements ContentGenerator {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private tokenExpiry: number = 0;
  private config: ContentGeneratorConfig;

  /**
   * Initializes the Qwen content generator.
   *
   * Used to set up the provider for OAuth2-based authentication with DashScope.
   * Tokens are obtained later via authenticate() method.
   *
   * @param config - Configuration object containing:
   *   - model: Qwen model name (e.g., 'qwen-turbo', 'qwen-plus', 'qwen-max')
   *   - Other config properties (not used in OAuth flow)
   */
  constructor(config: ContentGeneratorConfig) {
    this.config = config;
    // OAuth tokens will be set via authenticate()
  }

  /**
   * Initiates OAuth2 authentication flow with Qwen/DashScope.
   *
   * Used to obtain initial access token and refresh token via browser-based OAuth.
   * In production, this would:
   * 1. Open browser to DashScope OAuth URL with PKCE challenge
   * 2. Handle callback with authorization code
   * 3. Exchange code for access token + refresh token
   *
   * Currently uses placeholder tokens for demonstration.
   *
   * @returns Promise<void> - Completes when authentication is successful
   */
  async authenticate(): Promise<void> {
    // Simplified OAuth flow
    // In real implementation, this would:
    // 1. Open browser to OAuth URL
    // 2. Handle callback with authorization code
    // 3. Exchange code for access token + refresh token

    console.log('🔐 Qwen OAuth authentication required');
    console.log('Opening browser for authentication...');

    // Placeholder: In reality, you'd use PKCE flow
    this.accessToken = 'qwen_access_token_placeholder';
    this.refreshToken = 'qwen_refresh_token_placeholder';
    this.tokenExpiry = Date.now() + 3600000; // 1 hour
  }

  /**
   * Ensures a valid OAuth access token is available before API calls.
   *
   * Used internally before every API request to check token validity.
   * Automatically refreshes expired tokens or re-authenticates if needed.
   *
   * @returns Promise<void> - Completes when valid token is guaranteed
   */
  private async ensureValidToken(): Promise<void> {
    if (!this.accessToken || Date.now() >= this.tokenExpiry) {
      if (this.refreshToken) {
        await this.refreshAccessToken();
      } else {
        await this.authenticate();
      }
    }
  }

  /**
   * Refreshes the access token using the refresh token.
   *
   * Used when access token expires but refresh token is still valid.
   * In production, calls DashScope token endpoint with refresh_token grant.
   *
   * Currently uses placeholder for demonstration.
   *
   * @returns Promise<void> - Completes when new access token is obtained
   */
  private async refreshAccessToken(): Promise<void> {
    console.log('🔄 Refreshing Qwen access token...');

    // Placeholder: Real implementation would call Qwen token endpoint
    this.accessToken = 'qwen_refreshed_token';
    this.tokenExpiry = Date.now() + 3600000;
  }

  /**
   * Generates content using DashScope's OpenAI-compatible API (non-streaming).
   *
   * Used for single-shot text generation with complete response.
   * Ensures valid OAuth token, converts format, calls DashScope, converts response.
   *
   * @param request - GenerateContentRequest in Gemini format containing:
   *   - contents: Array of conversation messages
   *   - tools: (Optional) Function declarations
   *   - config: (Optional) Generation parameters
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<GenerateContentResponse> in Gemini format containing:
   *   - candidates: Array of generated responses
   *   - usageMetadata: Token usage information
   */
  async generateContent(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<GenerateContentResponse> {
    await this.ensureValidToken();

    // Use OpenAI-compatible API with OAuth token
    const response = await fetch(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.config.model || 'qwen-turbo',
          messages: this.convertToMessages(request),
          stream: false,
        }),
      },
    );

    const data = await response.json();
    return this.convertToGeminiFormat(data);
  }

  /**
   * Generates content using DashScope's streaming API.
   *
   * Used for real-time text generation where tokens are received incrementally.
   * Ensures valid OAuth token before initiating stream.
   *
   * @param request - GenerateContentRequest in Gemini format
   * @param userPromptId - Unique identifier for tracking this prompt
   * @returns Promise<AsyncGenerator<GenerateContentResponse>> yielding Gemini format chunks
   */
  async generateContentStream(
    request: GenerateContentRequest,
    userPromptId: string,
  ): Promise<AsyncGenerator<GenerateContentResponse>> {
    await this.ensureValidToken();

    return this.streamResponse(request);
  }

  /**
   * Processes DashScope streaming response using Server-Sent Events (SSE).
   *
   * Used internally to handle streaming responses from DashScope API.
   * Reads SSE format, parses JSON chunks, converts to Gemini format.
   *
   * @param request - GenerateContentRequest in Gemini format
   * @returns AsyncGenerator<GenerateContentResponse> yielding converted Gemini chunks
   */
  private async *streamResponse(
    request: GenerateContentRequest,
  ): AsyncGenerator<GenerateContentResponse> {
    const response = await fetch(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.config.model || 'qwen-turbo',
          messages: this.convertToMessages(request),
          stream: true,
        }),
      },
    );

    if (!response.body) return;

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(line => line.trim());

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);
            yield this.convertToGeminiFormat(parsed);
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  }

  /**
   * Converts Gemini request format to OpenAI message format.
   *
   * Used to transform Gemini contents into OpenAI-compatible messages for DashScope.
   * Extracts text parts and maps roles ('model' → 'assistant').
   *
   * @param request - GenerateContentRequest in Gemini format
   * @returns Array of OpenAI message objects with role and content
   */
  private convertToMessages(request: GenerateContentRequest): any[] {
    return request.contents.map(content => ({
      role: content.role === 'model' ? 'assistant' : content.role,
      content: content.parts
        .filter(p => 'text' in p)
        .map(p => (p as any).text)
        .join('\n'),
    }));
  }

  /**
   * Converts OpenAI-compatible response to Gemini format.
   *
   * Used to transform DashScope's OpenAI-compatible responses to universal Gemini format.
   * Handles both streaming (delta.content) and non-streaming (message.content) responses.
   *
   * @param data - OpenAI-compatible response object from DashScope containing:
   *   - choices: Array with message or delta content
   *   - finish_reason: Why generation stopped
   * @returns GenerateContentResponse in Gemini format with candidates array
   */
  private convertToGeminiFormat(data: any): GenerateContentResponse {
    const choice = data.choices?.[0];
    if (!choice) return { candidates: [] };

    return {
      candidates: [{
        content: {
          role: 'model',
          parts: [{ text: choice.message?.content || choice.delta?.content || '' }],
        },
        finishReason: choice.finish_reason,
      }],
    };
  }

  /**
   * Estimates token count for a given request.
   *
   * Used for budget management and cost estimation.
   * Uses simple heuristic (4 characters ≈ 1 token) for fast estimation.
   *
   * @param request - CountTokensRequest containing:
   *   - contents: Array of conversation messages
   * @returns Promise<CountTokensResponse> containing:
   *   - totalTokens: Estimated total token count
   */
  async countTokens(request: CountTokensRequest): Promise<CountTokensResponse> {
    const content = JSON.stringify(request.contents);
    return { totalTokens: Math.ceil(content.length / 4) };
  }

  /**
   * Indicates whether this provider supports summarized thinking mode.
   *
   * Used by the system to determine if extended thinking tokens should be summarized.
   * Qwen models don't have special thinking modes, so returns false.
   *
   * @returns boolean - false for Qwen (no thinking mode support)
   */
  useSummarizedThinking(): boolean {
    return false;
  }
}
