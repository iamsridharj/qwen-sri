/**
 * Converts between Gemini format and Anthropic (Claude) format
 *
 * Handles Anthropic-specific requirements:
 * - System messages must be separated from conversation messages
 * - Content blocks use different structure (text, tool_use, tool_result)
 * - Tool schema uses input_schema instead of parameters
 */

import type Anthropic from "@anthropic-ai/sdk";
import type {
  GenerateContentRequest,
  GenerateContentResponse,
  Content,
  Part,
  Tool,
} from "../../types/ai-types.js";

/**
 * Converts a Gemini format request to Anthropic Messages API format.
 *
 * Used to transform universal Gemini format into Anthropic-specific API format.
 * Separates system messages (required by Anthropic) and converts tools/content blocks.
 *
 * @param request - GenerateContentRequest in Gemini format containing:
 *   - contents: Array of conversation messages (system messages extracted)
 *   - tools: (Optional) Function declarations for tool use
 *   - config: (Optional) Temperature, maxTokens, etc.
 * @param model - Anthropic model name (e.g., 'claude-3-opus-20240229')
 * @returns Anthropic.MessageCreateParamsNonStreaming with:
 *   - model: Model identifier
 *   - messages: Array of MessageParam (without system messages)
 *   - system: Separated system prompt string
 *   - tools: (Optional) Array of tool schemas
 *   - max_tokens, temperature: Generation parameters
 */
export function convertGeminiToAnthropic(
  request: GenerateContentRequest,
  model: string,
): Anthropic.MessageCreateParamsNonStreaming {
  // Extract system message (Anthropic separates system from messages)
  let system: string | undefined;
  const messages: Anthropic.MessageParam[] = [];

  for (const content of request.contents) {
    // System messages go to 'system' field
    if (content.role === "user" && isSystemMessage(content)) {
      system = extractTextFromParts(content.parts);
      continue;
    }

    // Convert role
    const role = content.role === "model" ? "assistant" : "user";

    // Convert parts to content blocks
    const contentBlocks = convertPartsToAnthropicContent(content.parts);

    messages.push({
      role,
      content: contentBlocks,
    });
  }

  // Convert tools
  const tools = request.tools
    ? convertToolsToAnthropic(request.tools)
    : undefined;

  return {
    model,
    messages,
    system,
    tools,
    max_tokens: request.config?.maxTokens || 4096,
    temperature: request.config?.temperature,
  };
}

/**
 * Checks if a Content object represents a system message.
 *
 * Used to identify system messages that need to be extracted to the 'system' field.
 * Anthropic requires system messages to be separate from conversation messages.
 *
 * @param content - Gemini Content object to check
 * @returns boolean - true if this is a simple text-only user message (candidate for system)
 */
function isSystemMessage(content: Content): boolean {
  return content.parts.length === 1 && "text" in content.parts[0];
}

/**
 * Extracts and concatenates text from an array of Gemini parts.
 *
 * Used to build system prompt strings from Content parts.
 *
 * @param parts - Array of Gemini Part objects (text, functionCall, functionResponse)
 * @returns string - Concatenated text content separated by newlines
 */
function extractTextFromParts(parts: Part[]): string {
  return parts
    .filter((p) => "text" in p)
    .map((p) => (p as any).text)
    .join("\n");
}

/**
 * Converts Gemini parts array to Anthropic content block format.
 *
 * Used to transform Gemini's part-based content into Anthropic's block structure.
 * Handles text blocks, tool_use blocks, and tool_result blocks.
 *
 * @param parts - Array of Gemini Part objects containing:
 *   - text: Plain text content
 *   - functionCall: Tool/function invocation
 *   - functionResponse: Tool/function result
 * @returns Array of Anthropic content blocks (TextBlockParam | ToolUseBlockParam | ToolResultBlockParam)
 */
function convertPartsToAnthropicContent(
  parts: Part[],
): Array<Anthropic.TextBlockParam | Anthropic.ToolUseBlockParam | Anthropic.ToolResultBlockParam> {
  const blocks: Array<Anthropic.TextBlockParam | Anthropic.ToolUseBlockParam | Anthropic.ToolResultBlockParam> = [];

  for (const part of parts) {
    if ("text" in part) {
      blocks.push({
        type: "text",
        text: (part as any).text,
      });
    } else if ("functionCall" in part) {
      const fc = (part as any).functionCall;
      blocks.push({
        type: "tool_use",
        id: `toolu_${Date.now()}`,
        name: fc.name,
        input: fc.args,
      });
    } else if ("functionResponse" in part) {
      const fr = (part as any).functionResponse;
      blocks.push({
        type: "tool_result",
        tool_use_id: `toolu_${Date.now()}`,
        content: JSON.stringify(fr.response),
      });
    }
  }

  return blocks;
}

/**
 * Converts Gemini tool declarations to Anthropic tool format.
 *
 * Used to transform function declarations from Gemini format to Anthropic's tool schema.
 * Anthropic uses 'input_schema' instead of 'parameters' for function arguments.
 *
 * @param tools - Array of Gemini Tool objects containing:
 *   - functionDeclarations: Array of function schemas with name, description, parameters
 * @returns Array of Anthropic.Tool with name, description, and input_schema
 */
function convertToolsToAnthropic(tools: Tool[]): Anthropic.Tool[] {
  const anthropicTools: Anthropic.Tool[] = [];

  for (const tool of tools) {
    for (const func of tool.functionDeclarations) {
      anthropicTools.push({
        name: func.name,
        description: func.description,
        input_schema: func.parameters as any,
      });
    }
  }

  return anthropicTools;
}

/**
 * Converts Anthropic Message response to Gemini format.
 *
 * Used to transform Anthropic API responses back to universal Gemini format.
 * Extracts content blocks (text, tool_use), maps stop_reason, and usage metadata.
 *
 * @param response - Anthropic.Message containing:
 *   - content: Array of content blocks (text or tool_use)
 *   - stop_reason: Why generation stopped
 *   - usage: Token usage (input_tokens, output_tokens)
 * @returns GenerateContentResponse in Gemini format with:
 *   - candidates: Array containing converted content and finishReason
 *   - usageMetadata: Mapped token usage information
 */
export function convertAnthropicToGemini(
  response: Anthropic.Message,
): GenerateContentResponse {
  const parts: Part[] = [];

  // Convert content blocks
  for (const block of response.content) {
    if (block.type === "text") {
      parts.push({ text: block.text });
    } else if (block.type === "tool_use") {
      parts.push({
        functionCall: {
          name: block.name,
          args: block.input as Record<string, unknown>,
        },
      } as any);
    }
  }

  return {
    candidates: [
      {
        content: {
          role: "model",
          parts,
        },
        finishReason: response.stop_reason || undefined,
      },
    ],
    usageMetadata: {
      promptTokenCount: response.usage.input_tokens,
      candidatesTokenCount: response.usage.output_tokens,
      totalTokenCount:
        response.usage.input_tokens + response.usage.output_tokens,
    },
  };
}

/**
 * Converts Anthropic streaming events to Gemini format chunks.
 *
 * Used to transform Anthropic's event-based streaming into Gemini format chunks.
 * Processes content_block_delta (text streaming) and content_block_start (tool use) events.
 *
 * @param stream - AsyncIterable of Anthropic.MessageStreamEvent containing:
 *   - content_block_delta: Text deltas during streaming
 *   - content_block_start: Tool use blocks when model calls functions
 * @returns AsyncGenerator<GenerateContentResponse> yielding Gemini format chunks with partial content
 */
export async function* convertAnthropicStreamToGemini(
  stream: AsyncIterable<Anthropic.MessageStreamEvent>,
): AsyncGenerator<GenerateContentResponse> {
  for await (const event of stream) {
    // Content block delta (text streaming)
    if (event.type === "content_block_delta") {
      const delta = event.delta;

      if (delta.type === "text_delta") {
        yield {
          candidates: [
            {
              content: {
                role: "model",
                parts: [{ text: delta.text }],
              },
            },
          ],
        };
      }
    }

    // Tool use block
    if (event.type === "content_block_start") {
      const block = event.content_block;

      if (block.type === "tool_use") {
        yield {
          candidates: [
            {
              content: {
                role: "model",
                parts: [
                  {
                    functionCall: {
                      name: block.name,
                      args: block.input as Record<string, unknown>,
                    },
                  } as any,
                ],
              },
            },
          ],
        };
      }
    }
  }
}
