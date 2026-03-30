
export const VERSION = "0.1.0";

export interface Config {
  workingDirectory: string;
  modelName: string;
}

export function createConfig(): Config {
  return {
    workingDirectory: process.cwd(),
    modelName: "gpt-4",
  };
}

console.log("Core package loaded!");
