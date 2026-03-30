/**
 * Tools Module - Main Export
 *
 * Central export point for the entire tool system.
 * Import from here to access tool types, base classes, and registry.
 *
 * Example usage:
 * ```typescript
 * import {
 *   ToolRegistry,
 *   createToolRegistry,
 *   BaseDeclarativeTool,
 *   BaseToolInvocation,
 *   Kind,
 *   ToolNames,
 * } from './tools/index.js';
 * ```
 */

// Core types
export type {
  ToolResult,
  ToolLocation,
  ToolResultDisplay,
  PermissionDecision,
  FunctionDeclaration,
  ToolInvocation,
  ToolBuilder,
  AnyToolInvocation,
  AnyToolBuilder,
} from './tool-types.js';

export { Kind } from './tool-types.js';

// Base classes
export { BaseToolInvocation, BaseDeclarativeTool } from './base-tool.js';

// Tool registry
export { ToolRegistry, createToolRegistry } from './tool-registry.js';

// Tool names
export { ToolNames, ToolDisplayNames } from './tool-names.js';
export type { ToolName, ToolDisplayName } from './tool-names.js';

// Individual tools will be exported here as they're implemented
// export { ReadFileTool } from './read-file.js';
// export { WriteFileTool } from './write-file.js';
// etc.
