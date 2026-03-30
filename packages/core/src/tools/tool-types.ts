/**
 * Core type definitions for the Tool System
 *
 * This file defines the fundamental interfaces and types used throughout
 * the tool system. Every tool in Qwen Code follows this architecture.
 */

/**
 * Result returned by tool execution.
 *
 * Used to communicate tool output back to the AI model and user.
 * Contains both LLM-facing content and user-facing display.
 *
 * @property llmContent - Content sent to the AI model (can be text, images, etc.)
 * @property returnDisplay - Human-readable output shown to user
 * @property error - Optional error information if tool execution failed
 */
export interface ToolResult {
  /**
   * Content that will be sent back to the AI model.
   * Can be string, or other types (images, structured data).
   */
  llmContent?: any;

  /**
   * User-facing display output.
   * Shown in the terminal/UI to the user.
   */
  returnDisplay?: string;

  /**
   * Error information if tool execution failed.
   */
  error?: {
    message: string;
    type?: string;
  };
}

/**
 * Location information for tools that operate on files.
 *
 * Used for permission checking and displaying tool actions to users.
 * Tools can specify which files they'll read/modify.
 *
 * @property path - Absolute file path
 * @property line - Optional line number within the file
 */
export interface ToolLocation {
  path: string;
  line?: number;
}

/**
 * Display output from tool execution.
 *
 * Used for streaming output during tool execution.
 * Allows tools to show progress/partial results.
 */
export interface ToolResultDisplay {
  output: string;
}

/**
 * Permission decision for tool execution.
 *
 * - 'allow': Tool can execute without prompting user
 * - 'ask': User must confirm before execution
 * - 'deny': Tool execution is blocked
 */
export type PermissionDecision = 'allow' | 'ask' | 'deny';

/**
 * Tool categorization for permissions and organization.
 *
 * Used to group tools by their behavior and apply permission rules.
 *
 * - Read: Read-only operations (Read, Glob, Grep)
 * - Write: Create/modify files (Write, Edit)
 * - Execute: Run commands (Shell, Bash)
 * - Network: External network calls (WebFetch, WebSearch)
 * - Interactive: User interaction (AskUserQuestion)
 * - Advanced: Complex operations (Agent, MCP, LSP)
 */
export enum Kind {
  Read = 'read',
  Write = 'write',
  Execute = 'execute',
  Network = 'network',
  Interactive = 'interactive',
  Advanced = 'advanced',
}

/**
 * Function declaration schema for AI models.
 *
 * Defines the tool's interface that the AI model uses to call it.
 * Based on JSON Schema format.
 */
export interface FunctionDeclaration {
  /**
   * Tool name (matches the tool's name property)
   */
  name: string;

  /**
   * Human-readable description of what the tool does
   */
  description: string;

  /**
   * JSON Schema defining the tool's parameters
   */
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

/**
 * Represents a validated and ready-to-execute tool call.
 *
 * Created by a ToolBuilder after validating parameters.
 * Each invocation is a single execution instance with specific parameters.
 *
 * Pattern:
 * 1. AI model calls tool with raw parameters
 * 2. ToolBuilder validates and creates ToolInvocation
 * 3. System calls execute() on the invocation
 * 4. Invocation returns ToolResult
 */
export interface ToolInvocation<
  TParams extends object,
  TResult extends ToolResult,
> {
  /**
   * The validated parameters for this specific invocation.
   */
  params: TParams;

  /**
   * Gets a human-readable description of what this tool call will do.
   *
   * Used for:
   * - Showing user what's about to happen
   * - Permission confirmation dialogs
   * - Logging and debugging
   *
   * @returns Markdown string describing the operation
   */
  getDescription(): string;

  /**
   * Determines which file system paths the tool will affect.
   *
   * Used for:
   * - Permission checking (reading files outside workspace)
   * - Displaying affected files to user
   * - IDE integration (highlighting files)
   *
   * @returns Array of ToolLocation objects
   */
  toolLocations(): ToolLocation[];

  /**
   * Returns the tool's intrinsic permission for this invocation.
   *
   * Based solely on parameters, without consulting permission manager.
   * Permission manager can override this decision.
   *
   * Examples:
   * - Read tool: 'allow' for workspace files, 'ask' for external files
   * - Shell tool: 'allow' for safe commands (ls), 'ask' for risky ones (rm)
   * - Write tool: 'ask' for all write operations
   *
   * @returns 'allow', 'ask', or 'deny'
   */
  getDefaultPermission(): Promise<PermissionDecision>;

  /**
   * Executes the tool with validated parameters.
   *
   * This is where the actual tool logic runs.
   *
   * @param signal - AbortSignal for cancellation
   * @param updateOutput - Optional callback for streaming output
   * @returns Promise<ToolResult> with execution results
   */
  execute(
    signal: AbortSignal,
    updateOutput?: (output: ToolResultDisplay) => void,
  ): Promise<TResult>;
}

/**
 * Interface for building and validating tool invocations.
 *
 * Each tool implements this interface to:
 * 1. Define its schema for the AI model
 * 2. Validate incoming parameters
 * 3. Create ready-to-execute invocations
 *
 * Pattern:
 * - Tool class extends BaseDeclarativeTool (implements ToolBuilder)
 * - Defines schema, validation rules
 * - Creates invocation instances via build()
 */
export interface ToolBuilder<
  TParams extends object,
  TResult extends ToolResult,
> {
  /**
   * Internal tool name (used in API calls).
   * Example: "read_file", "write_file", "shell"
   */
  name: string;

  /**
   * User-friendly display name.
   * Example: "Read", "Write", "Bash"
   */
  displayName: string;

  /**
   * Description of what the tool does.
   * Shown to AI model and users.
   */
  description: string;

  /**
   * Tool category for organization and permissions.
   */
  kind: Kind;

  /**
   * Function declaration schema sent to AI model.
   * Defines parameters, types, descriptions.
   */
  schema: FunctionDeclaration;

  /**
   * Whether tool output should be rendered as markdown.
   */
  isOutputMarkdown: boolean;

  /**
   * Whether tool supports streaming output.
   */
  canUpdateOutput: boolean;

  /**
   * Validates raw parameters and builds executable invocation.
   *
   * Called when AI model invokes the tool.
   * Throws error if validation fails.
   *
   * @param params - Raw parameters from AI model
   * @returns Valid ToolInvocation ready for execution
   * @throws Error if parameters are invalid
   */
  build(params: TParams): ToolInvocation<TParams, TResult>;
}

/**
 * Type alias for tool invocations with unknown param/result types.
 *
 * Used when working with tools generically (registries, schedulers).
 */
export type AnyToolInvocation = ToolInvocation<object, ToolResult>;

/**
 * Type alias for tool builders with unknown param/result types.
 *
 * Used in tool registries and collections.
 */
export type AnyToolBuilder = ToolBuilder<object, ToolResult>;
