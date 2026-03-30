/**
 * Echo Tool - Example Implementation
 *
 * This is a simple example tool that demonstrates the tool architecture.
 * It echoes back the input text - useful for testing and learning.
 *
 * Study this file to understand how to implement your own tools!
 */

import { BaseDeclarativeTool, BaseToolInvocation } from './base-tool.js';
import type { ToolResult, ToolInvocation } from './tool-types.js';
import { Kind } from './tool-types.js';

/**
 * Parameters for the Echo tool.
 *
 * Define the interface for tool parameters.
 * These map to the JSON schema in the tool's schema.
 */
export interface EchoToolParams {
  /**
   * The text to echo back.
   */
  message: string;

  /**
   * Optional: Number of times to repeat the message.
   */
  repeat?: number;
}

/**
 * Echo Tool Invocation - Handles execution logic.
 *
 * This class implements the actual tool behavior.
 * It's created by the tool builder after validation.
 *
 * Key methods:
 * - getDescription(): What will this invocation do?
 * - execute(): Do the actual work
 */
class EchoToolInvocation extends BaseToolInvocation<
  EchoToolParams,
  ToolResult
> {
  /**
   * Creates an invocation instance.
   *
   * @param params - Validated parameters
   */
  constructor(params: EchoToolParams) {
    super(params);
  }

  /**
   * Returns a human-readable description of what this will do.
   *
   * Shown to user before execution (if permission prompt needed).
   */
  getDescription(): string {
    const repeat = this.params.repeat || 1;
    if (repeat === 1) {
      return `Echo message: "${this.params.message}"`;
    }
    return `Echo message "${this.params.message}" ${repeat} times`;
  }

  /**
   * Executes the echo operation.
   *
   * This is where the actual tool logic happens.
   *
   * @param signal - AbortSignal for cancellation support
   * @param updateOutput - Optional callback for streaming output
   * @returns ToolResult with echoed text
   */
  async execute(signal: AbortSignal): Promise<ToolResult> {
    // Check if operation was cancelled
    if (signal.aborted) {
      return {
        error: {
          message: 'Operation was cancelled',
          type: 'cancelled',
        },
      };
    }

    // Build the output
    const repeat = this.params.repeat || 1;
    const lines: string[] = [];

    for (let i = 0; i < repeat; i++) {
      lines.push(this.params.message);
    }

    const output = lines.join('\n');

    // Return result
    return {
      llmContent: output, // What AI model sees
      returnDisplay: output, // What user sees
    };
  }
}

/**
 * Echo Tool - Tool builder/definition.
 *
 * This class defines the tool's metadata and validation rules.
 * It creates invocation instances via build().
 *
 * Pattern:
 * 1. Constructor: Define schema and metadata
 * 2. validateToolParamValues(): Custom validation
 * 3. createInvocation(): Create invocation instance
 */
export class EchoTool extends BaseDeclarativeTool<
  EchoToolParams,
  ToolResult
> {
  /**
   * Tool name constant for easy reference.
   */
  static readonly Name = 'echo';

  /**
   * Creates the Echo tool.
   *
   * Sets up all tool metadata and schema.
   */
  constructor() {
    super(
      EchoTool.Name, // Internal name
      'Echo', // Display name
      'Echoes back the provided message. Useful for testing and debugging.', // Description
      Kind.Read, // Category (Echo is read-only, no side effects)
      {
        // JSON Schema for parameters
        type: 'object',
        properties: {
          message: {
            type: 'string',
            description: 'The text message to echo back',
          },
          repeat: {
            type: 'number',
            description: 'Number of times to repeat the message (default: 1)',
          },
        },
        required: ['message'], // message is required, repeat is optional
      },
      false, // isOutputMarkdown: false (plain text output)
      false, // canUpdateOutput: false (no streaming support)
    );
  }

  /**
   * Validates parameter values.
   *
   * Called before creating invocation.
   * Return null if valid, error message if invalid.
   *
   * @param params - Raw parameters from AI model
   * @returns null if valid, error message string if invalid
   */
  protected override validateToolParamValues(params: EchoToolParams): string | null {
    // Validate message
    if (!params.message || params.message.trim() === '') {
      return 'message parameter must be non-empty';
    }

    // Validate repeat (if provided)
    if (params.repeat !== undefined) {
      if (params.repeat < 1) {
        return 'repeat must be at least 1';
      }
      if (params.repeat > 100) {
        return 'repeat must not exceed 100 (to prevent spam)';
      }
      if (!Number.isInteger(params.repeat)) {
        return 'repeat must be an integer';
      }
    }

    // All validation passed
    return null;
  }

  /**
   * Creates a tool invocation instance.
   *
   * Called after parameters are validated.
   *
   * @param params - Validated parameters
   * @returns ToolInvocation ready for execution
   */
  protected override createInvocation(
    params: EchoToolParams,
  ): ToolInvocation<EchoToolParams, ToolResult> {
    return new EchoToolInvocation(params);
  }
}
