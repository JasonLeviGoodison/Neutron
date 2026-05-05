export type ContextItemType = "app" | "window" | "file";

export type AppContextItem = {
  type: "app";
  id: string;
  name: string;
  icon?: string;
};

export type WindowContextItem = {
  type: "window";
  id: string;
  name: string;
  appName?: string;
  icon?: string;
};

export type FileContextItem = {
  type: "file";
  id: string;
  name: string;
  path: string;
};

export type ContextItem = AppContextItem | WindowContextItem | FileContextItem;

export type FileSearchResult = {
  path: string;
  name: string;
  ext?: string;
  size?: number;
  mtimeMs?: number;
};

export type FileSearchOptions = {
  limit?: number;
  extensions?: string[];
  sortBy?: "recency" | "name";
  onlyIn?: string[];
};

export type ContextFile = {
  path: string;
  name: string;
};

export type WindowContextInput = {
  appName?: string;
  windowTitle?: string;
  appIcon?: string;
};
