/**
 * Tool Registry
 *
 * Manages all available tools and provides them to the AI provider.
 * Acts as a central repository for tool discovery and invocation.
 *
 * Architecture:
 * 1. Tools are registered at startup
 * 2. AI model queries available tools via getToolSchemas()
 * 3. AI model calls tool, registry looks it up via getTool()
 * 4. Tool is validated and executed
 */

import type { AnyToolBuilder, FunctionDeclaration } from './tool-types.js';

/**
 * Registry for managing all available tools.
 *
 * Responsibilities:
 * - Store all tool implementations
 * - Provide tool schemas to AI model
 * - Look up tools by name
 * - Validate tool availability
 *
 * Usage:
 * ```typescript
 * const registry = new ToolRegistry();
 * registry.registerTool(new ReadFileTool());
 * registry.registerTool(new WriteFileTool());
 *
 * // Get all schemas for AI model
 * const schemas = registry.getToolSchemas();
 *
 * // Look up specific tool
 * const readTool = registry.getTool("read_file");
 * const invocation = readTool.build({ file_path: "/path/to/file" });
 * const result = await invocation.execute(signal);
 * ```
 */
export class ToolRegistry {
  /**
   * Map of tool name → tool builder.
   *
   * Example:
   * {
   *   "read_file": ReadFileTool instance,
   *   "write_file": WriteFileTool instance,
   *   "shell": ShellTool instance
   * }
   */
  private tools: Map<string, AnyToolBuilder> = new Map();

  /**
   * Registers a tool in the registry.
   *
   * Used during initialization to add all available tools.
   *
   * @param tool - Tool builder instance to register
   * @throws Error if a tool with the same name is already registered
   */
  registerTool(tool: AnyToolBuilder): void {
    if (this.tools.has(tool.name)) {
      throw new Error(
        `Tool '${tool.name}' is already registered. Cannot register duplicate tools.`,
      );
    }

    this.tools.set(tool.name, tool);
  }

  /**
   * Retrieves a tool by name.
   *
   * Used when AI model invokes a tool.
   *
   * @param name - Tool name (e.g., "read_file")
   * @returns Tool builder instance
   * @throws Error if tool not found
   */
  getTool(name: string): AnyToolBuilder {
    const tool = this.tools.get(name);

    if (!tool) {
      const availableTools = Array.from(this.tools.keys()).join(', ');
      throw new Error(
        `Tool '${name}' not found. Available tools: ${availableTools}`,
      );
    }

    return tool;
  }

  /**
   * Checks if a tool exists in the registry.
   *
   * @param name - Tool name to check
   * @returns true if tool exists, false otherwise
   */
  hasTool(name: string): boolean {
    return this.tools.has(name);
  }

  /**
   * Gets all registered tool names.
   *
   * Useful for debugging and displaying available tools.
   *
   * @returns Array of tool names
   */
  getToolNames(): string[] {
    return Array.from(this.tools.keys());
  }

  /**
   * Gets all tool schemas for the AI model.
   *
   * Returns function declarations in the format expected by AI providers.
   * This is sent to the AI model during each request.
   *
   * Example output:
   * [
   *   {
   *     name: "read_file",
   *     description: "Reads file contents",
   *     parameters: {
   *       type: "object",
   *       properties: {
   *         file_path: { type: "string", description: "Path to file" }
   *       },
   *       required: ["file_path"]
   *     }
   *   },
   *   // ... more tools
   * ]
   *
   * @returns Array of function declarations
   */
  getToolSchemas(): FunctionDeclaration[] {
    return Array.from(this.tools.values()).map((tool) => tool.schema);
  }

  /**
   * Gets the total number of registered tools.
   *
   * @returns Number of tools in registry
   */
  getToolCount(): number {
    return this.tools.size;
  }

  /**
   * Unregisters a tool from the registry.
   *
   * Useful for testing or dynamically managing tools.
   *
   * @param name - Tool name to unregister
   * @returns true if tool was found and removed, false otherwise
   */
  unregisterTool(name: string): boolean {
    return this.tools.delete(name);
  }

  /**
   * Clears all registered tools.
   *
   * Primarily useful for testing.
   */
  clear(): void {
    this.tools.clear();
  }

  /**
   * Gets tools filtered by kind.
   *
   * Useful for applying different permissions to different tool categories.
   *
   * Example:
   * ```typescript
   * const writeTools = registry.getToolsByKind(Kind.Write);
   * const networkTools = registry.getToolsByKind(Kind.Network);
   * ```
   *
   * @param kind - Tool kind to filter by
   * @returns Array of tools matching the kind
   */
  getToolsByKind(kind: string): AnyToolBuilder[] {
    return Array.from(this.tools.values()).filter(
      (tool) => tool.kind === kind,
    );
  }

  /**
   * Gets detailed information about all tools.
   *
   * Useful for debugging and displaying tool information to users.
   *
   * @returns Array of tool information objects
   */
  getToolsInfo(): Array<{
    name: string;
    displayName: string;
    description: string;
    kind: string;
    canUpdateOutput: boolean;
    isOutputMarkdown: boolean;
  }> {
    return Array.from(this.tools.values()).map((tool) => ({
      name: tool.name,
      displayName: tool.displayName,
      description: tool.description,
      kind: tool.kind,
      canUpdateOutput: tool.canUpdateOutput,
      isOutputMarkdown: tool.isOutputMarkdown,
    }));
  }
}

/**
 * Creates and initializes a tool registry with all core tools.
 *
 * This is the main entry point for setting up tools.
 * Call this once at application startup.
 *
 * Example:
 * ```typescript
 * const registry = createToolRegistry();
 * // Now registry is ready to use with all tools registered
 * ```
 *
 * @returns Initialized ToolRegistry with all core tools
 */
export function createToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry();

  // TODO: Register all core tools here
  // registry.registerTool(new ReadFileTool());
  // registry.registerTool(new WriteFileTool());
  // registry.registerTool(new EditFileTool());
  // etc.

  return registry;
}
