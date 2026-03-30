/**
 * Core AI provider types
 */

/**
 * Available AI provider types
 */
export enum AuthType {
  USE_OPENAI = "openai",
  QWEN_OAUTH = "qwen-oauth",
  USE_GEMINI = "gemini",
  USE_VERTEX_AI = "vertex-ai",
  USE_ANTHROPIC = "anthropic",
}

/**
 * Model capabilities
 */
export interface InputModalities {
  image?: boolean;
  pdf?: boolean;
  audio?: boolean;
  video?: boolean;
}

/**
 * Configuration for content generator
 */
export interface ContentGeneratorConfig {
  model: string;
  apiKey?: string;
  apiKeyEnvKey?: string;
  baseUrl?: string;
  authType?: AuthType;
  timeout?: number;
  maxRetries?: number;
  temperature?: number;
  maxTokens?: number;
}

/**
 * Request parameters for generating content
 */
export interface GenerateContentRequest {
  contents: Content[];
  tools?: Tool[];
  config?: {
    temperature?: number;
    maxTokens?: number;
    abortSignal?: AbortSignal;
  };
}

/**
 * Message content
 */
export interface Content {
  role: "user" | "model" | "function";
  parts: Part[];
}

/**
 * Content part (can be text, image, function call, etc.)
 */
export type Part = TextPart | FunctionCallPart | FunctionResponsePart;

export interface TextPart {
  text: string;
}

export interface FunctionCallPart {
  functionCall: {
    name: string;
    args: Record<string, unknown>;
  };
}

export interface FunctionResponsePart {
  functionResponse: {
    name: string;
    response: Record<string, unknown>;
  };
}

/**
 * Tool definition
 */
export interface Tool {
  functionDeclarations: FunctionDeclaration[];
}

export interface FunctionDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
}

/**
 * Response from content generation
 */
export interface GenerateContentResponse {
  candidates?: Candidate[];
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

export interface Candidate {
  content: Content;
  finishReason?: string;
}

/**
 * Token counting
 */
export interface CountTokensRequest {
  contents: Content[];
}

export interface CountTokensResponse {
  totalTokens: number;
}
