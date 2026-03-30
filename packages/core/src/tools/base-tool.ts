/**
 * Base classes for implementing tools
 *
 * Provides convenient base implementations that tools can extend.
 * Reduces boilerplate and enforces consistent patterns.
 */

import type {
  ToolInvocation,
  ToolResult,
  ToolLocation,
  ToolResultDisplay,
  PermissionDecision,
  ToolBuilder,
  FunctionDeclaration,
  Kind,
} from './tool-types.js';

/**
 * Base implementation of ToolInvocation.
 *
 * Provides default implementations for common methods.
 * Tools extend this and override as needed.
 *
 * Example:
 * ```typescript
 * class ReadFileInvocation extends BaseToolInvocation<ReadParams, ToolResult> {
 *   getDescription() {
 *     return `Read file: ${this.params.file_path}`;
 *   }
 *
 *   async execute(signal: AbortSignal) {
 *     // Read file logic here
 *     return { llmContent: fileContent };
 *   }
 * }
 * ```
 */
export abstract class BaseToolInvocation<
  TParams extends object,
  TResult extends ToolResult,
> implements ToolInvocation<TParams, TResult>
{
  /**
   * Stores the validated parameters for this invocation.
   */
  constructor(readonly params: TParams) {}

  /**
   * Returns a human-readable description of what this tool will do.
   *
   * MUST be implemented by subclasses.
   * Should be concise and informative.
   *
   * Examples:
   * - "Read file: src/index.ts"
   * - "Run command: npm test"
   * - "Search for: TODO in *.ts files"
   */
  abstract getDescription(): string;

  /**
   * Returns file system locations affected by this tool.
   *
   * Default: empty array (no file operations).
   * Override for tools that read/write files.
   *
   * @returns Array of ToolLocation objects
   */
  toolLocations(): ToolLocation[] {
    return [];
  }

  /**
   * Returns default permission for this invocation.
   *
   * Default: 'allow' (safe, read-only tools).
   * Override for tools with side effects.
   *
   * Examples:
   * - Read tool: 'allow' for workspace, 'ask' for external
   * - Write tool: 'ask' for all writes
   * - Shell tool: 'deny' for dangerous commands
   *
   * @returns Promise<PermissionDecision>
   */
  getDefaultPermission(): Promise<PermissionDecision> {
    return Promise.resolve('allow');
  }

  /**
   * Executes the tool logic.
   *
   * MUST be implemented by subclasses.
   * Contains the actual tool functionality.
   *
   * @param signal - AbortSignal for cancellation support
   * @param updateOutput - Optional callback for streaming output
   * @returns Promise<ToolResult> with execution results
   */
  abstract execute(
    signal: AbortSignal,
    updateOutput?: (output: ToolResultDisplay) => void,
  ): Promise<TResult>;
}

/**
 * Base implementation of ToolBuilder (tool class).
 *
 * Provides structure for defining tools with validation.
 * All tools extend this class.
 *
 * Architecture:
 * 1. Constructor defines tool metadata and schema
 * 2. validateToolParamValues() validates parameters
 * 3. createInvocation() creates the invocation instance
 * 4. build() orchestrates validation + creation
 *
 * Example:
 * ```typescript
 * class ReadFileTool extends BaseDeclarativeTool<ReadParams, ToolResult> {
 *   constructor() {
 *     super(
 *       "read_file",
 *       "Read",
 *       "Reads file contents",
 *       Kind.Read,
 *       {
 *         properties: {
 *           file_path: { type: "string", description: "Path to file" }
 *         },
 *         required: ["file_path"]
 *       }
 *     );
 *   }
 *
 *   protected validateToolParamValues(params: ReadParams): string | null {
 *     if (!params.file_path) return "file_path is required";
 *     return null;
 *   }
 *
 *   protected createInvocation(params: ReadParams) {
 *     return new ReadFileInvocation(params);
 *   }
 * }
 * ```
 */
export abstract class BaseDeclarativeTool<
  TParams extends object,
  TResult extends ToolResult,
> implements ToolBuilder<TParams, TResult>
{
  /**
   * Function declaration schema for the AI model.
   */
  public readonly schema: FunctionDeclaration;

  /**
   * Creates a new tool builder.
   *
   * @param name - Internal tool name (e.g., "read_file")
   * @param displayName - User-friendly name (e.g., "Read")
   * @param description - What the tool does
   * @param kind - Tool category (Read, Write, Execute, etc.)
   * @param parameters - JSON Schema for parameters
   * @param isOutputMarkdown - Whether output is markdown (default: false)
   * @param canUpdateOutput - Whether tool supports streaming (default: false)
   */
  constructor(
    public readonly name: string,
    public readonly displayName: string,
    public readonly description: string,
    public readonly kind: Kind,
    parameters: {
      type: 'object';
      properties: Record<string, any>;
      required?: string[];
    },
    public readonly isOutputMarkdown: boolean = false,
    public readonly canUpdateOutput: boolean = false,
  ) {
    this.schema = {
      name,
      description,
      parameters,
    };
  }

  /**
   * Validates parameter values.
   *
   * Implement custom validation logic here.
   * Called before creating the invocation.
   *
   * @param params - Raw parameters from AI model
   * @returns null if valid, error message string if invalid
   */
  protected validateToolParamValues(params: TParams): string | null {
    // Default: no additional validation
    // Subclasses override for custom validation
    return null;
  }

  /**
   * Creates a tool invocation instance.
   *
   * MUST be implemented by subclasses.
   * Called after parameters are validated.
   *
   * @param params - Validated parameters
   * @returns ToolInvocation instance ready for execution
   */
  protected abstract createInvocation(
    params: TParams,
  ): ToolInvocation<TParams, TResult>;

  /**
   * Builds a tool invocation from raw parameters.
   *
   * This is the public API called by the tool scheduler.
   * Orchestrates validation and invocation creation.
   *
   * Flow:
   * 1. Validate parameters
   * 2. If invalid, throw error
   * 3. If valid, create and return invocation
   *
   * @param params - Raw parameters from AI model
   * @returns Valid ToolInvocation
   * @throws Error if validation fails
   */
  build(params: TParams): ToolInvocation<TParams, TResult> {
    // Validate parameters
    const validationError = this.validateToolParamValues(params);

    if (validationError) {
      throw new Error(
        `Invalid parameters for tool '${this.name}': ${validationError}`,
      );
    }

    // Create and return invocation
    return this.createInvocation(params);
  }
}
