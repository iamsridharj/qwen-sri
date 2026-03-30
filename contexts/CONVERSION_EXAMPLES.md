# Live Conversion Examples from Code

This document shows **actual code examples** from our converters with real-world scenarios.

## Example 1: Simple Text Conversion (OpenAI)

### Input: Gemini Format
```typescript
const geminiRequest: GenerateContentRequest = {
  contents: [
    {
      role: "user",
      parts: [
        { text: "Explain TypeScript generics" }
      ]
    }
  ],
  config: {
    temperature: 0.7,
    maxTokens: 1000
  }
}
```

### Conversion Code (`openai/converter.ts`)
```typescript
export function convertGeminiToOpenAI(
  request: GenerateContentRequest,
  model: string,
): OpenAI.Chat.ChatCompletionCreateParams {
  // Convert messages
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] =
    request.contents.map(convertContentToOpenAI);

  // Convert tools (none in this example)
  const tools = request.tools ? convertToolsToOpenAI(request.tools) : undefined;

  return {
    model,
    messages,
    tools,
    temperature: request.config?.temperature,
    max_tokens: request.config?.maxTokens,
  };
}

function convertContentToOpenAI(content: Content): OpenAI.Chat.ChatCompletionMessageParam {
  const role = content.role === "model" ? "assistant" : content.role;

  // Text-only message
  const textParts = content.parts.filter((p) => "text" in p);
  if (textParts.length > 0 && content.parts.length === textParts.length) {
    return {
      role: role as "user" | "assistant",
      content: textParts.map((p) => (p as any).text).join("\n"),
    };
  }

  // ... other cases
}
```

### Output: OpenAI Format
```typescript
const openAIRequest = {
  model: "gpt-4",
  messages: [
    {
      role: "user",
      content: "Explain TypeScript generics"
    }
  ],
  temperature: 0.7,
  max_tokens: 1000
}
```

---

## Example 2: Function Calling (OpenAI → Gemini)

### Scenario: AI wants to call a weather function

### Input: OpenAI Response
```typescript
const openAIResponse: OpenAI.Chat.ChatCompletion = {
  id: "chatcmpl-abc123",
  object: "chat.completion",
  created: 1677652288,
  model: "gpt-4",
  choices: [
    {
      index: 0,
      message: {
        role: "assistant",
        content: null,
        tool_calls: [
          {
            id: "call_abc123xyz",
            type: "function",
            function: {
              name: "get_weather",
              arguments: "{\"city\":\"Tokyo\",\"units\":\"celsius\"}"  // ← JSON STRING!
            }
          }
        ]
      },
      finish_reason: "tool_calls"
    }
  ],
  usage: {
    prompt_tokens: 50,
    completion_tokens: 20,
    total_tokens: 70
  }
}
```

### Conversion Code (`openai/converter.ts`)
```typescript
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

  // Tool calls - CONVERT HERE!
  if (message.tool_calls) {
    for (const toolCall of message.tool_calls) {
      if (toolCall.type === 'function') {
        parts.push({
          functionCall: {
            name: toolCall.function.name,
            args: JSON.parse(toolCall.function.arguments || "{}"),  // ← PARSE JSON STRING!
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
```

### Output: Gemini Format
```typescript
const geminiResponse: GenerateContentResponse = {
  candidates: [
    {
      content: {
        role: "model",
        parts: [
          {
            functionCall: {
              name: "get_weather",
              args: {  // ← Plain JavaScript object now!
                city: "Tokyo",
                units: "celsius"
              }
            }
          }
        ]
      },
      finishReason: "tool_calls"
    }
  ],
  usageMetadata: {
    promptTokenCount: 50,
    candidatesTokenCount: 20,
    totalTokenCount: 70
  }
}
```

---

## Example 3: Tool Response (Gemini → OpenAI)

### Scenario: Sending function result back to AI

### Input: Gemini Format
```typescript
const geminiContent: Content = {
  role: "function",
  parts: [
    {
      functionResponse: {
        name: "get_weather",
        response: {
          temperature: 22,
          condition: "sunny",
          humidity: 65
        }
      }
    }
  ]
}
```

### Conversion Code (`openai/converter.ts`)
```typescript
function convertContentToOpenAI(content: Content): OpenAI.Chat.ChatCompletionMessageParam {
  const role = content.role === "model" ? "assistant" : content.role;

  // ... text handling ...

  // Function response message
  const functionResponses = content.parts.filter(
    (p) => "functionResponse" in p,
  );
  if (functionResponses.length > 0) {
    const fr = (functionResponses[0] as any).functionResponse;
    return {
      role: "tool",  // ← Special "tool" role
      tool_call_id: "call_0",  // ← Must match previous tool call ID
      content: JSON.stringify(fr.response),  // ← Stringify the response!
    };
  }

  // Fallback
  return {
    role: "user",
    content: "Unknown content type",
  };
}
```

### Output: OpenAI Format
```typescript
const openAIMessage = {
  role: "tool",
  tool_call_id: "call_0",
  content: "{\"temperature\":22,\"condition\":\"sunny\",\"humidity\":65}"  // ← JSON string
}
```

---

## Example 4: Anthropic System Message Extraction

### Input: Gemini Format with System Prompt
```typescript
const geminiRequest: GenerateContentRequest = {
  contents: [
    {
      role: "user",
      parts: [
        { text: "You are a helpful coding assistant specialized in TypeScript." }
      ]
    },
    {
      role: "user",
      parts: [
        { text: "How do I create a generic function?" }
      ]
    }
  ]
}
```

### Conversion Code (`anthropic/converter.ts`)
```typescript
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
      system = extractTextFromParts(content.parts);  // ← Extract first user message
      continue;  // ← Skip adding to messages!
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

  return {
    model,
    messages,
    system,  // ← Separate field!
    max_tokens: request.config?.maxTokens || 4096,
    temperature: request.config?.temperature,
  };
}

function isSystemMessage(content: Content): boolean {
  return content.parts.length === 1 && "text" in content.parts[0];
}

function extractTextFromParts(parts: Part[]): string {
  return parts
    .filter((p) => "text" in p)
    .map((p) => (p as any).text)
    .join("\n");
}
```

### Output: Anthropic Format
```typescript
const anthropicRequest = {
  model: "claude-3-opus-20240229",
  system: "You are a helpful coding assistant specialized in TypeScript.",  // ← Extracted!
  messages: [
    {
      role: "user",
      content: [
        {
          type: "text",
          text: "How do I create a generic function?"
        }
      ]
    }
  ],
  max_tokens: 4096
}
```

---

## Example 5: Anthropic Tool Use

### Input: Gemini Format
```typescript
const geminiContent: Content = {
  role: "model",
  parts: [
    {
      text: "I'll check the weather for you."
    },
    {
      functionCall: {
        name: "get_weather",
        args: {
          city: "Tokyo"
        }
      }
    }
  ]
}
```

### Conversion Code (`anthropic/converter.ts`)
```typescript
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
        id: `toolu_${Date.now()}`,  // ← Generate unique ID
        name: fc.name,
        input: fc.args,  // ← Plain object (not stringified!)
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
```

### Output: Anthropic Format
```typescript
const anthropicContent = {
  role: "assistant",
  content: [
    {
      type: "text",
      text: "I'll check the weather for you."
    },
    {
      type: "tool_use",
      id: "toolu_01A09q90qw90lq917835lq9",
      name: "get_weather",
      input: {  // ← Plain object
        city: "Tokyo"
      }
    }
  ]
}
```

---

## Example 6: Streaming Conversion (OpenAI)

### Input: OpenAI Streaming Chunk
```typescript
const openAIChunk: OpenAI.Chat.Completions.ChatCompletionChunk = {
  id: "chatcmpl-abc123",
  object: "chat.completion.chunk",
  created: 1677652288,
  model: "gpt-4",
  choices: [
    {
      index: 0,
      delta: {
        role: "assistant",
        content: "TypeScript generics allow"  // ← Partial content!
      },
      finish_reason: null
    }
  ]
}
```

### Conversion Code (`openai-content-generator.ts`)
```typescript
private convertChunkToGemini(
  chunk: OpenAI.Chat.Completions.ChatCompletionChunk,
): GenerateContentResponse | null {
  const choice = chunk.choices[0];
  if (!choice) return null;

  const delta = choice.delta;
  const parts: any[] = [];

  // Text content - convert delta to part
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
```

### Output: Gemini Format Chunk
```typescript
const geminiChunk: GenerateContentResponse = {
  candidates: [
    {
      content: {
        role: "model",
        parts: [
          {
            text: "TypeScript generics allow"  // ← Same partial content
          }
        ]
      },
      finishReason: undefined  // ← Still streaming
    }
  ]
}
```

---

## Example 7: Anthropic Streaming Events

### Input: Anthropic Stream Event
```typescript
const anthropicEvent: Anthropic.MessageStreamEvent = {
  type: "content_block_delta",
  index: 0,
  delta: {
    type: "text_delta",
    text: "TypeScript generics"
  }
}
```

### Conversion Code (`anthropic/converter.ts`)
```typescript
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
                parts: [{ text: delta.text }],  // ← Extract text from delta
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
```

### Output: Gemini Format Chunk
```typescript
const geminiChunk: GenerateContentResponse = {
  candidates: [
    {
      content: {
        role: "model",
        parts: [
          {
            text: "TypeScript generics"
          }
        ]
      }
    }
  ]
}
```

---

## Example 8: Complete Flow with Tool Calling

### Step 1: User Request (Gemini)
```typescript
{
  contents: [
    {
      role: "user",
      parts: [{ text: "What's the weather in Tokyo?" }]
    }
  ],
  tools: [{
    functionDeclarations: [{
      name: "get_weather",
      description: "Get weather for a city",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string" }
        },
        required: ["city"]
      }
    }]
  }]
}
```

### Step 2: Convert to OpenAI and Call API
```typescript
// Converted to:
{
  model: "gpt-4",
  messages: [
    { role: "user", content: "What's the weather in Tokyo?" }
  ],
  tools: [{
    type: "function",
    function: {
      name: "get_weather",
      description: "Get weather for a city",
      parameters: {
        type: "object",
        properties: {
          city: { type: "string" }
        },
        required: ["city"]
      }
    }
  }]
}

// API Response from OpenAI:
{
  choices: [{
    message: {
      role: "assistant",
      content: null,
      tool_calls: [{
        id: "call_xyz789",
        type: "function",
        function: {
          name: "get_weather",
          arguments: "{\"city\":\"Tokyo\"}"  // ← JSON string
        }
      }]
    }
  }]
}
```

### Step 3: Convert Response Back to Gemini
```typescript
// Converted back to Gemini:
{
  candidates: [{
    content: {
      role: "model",
      parts: [{
        functionCall: {
          name: "get_weather",
          args: { city: "Tokyo" }  // ← Parsed to object
        }
      }]
    }
  }]
}
```

### Step 4: Execute Function and Send Result
```typescript
// Execute function locally
const weatherData = await getWeather("Tokyo");
// Returns: { temperature: 22, condition: "sunny" }

// Add function response to conversation (Gemini format)
{
  role: "function",
  parts: [{
    functionResponse: {
      name: "get_weather",
      response: {
        temperature: 22,
        condition: "sunny"
      }
    }
  }]
}
```

### Step 5: Convert Function Result to OpenAI Format
```typescript
// Converted to OpenAI:
{
  role: "tool",
  tool_call_id: "call_xyz789",  // Must match!
  content: "{\"temperature\":22,\"condition\":\"sunny\"}"  // ← Stringified
}
```

### Step 6: Final AI Response
```typescript
// OpenAI Response:
{
  choices: [{
    message: {
      role: "assistant",
      content: "The weather in Tokyo is 22°C and sunny!"
    }
  }]
}

// Converted to Gemini:
{
  candidates: [{
    content: {
      role: "model",
      parts: [{
        text: "The weather in Tokyo is 22°C and sunny!"
      }]
    }
  }]
}
```

---

## Key Takeaways

1. **Gemini is the hub**: All formats convert to/from Gemini
2. **Converters are pure functions**: No state, just transformation
3. **JSON string vs object**: OpenAI requires stringification
4. **ID tracking**: Generated on-the-fly for OpenAI/Anthropic
5. **Role mapping**: `model` ↔ `assistant`, special handling for system/tool roles
6. **Streaming**: Each provider has unique streaming format, all convert to Gemini chunks

This architecture lets you:
- Add new providers easily (just implement converters)
- Test each provider independently
- Keep business logic provider-agnostic
- Switch providers at runtime without changing app code
