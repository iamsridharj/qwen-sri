# AI Provider Format Guide

This guide explains the format differences between AI providers and how conversions work.

## Why Gemini Format is Universal

We chose **Gemini format** as the universal format because:
- Clean, hierarchical structure (`Content` → `Part[]`)
- Native support for multimodal content (text, images, functions)
- Simple role system: `user`, `model`, `function`
- Tool/function calling built-in naturally

All other providers (OpenAI, Anthropic, Qwen) convert TO and FROM this format.

---

## Format Comparison

### 1. Simple Text Message

#### Gemini Format (Universal)
```typescript
{
  role: "user",
  parts: [
    { text: "What is the weather in Tokyo?" }
  ]
}
```

#### OpenAI Format
```typescript
{
  role: "user",
  content: "What is the weather in Tokyo?"
}
```

#### Anthropic Format
```typescript
{
  role: "user",
  content: [
    { type: "text", text: "What is the weather in Tokyo?" }
  ]
}
```

**Key Differences:**
- **Gemini**: `parts` array with objects containing `text` field
- **OpenAI**: Direct `content` string (simplified)
- **Anthropic**: `content` array with `type: "text"` blocks (explicit typing)

---

### 2. Assistant/Model Response

#### Gemini Format (Universal)
```typescript
{
  role: "model",
  parts: [
    { text: "The weather in Tokyo is 22°C and sunny." }
  ]
}
```

#### OpenAI Format
```typescript
{
  role: "assistant",
  content: "The weather in Tokyo is 22°C and sunny."
}
```

#### Anthropic Format
```typescript
{
  role: "assistant",
  content: [
    { type: "text", text: "The weather in Tokyo is 22°C and sunny." }
  ]
}
```

**Key Differences:**
- **Gemini**: Role is `"model"`
- **OpenAI**: Role is `"assistant"`
- **Anthropic**: Role is `"assistant"`

---

### 3. Function/Tool Call

When the AI wants to call a function:

#### Gemini Format (Universal)
```typescript
{
  role: "model",
  parts: [
    {
      functionCall: {
        name: "get_weather",
        args: {
          city: "Tokyo",
          units: "celsius"
        }
      }
    }
  ]
}
```

#### OpenAI Format
```typescript
{
  role: "assistant",
  content: null,
  tool_calls: [
    {
      id: "call_abc123",
      type: "function",
      function: {
        name: "get_weather",
        arguments: "{\"city\":\"Tokyo\",\"units\":\"celsius\"}"  // JSON STRING!
      }
    }
  ]
}
```

#### Anthropic Format
```typescript
{
  role: "assistant",
  content: [
    {
      type: "tool_use",
      id: "toolu_01A09q90qw90lq917835lq9",
      name: "get_weather",
      input: {
        city: "Tokyo",
        units: "celsius"
      }
    }
  ]
}
```

**Key Differences:**
- **Gemini**: `functionCall` object with `args` as plain object
- **OpenAI**: Separate `tool_calls` array, arguments as **JSON string**, requires unique `id`
- **Anthropic**: `tool_use` block with `input` object, requires unique `id`

---

### 4. Function/Tool Response

After executing the function, returning results:

#### Gemini Format (Universal)
```typescript
{
  role: "function",
  parts: [
    {
      functionResponse: {
        name: "get_weather",
        response: {
          temperature: 22,
          condition: "sunny"
        }
      }
    }
  ]
}
```

#### OpenAI Format
```typescript
{
  role: "tool",
  tool_call_id: "call_abc123",  // Must match the tool_call id!
  content: "{\"temperature\":22,\"condition\":\"sunny\"}"  // JSON STRING!
}
```

#### Anthropic Format
```typescript
{
  role: "user",  // Tool results come from user!
  content: [
    {
      type: "tool_result",
      tool_use_id: "toolu_01A09q90qw90lq917835lq9",  // Must match tool_use id!
      content: "{\"temperature\":22,\"condition\":\"sunny\"}"
    }
  ]
}
```

**Key Differences:**
- **Gemini**: Special `"function"` role, response as plain object
- **OpenAI**: Special `"tool"` role, response as JSON string, requires matching `tool_call_id`
- **Anthropic**: Tool results come from `"user"` role (unique!), requires matching `tool_use_id`

---

### 5. Tool/Function Declarations

How to declare available functions:

#### Gemini Format (Universal)
```typescript
{
  tools: [
    {
      functionDeclarations: [
        {
          name: "get_weather",
          description: "Get the current weather for a location",
          parameters: {
            type: "object",
            properties: {
              city: { type: "string", description: "City name" },
              units: { type: "string", enum: ["celsius", "fahrenheit"] }
            },
            required: ["city"]
          }
        }
      ]
    }
  ]
}
```

#### OpenAI Format
```typescript
{
  tools: [
    {
      type: "function",
      function: {
        name: "get_weather",
        description: "Get the current weather for a location",
        parameters: {
          type: "object",
          properties: {
            city: { type: "string", description: "City name" },
            units: { type: "string", enum: ["celsius", "fahrenheit"] }
          },
          required: ["city"]
        }
      }
    }
  ]
}
```

#### Anthropic Format
```typescript
{
  tools: [
    {
      name: "get_weather",
      description: "Get the current weather for a location",
      input_schema: {  // Called "input_schema" not "parameters"!
        type: "object",
        properties: {
          city: { type: "string", description: "City name" },
          units: { type: "string", enum: ["celsius", "fahrenheit"] }
        },
        required: ["city"]
      }
    }
  ]
}
```

**Key Differences:**
- **Gemini**: Grouped in `functionDeclarations` array, uses `parameters`
- **OpenAI**: Flat array with `type: "function"`, uses `parameters`
- **Anthropic**: Flat array, uses `input_schema` instead of `parameters`

---

### 6. System Messages

Special instructions to the AI:

#### Gemini Format (Universal)
```typescript
{
  role: "user",
  parts: [
    { text: "You are a helpful weather assistant." }
  ]
}
// System messages are just the first user message
```

#### OpenAI Format
```typescript
{
  role: "system",
  content: "You are a helpful weather assistant."
}
// Has dedicated "system" role
```

#### Anthropic Format
```typescript
// NOT in messages array!
{
  system: "You are a helpful weather assistant.",  // Separate field!
  messages: [
    // ... conversation messages
  ]
}
```

**Key Differences:**
- **Gemini**: No special system role, just use first user message
- **OpenAI**: Dedicated `"system"` role in messages
- **Anthropic**: System prompt is a **separate field** outside messages array

---

## Conversion Logic Examples

### Example 1: Converting Gemini → OpenAI

**Input (Gemini):**
```typescript
{
  contents: [
    {
      role: "user",
      parts: [{ text: "Hello" }]
    },
    {
      role: "model",
      parts: [{ text: "Hi there!" }]
    },
    {
      role: "user",
      parts: [{ text: "What's 2+2?" }]
    }
  ]
}
```

**Conversion Steps:**
1. Map each `content` in `contents` array
2. Convert role: `"model"` → `"assistant"`
3. Flatten `parts` array to single string
4. Extract text from parts: `parts.map(p => p.text).join('\n')`

**Output (OpenAI):**
```typescript
{
  messages: [
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi there!" },
    { role: "user", content: "What's 2+2?" }
  ]
}
```

---

### Example 2: Converting Gemini Function Call → OpenAI

**Input (Gemini):**
```typescript
{
  role: "model",
  parts: [
    {
      functionCall: {
        name: "calculate",
        args: { expression: "2+2" }
      }
    }
  ]
}
```

**Conversion Steps:**
1. Detect `functionCall` in parts
2. Create `tool_calls` array
3. Generate unique ID (e.g., `call_0`)
4. **Stringify the args**: `JSON.stringify(args)`
5. Set content to null

**Output (OpenAI):**
```typescript
{
  role: "assistant",
  content: null,
  tool_calls: [
    {
      id: "call_0",
      type: "function",
      function: {
        name: "calculate",
        arguments: "{\"expression\":\"2+2\"}"  // Stringified!
      }
    }
  ]
}
```

**Code from converter.ts:**
```typescript
const toolCalls = functionCalls.map((part, index) => {
  const fc = (part as any).functionCall;
  return {
    id: `call_${index}`,
    type: "function" as const,
    function: {
      name: fc.name,
      arguments: JSON.stringify(fc.args),  // ← Stringify here!
    },
  };
});
```

---

### Example 3: Converting OpenAI Response → Gemini

**Input (OpenAI):**
```typescript
{
  choices: [
    {
      message: {
        role: "assistant",
        content: "The answer is 4",
        tool_calls: undefined
      },
      finish_reason: "stop"
    }
  ],
  usage: {
    prompt_tokens: 10,
    completion_tokens: 5,
    total_tokens: 15
  }
}
```

**Conversion Steps:**
1. Extract first choice
2. Convert role: `"assistant"` → `"model"`
3. Create parts array with text
4. Map usage metadata

**Output (Gemini):**
```typescript
{
  candidates: [
    {
      content: {
        role: "model",
        parts: [{ text: "The answer is 4" }]
      },
      finishReason: "stop"
    }
  ],
  usageMetadata: {
    promptTokenCount: 10,
    candidatesTokenCount: 5,
    totalTokenCount: 15
  }
}
```

**Code from converter.ts:**
```typescript
export function convertOpenAIToGemini(
  response: OpenAI.Chat.ChatCompletion,
): GenerateContentResponse {
  const choice = response.choices[0];
  const message = choice.message;
  const parts: Part[] = [];

  if (message.content) {
    parts.push({ text: message.content });
  }

  if (message.tool_calls) {
    for (const toolCall of message.tool_calls) {
      if (toolCall.type === 'function') {
        parts.push({
          functionCall: {
            name: toolCall.function.name,
            args: JSON.parse(toolCall.function.arguments || "{}"),  // ← Parse here!
          },
        } as any);
      }
    }
  }

  return {
    candidates: [{
      content: { role: "model", parts },
      finishReason: choice.finish_reason || undefined,
    }],
    usageMetadata: response.usage ? {
      promptTokenCount: response.usage.prompt_tokens,
      candidatesTokenCount: response.usage.completion_tokens,
      totalTokenCount: response.usage.total_tokens,
    } : undefined,
  };
}
```

---

### Example 4: Anthropic System Message Extraction

**Input (Gemini):**
```typescript
{
  contents: [
    {
      role: "user",
      parts: [{ text: "You are a helpful assistant." }]  // System prompt!
    },
    {
      role: "user",
      parts: [{ text: "Hello!" }]
    }
  ]
}
```

**Conversion Steps:**
1. Loop through contents
2. Detect first simple user message (likely system)
3. Extract to separate `system` field
4. Remove from messages array
5. Continue with rest

**Output (Anthropic):**
```typescript
{
  system: "You are a helpful assistant.",
  messages: [
    {
      role: "user",
      content: [{ type: "text", text: "Hello!" }]
    }
  ]
}
```

**Code from anthropic/converter.ts:**
```typescript
export function convertGeminiToAnthropic(
  request: GenerateContentRequest,
  model: string,
): Anthropic.MessageCreateParamsNonStreaming {
  let system: string | undefined;
  const messages: Anthropic.MessageParam[] = [];

  for (const content of request.contents) {
    // Extract system message
    if (content.role === "user" && isSystemMessage(content)) {
      system = extractTextFromParts(content.parts);
      continue;  // ← Skip adding to messages!
    }

    const role = content.role === "model" ? "assistant" : "user";
    const contentBlocks = convertPartsToAnthropicContent(content.parts);
    messages.push({ role, content: contentBlocks });
  }

  return {
    model,
    system,  // ← Separate field!
    messages,
    max_tokens: request.config?.maxTokens || 4096,
  };
}
```

---

## Complete Conversation Example

Here's a complete conversation flow with function calling:

### Gemini Format (What we use internally)

```typescript
const conversation = {
  contents: [
    // 1. User asks
    {
      role: "user",
      parts: [{ text: "What's the weather in Tokyo?" }]
    },

    // 2. Model decides to call function
    {
      role: "model",
      parts: [
        {
          functionCall: {
            name: "get_weather",
            args: { city: "Tokyo" }
          }
        }
      ]
    },

    // 3. Function returns result
    {
      role: "function",
      parts: [
        {
          functionResponse: {
            name: "get_weather",
            response: {
              temperature: 22,
              condition: "sunny"
            }
          }
        }
      ]
    },

    // 4. Model uses result to respond
    {
      role: "model",
      parts: [
        { text: "The weather in Tokyo is 22°C and sunny!" }
      ]
    }
  ],

  tools: [
    {
      functionDeclarations: [
        {
          name: "get_weather",
          description: "Get current weather",
          parameters: {
            type: "object",
            properties: {
              city: { type: "string" }
            },
            required: ["city"]
          }
        }
      ]
    }
  ]
}
```

### OpenAI Format (After conversion)

```typescript
const openaiRequest = {
  messages: [
    // 1. User asks
    {
      role: "user",
      content: "What's the weather in Tokyo?"
    },

    // 2. Assistant calls function
    {
      role: "assistant",
      content: null,
      tool_calls: [
        {
          id: "call_0",
          type: "function",
          function: {
            name: "get_weather",
            arguments: "{\"city\":\"Tokyo\"}"  // JSON string!
          }
        }
      ]
    },

    // 3. Tool returns result
    {
      role: "tool",
      tool_call_id: "call_0",  // Must match!
      content: "{\"temperature\":22,\"condition\":\"sunny\"}"  // JSON string!
    },

    // 4. Assistant responds (next call)
    {
      role: "assistant",
      content: "The weather in Tokyo is 22°C and sunny!"
    }
  ],

  tools: [
    {
      type: "function",
      function: {
        name: "get_weather",
        description: "Get current weather",
        parameters: {
          type: "object",
          properties: {
            city: { type: "string" }
          },
          required: ["city"]
        }
      }
    }
  ]
}
```

### Anthropic Format (After conversion)

```typescript
const anthropicRequest = {
  messages: [
    // 1. User asks
    {
      role: "user",
      content: [
        { type: "text", text: "What's the weather in Tokyo?" }
      ]
    },

    // 2. Assistant calls tool
    {
      role: "assistant",
      content: [
        {
          type: "tool_use",
          id: "toolu_01A09q90qw90lq917835lq9",
          name: "get_weather",
          input: { city: "Tokyo" }
        }
      ]
    },

    // 3. User provides tool result
    {
      role: "user",  // ← Tool results from "user"!
      content: [
        {
          type: "tool_result",
          tool_use_id: "toolu_01A09q90qw90lq917835lq9",
          content: "{\"temperature\":22,\"condition\":\"sunny\"}"
        }
      ]
    },

    // 4. Assistant responds (next call)
    {
      role: "assistant",
      content: [
        { type: "text", text: "The weather in Tokyo is 22°C and sunny!" }
      ]
    }
  ],

  tools: [
    {
      name: "get_weather",
      description: "Get current weather",
      input_schema: {  // ← "input_schema" not "parameters"!
        type: "object",
        properties: {
          city: { type: "string" }
        },
        required: ["city"]
      }
    }
  ]
}
```

---

## Key Conversion Challenges

### Challenge 1: JSON String vs Object
- **OpenAI**: Function arguments are **JSON strings**
- **Gemini/Anthropic**: Function arguments are **plain objects**
- **Solution**: `JSON.stringify()` when going to OpenAI, `JSON.parse()` when coming back

### Challenge 2: ID Tracking
- **OpenAI/Anthropic**: Require unique IDs to match tool calls with responses
- **Gemini**: No ID tracking needed
- **Solution**: Generate IDs when converting TO OpenAI/Anthropic, ignore when converting back

### Challenge 3: System Messages
- **Anthropic**: System must be separate field
- **OpenAI**: System is a message with role "system"
- **Gemini**: System is just first user message
- **Solution**: Extract and restructure during conversion

### Challenge 4: Tool Result Roles
- **Anthropic**: Tool results come from "user" role (unique!)
- **OpenAI**: Tool results use special "tool" role
- **Gemini**: Tool results use "function" role
- **Solution**: Map roles correctly in each direction

### Challenge 5: Streaming Format
- **OpenAI**: Delta updates with partial content
- **Anthropic**: Event-based stream (content_block_delta, content_block_start)
- **Gemini**: Direct chunk stream
- **Solution**: Each provider has custom streaming converter

---

## Why This Architecture Works

1. **Single Source of Truth**: Everything uses Gemini format internally
2. **Thin Adapters**: Converters are stateless, pure functions
3. **Type Safety**: TypeScript ensures format correctness
4. **Maintainable**: Add new providers without changing core logic
5. **Testable**: Easy to test each converter independently

---

## Summary Table

| Feature | Gemini (Universal) | OpenAI | Anthropic |
|---------|-------------------|--------|-----------|
| **Message Structure** | `parts[]` array | Direct `content` | `content[]` blocks |
| **Assistant Role** | `"model"` | `"assistant"` | `"assistant"` |
| **Function Args** | Plain object | JSON string | Plain object |
| **Function Response Role** | `"function"` | `"tool"` | `"user"` (!) |
| **System Messages** | First user msg | `"system"` role | Separate field |
| **Tool Schema Field** | `parameters` | `parameters` | `input_schema` |
| **ID Tracking** | Not needed | Required | Required |
| **Streaming** | Direct chunks | Delta updates | Event stream |

---

This architecture allows us to:
- ✅ Support any AI provider
- ✅ Add new providers easily
- ✅ Keep business logic provider-agnostic
- ✅ Test each provider independently
- ✅ Switch providers at runtime
