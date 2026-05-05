export type JsonSchemaProperty = {
  type: "string" | "number" | "boolean" | "object" | "array" | "null";
  description?: string;
};

export type ToolParametersSchema = {
  type: string;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean;
};

export type ToolDefinition<T extends string = "function"> = {
  type: T;
  name: string;
  description: string;
  parameters: ToolParametersSchema;
};
