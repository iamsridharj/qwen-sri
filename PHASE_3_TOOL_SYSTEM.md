# Phase 3: Tool System Architecture

## Overview

The tool system is how the AI interacts with the outside world. Tools allow the AI to:
- Read and write files
- Execute shell commands
- Search code
- Make HTTP requests
- Interact with users
- Spawn sub-agents

**Phase 3.1 Status: ✅ COMPLETED**

We've built the foundation for the tool system. Now tools can be easily added following established patterns.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                       AI Provider                            │
│  (OpenAI, Anthropic, Gemini, Qwen)                          │
└────────────────┬────────────────────────────────────────────┘
                 │
                 │ 1. Get available tools
                 ├──────────────────────────────────────┐
                 │                                      │
                 │ getToolSchemas()                     │
                 │                                      ▼
┌────────────────┴────────────────┐         ┌──────────────────┐
│                                 │         │  Tool Registry   │
│   Tool System Coordinator       │◄────────┤                  │
│                                 │         │  - Echo          │
└────────────────┬────────────────┘         │  - Read          │
                 │                          │  - Write         │
                 │ 2. AI calls tool        │  - Shell         │
                 │ getTool("echo")          │  - Edit          │
                 │                          │  - etc.          │
                 ▼                          └──────────────────┘
┌─────────────────────────────────┐
│  Tool Builder (Echo Tool)       │
│  - Validates parameters         │
│  - Creates invocation           │
└────────────────┬────────────────┘
                 │ 3. build(params)
                 │
                 ▼
┌─────────────────────────────────┐
│  Tool Invocation                │
│  - Validated params             │
│  - Ready to execute             │
└────────────────┬────────────────┘
                 │ 4. execute()
                 │
                 ▼
┌─────────────────────────────────┐
│  Tool Result                    │
│  - llmContent (for AI)          │
│  - returnDisplay (for user)     │
└─────────────────────────────────┘
```

---

## Core Components

### 1. Tool Types (`tool-types.ts`)

**Fundamental interfaces defining the tool system.**

#### Key Types:

```typescript
// What a tool returns
interface ToolResult {
  llmContent?: any;        // Content for AI model
  returnDisplay?: string;  // Display for user
  error?: {                // Error info if failed
    message: string;
    type?: string;
  };
}

// Permission decisions
type PermissionDecision = 'allow' | 'ask' | 'deny';

// Tool categories
enum Kind {
  Read = 'read',           // Read-only (Read, Glob, Grep)
  Write = 'write',         // Modifies files (Write, Edit)
  Execute = 'execute',     // Runs commands (Shell)
  Network = 'network',     // External calls (WebFetch)
  Interactive = 'interactive',  // User interaction
  Advanced = 'advanced',   // Complex (Agent, LSP)
}

// Tool invocation (execution instance)
interface ToolInvocation<TParams, TResult> {
  params: TParams;
  getDescription(): string;
  toolLocations(): ToolLocation[];
  getDefaultPermission(): Promise<PermissionDecision>;
  execute(signal: AbortSignal): Promise<TResult>;
}

// Tool builder (defines tool)
interface ToolBuilder<TParams, TResult> {
  name: string;
  displayName: string;
  description: string;
  kind: Kind;
  schema: FunctionDeclaration;
  build(params: TParams): ToolInvocation<TParams, TResult>;
}
```

#### Why This Design?

**Separation of Concerns:**
- **ToolBuilder** = Definition (schema, validation)
- **ToolInvocation** = Execution (specific instance with params)

This separation allows:
- Validation before execution
- Permission checking before running
- Immutable invocations (thread-safe)
- Clear lifecycle: define → validate → execute

---

### 2. Base Classes (`base-tool.ts`)

**Convenient base implementations to reduce boilerplate.**

#### BaseToolInvocation

Provides defaults for tool invocations:

```typescript
abstract class BaseToolInvocation<TParams, TResult> {
  constructor(readonly params: TParams) {}

  abstract getDescription(): string;  // MUST implement

  toolLocations(): ToolLocation[] {   // Override if needed
    return [];
  }

  getDefaultPermission(): Promise<PermissionDecision> {
    return Promise.resolve('allow');  // Override for unsafe tools
  }

  abstract execute(signal: AbortSignal): Promise<TResult>;  // MUST implement
}
```

**Usage:**
- Extend this for each tool invocation class
- Implement `getDescription()` and `execute()`
- Override `getDefaultPermission()` if tool has side effects

#### BaseDeclarativeTool

Provides structure for tool builders:

```typescript
abstract class BaseDeclarativeTool<TParams, TResult> {
  constructor(
    name: string,
    displayName: string,
    description: string,
    kind: Kind,
    parameters: JSONSchema,
    isOutputMarkdown?: boolean,
    canUpdateOutput?: boolean,
  ) {
    this.schema = { name, description, parameters };
  }

  protected validateToolParamValues(params: TParams): string | null {
    return null;  // Override for custom validation
  }

  protected abstract createInvocation(params: TParams): ToolInvocation;

  build(params: TParams): ToolInvocation {
    // Validates, then creates invocation
    const error = this.validateToolParamValues(params);
    if (error) throw new Error(error);
    return this.createInvocation(params);
  }
}
```

**Usage:**
- Extend this for each tool class
- Constructor defines schema
- Override `validateToolParamValues()` for validation
- Implement `createInvocation()` to create instances

---

### 3. Tool Registry (`tool-registry.ts`)

**Central registry managing all available tools.**

#### Key Methods:

```typescript
class ToolRegistry {
  // Register a tool
  registerTool(tool: AnyToolBuilder): void

  // Get tool by name
  getTool(name: string): AnyToolBuilder

  // Check if tool exists
  hasTool(name: string): boolean

  // Get all tool names
  getToolNames(): string[]

  // Get schemas for AI model
  getToolSchemas(): FunctionDeclaration[]

  // Get tool count
  getToolCount(): number

  // Get tools by category
  getToolsByKind(kind: Kind): AnyToolBuilder[]

  // Get detailed info
  getToolsInfo(): ToolInfo[]
}
```

#### Usage Example:

```typescript
// Create registry
const registry = new ToolRegistry();

// Register tools
registry.registerTool(new EchoTool());
registry.registerTool(new ReadFileTool());
registry.registerTool(new WriteFileTool());

// Get schemas for AI model
const schemas = registry.getToolSchemas();
// Send schemas to AI provider

// AI model calls tool
const tool = registry.getTool('echo');
const invocation = tool.build({ message: 'Hello!' });
const result = await invocation.execute(signal);
```

---

### 4. Tool Names (`tool-names.ts`)

**Centralized constants for tool names.**

Prevents typos and makes refactoring easier:

```typescript
export const ToolNames = {
  // File operations
  READ_FILE: 'read_file',
  WRITE_FILE: 'write_file',
  EDIT_FILE: 'edit',
  GLOB: 'glob',
  GREP: 'grep',

  // Shell & System
  SHELL: 'shell',
  LS: 'ls',

  // AI Features
  AGENT: 'agent',
  ASK_USER_QUESTION: 'ask_user_question',
  SKILL: 'skill',

  // Advanced
  LSP: 'lsp',
  MCP: 'mcp',
  MEMORY: 'memory_tool',
  TODO_WRITE: 'todo_write',
  WEB_FETCH: 'web_fetch',
  WEB_SEARCH: 'web_search',
  EXIT_PLAN_MODE: 'exit_plan_mode',
} as const;

export const ToolDisplayNames = {
  READ_FILE: 'Read',
  WRITE_FILE: 'Write',
  // ... user-friendly names
} as const;
```

---

## Example Tool: Echo Tool

Complete implementation demonstrating the pattern:

### 1. Define Parameters

```typescript
export interface EchoToolParams {
  message: string;     // Required
  repeat?: number;     // Optional
}
```

### 2. Implement Invocation

```typescript
class EchoToolInvocation extends BaseToolInvocation<EchoToolParams, ToolResult> {
  constructor(params: EchoToolParams) {
    super(params);
  }

  getDescription(): string {
    const repeat = this.params.repeat || 1;
    return `Echo message "${this.params.message}" ${repeat} times`;
  }

  async execute(signal: AbortSignal): Promise<ToolResult> {
    const repeat = this.params.repeat || 1;
    const lines: string[] = [];

    for (let i = 0; i < repeat; i++) {
      lines.push(this.params.message);
    }

    const output = lines.join('\n');

    return {
      llmContent: output,
      returnDisplay: output,
    };
  }
}
```

### 3. Implement Tool Builder

```typescript
export class EchoTool extends BaseDeclarativeTool<EchoToolParams, ToolResult> {
  static readonly Name = 'echo';

  constructor() {
    super(
      EchoTool.Name,
      'Echo',
      'Echoes back the provided message',
      Kind.Read,
      {
        type: 'object',
        properties: {
          message: {
            type: 'string',
            description: 'The text message to echo back',
          },
          repeat: {
            type: 'number',
            description: 'Number of times to repeat',
          },
        },
        required: ['message'],
      },
    );
  }

  protected override validateToolParamValues(params: EchoToolParams): string | null {
    if (!params.message || params.message.trim() === '') {
      return 'message parameter must be non-empty';
    }

    if (params.repeat !== undefined) {
      if (params.repeat < 1) return 'repeat must be at least 1';
      if (params.repeat > 100) return 'repeat must not exceed 100';
      if (!Number.isInteger(params.repeat)) return 'repeat must be an integer';
    }

    return null;
  }

  protected override createInvocation(
    params: EchoToolParams,
  ): ToolInvocation<EchoToolParams, ToolResult> {
    return new EchoToolInvocation(params);
  }
}
```

---

## Tool Execution Flow

### Complete Example from AI Call to Result

```typescript
// 1. AI Provider Setup
const registry = new ToolRegistry();
registry.registerTool(new EchoTool());

// 2. Send schemas to AI model
const request: GenerateContentRequest = {
  contents: [{
    role: 'user',
    parts: [{ text: 'Say hello 3 times' }]
  }],
  tools: [{
    functionDeclarations: registry.getToolSchemas()
  }]
};

// 3. AI model responds with function call
const response = await provider.generateContent(request);
// Response contains:
// {
//   functionCall: {
//     name: 'echo',
//     args: { message: 'Hello!', repeat: 3 }
//   }
// }

// 4. Execute the tool
const toolName = response.candidates[0].content.parts[0].functionCall.name;
const args = response.candidates[0].content.parts[0].functionCall.args;

const tool = registry.getTool(toolName);
const invocation = tool.build(args);
const abortController = new AbortController();
const result = await invocation.execute(abortController.signal);

// 5. Send result back to AI
const followUpRequest: GenerateContentRequest = {
  contents: [
    ...previousMessages,
    {
      role: 'function',
      parts: [{
        functionResponse: {
          name: toolName,
          response: { content: result.llmContent }
        }
      }]
    }
  ]
};

// 6. AI uses result to continue conversation
const finalResponse = await provider.generateContent(followUpRequest);
```

---

## Permission System

Tools implement `getDefaultPermission()` to indicate safety:

### Permission Levels:

1. **'allow'** - Safe, no user prompt needed
   - Read files in workspace
   - List directories
   - Echo/info commands

2. **'ask'** - Requires user confirmation
   - Read files outside workspace
   - Write/modify files
   - Most shell commands

3. **'deny'** - Blocked entirely
   - Dangerous commands (rm -rf)
   - Command injection attempts
   - Security violations

### Example:

```typescript
override async getDefaultPermission(): Promise<PermissionDecision> {
  // Check if file is in workspace
  if (isInWorkspace(this.params.file_path)) {
    return 'allow';  // Safe
  }
  return 'ask';  // Outside workspace, need confirmation
}
```

---

## Next Steps

### Phase 3.2: Essential Tools (Ready to implement)

1. **ReadFileTool**
   - Read file contents
   - Support pagination (offset/limit)
   - Handle images, PDFs

2. **WriteFileTool**
   - Create new files
   - Permission checking

3. **EditFileTool**
   - String replacement in existing files
   - Multi-location edits

4. **GlobTool**
   - File pattern matching
   - Find files by glob patterns

5. **GrepTool**
   - Search file contents
   - RegExp support
   - Context lines

6. **ShellTool**
   - Execute bash commands
   - Command validation
   - Output streaming

### Phase 3.3: Advanced Tools

- Agent (spawn sub-agents)
- AskUserQuestion (interactive prompts)
- Memory (persistent storage)
- TodoWrite (task management)

### Phase 3.4: Integration Tools

- LSP (Language Server Protocol)
- MCP (Model Context Protocol)
- WebFetch (HTTP requests)
- WebSearch (web search integration)

---

## Key Takeaways

1. **Three-Part Pattern**: Parameters → Invocation → Tool
2. **Separation**: Definition vs Execution
3. **Validation First**: Validate before creating invocation
4. **Type Safety**: Strong typing throughout
5. **Permission System**: Built-in safety checks
6. **Extensible**: Easy to add new tools

Study the Echo tool to understand the pattern, then implement your own tools following the same structure!
