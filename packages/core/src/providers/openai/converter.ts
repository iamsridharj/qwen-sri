import type OpenAI from "openai";
import type {
  GenerateContentRequest,
  GenerateContentResponse,
  Content,
  Part,
  Tool,
} from "../../types/ai-types.js";

/**
 * Converts a Gemini format request to OpenAI chat completion format.
 *
 * Used to transform universal Gemini format into OpenAI-specific API format.
 * Handles message conversion, tool declarations, and generation config mapping.
 *
 * @param request - GenerateContentRequest in Gemini format containing:
 *   - contents: Array of conversation messages
 *   - tools: (Optional) Function declarations for tool calling
 *   - config: (Optional) Temperature, maxTokens, etc.
 * @param model - OpenAI model name (e.g., 'gpt-4', 'gpt-3.5-turbo')
 * @returns OpenAI.Chat.ChatCompletionCreateParams with:
 *   - model: Model identifier
 *   - messages: Array of ChatCompletionMessageParam
 *   - tools: (Optional) Array of function tools
 *   - temperature, max_tokens: Generation parameters
 */
export function convertGeminiToOpenAI(
  request: GenerateContentRequest,
  model: string,
): OpenAI.Chat.ChatCompletionCreateParams {
  // Convert messages
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] =
    request.contents.map(convertContentToOpenAI);

  // Convert tools
  const tools = request.tools ? convertToolsToOpenAI(request.tools) : undefined;

  return {
    model,
    messages,
    tools,
    temperature: request.config?.temperature,
    max_tokens: request.config?.maxTokens,
  };
}

/**
 * Converts a single Gemini Content object to OpenAI message format.
 *
 * Used internally by convertGeminiToOpenAI to transform individual messages.
 * Handles different message types: text, function calls, function responses.
 *
 * @param content - Gemini Content object containing:
 *   - role: 'user', 'model', or 'function'
 *   - parts: Array of text, functionCall, or functionResponse parts
 * @returns OpenAI.Chat.ChatCompletionMessageParam - OpenAI message with appropriate role and content
 */
function convertContentToOpenAI(
  content: Content,
): OpenAI.Chat.ChatCompletionMessageParam {
  const role = content.role === "model" ? "assistant" : content.role;

  // Text-only message
  const textParts = content.parts.filter((p) => "text" in p);
  if (textParts.length > 0 && content.parts.length === textParts.length) {
    return {
      role: role as "user" | "assistant",
      content: textParts.map((p) => (p as any).text).join("\n"),
    };
  }

  // Function call message
  const functionCalls = content.parts.filter((p) => "functionCall" in p);
  if (functionCalls.length > 0) {
    const toolCalls = functionCalls.map((part, index) => {
      const fc = (part as any).functionCall;
      return {
        id: `call_${index}`,
        type: "function" as const,
        function: {
          name: fc.name,
          arguments: JSON.stringify(fc.args),
        },
      };
    });

    return {
      role: "assistant",
      content:
        textParts.length > 0
          ? textParts.map((p) => (p as any).text).join("\n")
          : null,
      tool_calls: toolCalls,
    };
  }

  // Function response message
  const functionResponses = content.parts.filter(
    (p) => "functionResponse" in p,
  );
  if (functionResponses.length > 0) {
    const fr = (functionResponses[0] as any).functionResponse;
    return {
      role: "tool",
      tool_call_id: "call_0", // Simplified
      content: JSON.stringify(fr.response),
    };
  }

  // Fallback
  return {
    role: "user",
    content: "Unknown content type",
  };
}

/**
 * Converts Gemini tool declarations to OpenAI function tool format.
 *
 * Used to transform function declarations from Gemini format to OpenAI's tool schema.
 * Flattens tool declarations since Gemini groups functions while OpenAI has flat array.
 *
 * @param tools - Array of Gemini Tool objects containing:
 *   - functionDeclarations: Array of function schemas with name, description, parameters
 * @returns Array of OpenAI.Chat.ChatCompletionTool with type='function' and function details
 */
function convertToolsToOpenAI(tools: Tool[]): OpenAI.Chat.ChatCompletionTool[] {
  const openAITools: OpenAI.Chat.ChatCompletionTool[] = [];

  for (const tool of tools) {
    for (const func of tool.functionDeclarations) {
      openAITools.push({
        type: "function",
        function: {
          name: func.name,
          description: func.description,
          parameters: func.parameters as any,
        },
      });
    }
  }

  return openAITools;
}

/**
 * Converts OpenAI chat completion response to Gemini format.
 *
 * Used to transform OpenAI API responses back to universal Gemini format.
 * Extracts text content, tool calls, usage metadata and maps them to Gemini schema.
 *
 * @param response - OpenAI.Chat.ChatCompletion containing:
 *   - choices: Array of completion choices with message and finish_reason
 *   - usage: Token usage statistics (prompt_tokens, completion_tokens, total_tokens)
 * @returns GenerateContentResponse in Gemini format with:
 *   - candidates: Array containing converted content and finishReason
 *   - usageMetadata: Mapped token usage information
 */
export function convertOpenAIToGemini(
  response: OpenAI.Chat.ChatCompletion,
): GenerateContentResponse {
  const choice = response.choices[0];
  if (!choice) {
    return { candidates: [] };
  }

  const message = choice.message;
  const parts: Part[] = [];

  // Text content
  if (message.content) {
    parts.push({ text: message.content });
  }

  // Tool calls
  if (message.tool_calls) {
    for (const toolCall of message.tool_calls) {
      if (toolCall.type === 'function') {
        parts.push({
          functionCall: {
            name: toolCall.function.name,
            args: JSON.parse(toolCall.function.arguments || "{}"),
          },
        } as any);
      }
    }
  }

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
    usageMetadata: response.usage
      ? {
          promptTokenCount: response.usage.prompt_tokens,
          candidatesTokenCount: response.usage.completion_tokens,
          totalTokenCount: response.usage.total_tokens,
        }
      : undefined,
  };
}
