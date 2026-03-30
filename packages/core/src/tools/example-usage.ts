/**
 * Tool System Usage Examples
 *
 * This file demonstrates how to use the tool system.
 * Shows the complete flow from registration to execution.
 */

import { ToolRegistry } from './tool-registry.js';
import { EchoTool } from './echo-tool.js';

/**
 * Example 1: Basic Tool Registration and Usage
 *
 * Shows how to:
 * - Create a tool registry
 * - Register tools
 * - Build invocations
 * - Execute tools
 */
export async function example1_BasicUsage() {
  console.log('=== Example 1: Basic Tool Usage ===\n');

  // Step 1: Create registry
  const registry = new ToolRegistry();

  // Step 2: Register tools
  const echoTool = new EchoTool();
  registry.registerTool(echoTool);

  console.log(`Registered ${registry.getToolCount()} tool(s)`);
  console.log(`Available tools: ${registry.getToolNames().join(', ')}\n`);

  // Step 3: Get tool schemas (what you'd send to AI model)
  const schemas = registry.getToolSchemas();
  console.log('Tool schemas for AI model:');
  console.log(JSON.stringify(schemas, null, 2));
  console.log();

  // Step 4: Simulate AI model calling the tool
  const toolName = 'echo';
  const params = {
    message: 'Hello from Qwen Code!',
    repeat: 3,
  };

  console.log(`AI model calls tool: ${toolName}`);
  console.log(`With parameters: ${JSON.stringify(params)}\n`);

  // Step 5: Look up the tool
  const tool = registry.getTool(toolName);
  console.log(`Found tool: ${tool.displayName} (${tool.name})\n`);

  // Step 6: Build invocation (validates parameters)
  const invocation = tool.build(params);
  console.log(`Tool description: ${invocation.getDescription()}\n`);

  // Step 7: Execute the tool
  const abortController = new AbortController();
  const result = await invocation.execute(abortController.signal);

  console.log('Execution result:');
  console.log('LLM Content:', result.llmContent);
  console.log('User Display:', result.returnDisplay);
  console.log();
}

/**
 * Example 2: Error Handling
 *
 * Shows how validation errors are handled.
 */
export async function example2_ErrorHandling() {
  console.log('=== Example 2: Error Handling ===\n');

  const registry = new ToolRegistry();
  registry.registerTool(new EchoTool());

  // Try with invalid parameters
  const tool = registry.getTool('echo');

  // Case 1: Missing required parameter
  try {
    console.log('Trying to build with missing parameter...');
    tool.build({} as any);
  } catch (error) {
    console.log(`✓ Caught error: ${(error as Error).message}\n`);
  }

  // Case 2: Invalid repeat value
  try {
    console.log('Trying to build with invalid repeat...');
    tool.build({ message: 'test', repeat: -1 });
  } catch (error) {
    console.log(`✓ Caught error: ${(error as Error).message}\n`);
  }

  // Case 3: Repeat too large
  try {
    console.log('Trying to build with repeat > 100...');
    tool.build({ message: 'test', repeat: 999 });
  } catch (error) {
    console.log(`✓ Caught error: ${(error as Error).message}\n`);
  }
}

/**
 * Example 3: Tool Registry Features
 *
 * Shows registry capabilities.
 */
export async function example3_RegistryFeatures() {
  console.log('=== Example 3: Registry Features ===\n');

  const registry = new ToolRegistry();
  registry.registerTool(new EchoTool());

  // Get tool information
  const toolsInfo = registry.getToolsInfo();
  console.log('All tools information:');
  toolsInfo.forEach((info) => {
    console.log(`- ${info.displayName} (${info.name})`);
    console.log(`  Description: ${info.description}`);
    console.log(`  Kind: ${info.kind}`);
    console.log(`  Markdown output: ${info.isOutputMarkdown}`);
    console.log(`  Streaming: ${info.canUpdateOutput}`);
  });
  console.log();

  // Check if tool exists
  console.log(`Has 'echo' tool: ${registry.hasTool('echo')}`);
  console.log(`Has 'unknown' tool: ${registry.hasTool('unknown')}\n`);

  // Get tools by kind
  const readTools = registry.getToolsByKind('read');
  console.log(
    `Read-only tools: ${readTools.map((t) => t.name).join(', ')}\n`,
  );
}

/**
 * Example 4: Simulating AI Provider Integration
 *
 * Shows how an AI provider would use the tool system.
 */
export async function example4_AIProviderIntegration() {
  console.log('=== Example 4: AI Provider Integration ===\n');

  // Setup
  const registry = new ToolRegistry();
  registry.registerTool(new EchoTool());

  // 1. Get schemas to send to AI model
  const toolSchemas = registry.getToolSchemas();
  console.log('Step 1: Send tool schemas to AI model');
  console.log(`Sent ${toolSchemas.length} tool schema(s)\n`);

  // 2. AI model decides to call a tool
  console.log('Step 2: AI model responds with function call');
  const functionCall = {
    name: 'echo',
    args: {
      message: 'Processing your request...',
    },
  };
  console.log(`Function: ${functionCall.name}`);
  console.log(`Args: ${JSON.stringify(functionCall.args)}\n`);

  // 3. Execute the tool
  console.log('Step 3: Execute the tool');
  const tool = registry.getTool(functionCall.name);
  const invocation = tool.build(functionCall.args);
  const abortController = new AbortController();
  const result = await invocation.execute(abortController.signal);
  console.log(`Result: ${result.llmContent}\n`);

  // 4. Send result back to AI model
  console.log('Step 4: Send result back to AI model');
  const functionResponse = {
    name: functionCall.name,
    response: {
      content: result.llmContent,
    },
  };
  console.log(`Sending: ${JSON.stringify(functionResponse)}\n`);
}

/**
 * Run all examples
 */
export async function runAllExamples() {
  await example1_BasicUsage();
  await example2_ErrorHandling();
  await example3_RegistryFeatures();
  await example4_AIProviderIntegration();

  console.log('=== All Examples Complete ===');
}

// Uncomment to run examples:
// runAllExamples().catch(console.error);
