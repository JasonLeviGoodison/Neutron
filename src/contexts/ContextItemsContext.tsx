import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { ContextItem, FileContextItem, ContextFile } from "../types/context";

type ContextItemsApi = {
  items: ContextItem[];
  addItems: (items: ContextItem[]) => void;
  addFile: (file: ContextFile) => void;
  removeItem: (id: string) => void;
  clear: () => void;
};

const ContextItemsContext = createContext<ContextItemsApi>({
  items: [],
  addItems: () => {},
  addFile: () => {},
  removeItem: () => {},
  clear: () => {},
});

export const useContextItems = () => useContext(ContextItemsContext);

export const ContextItemsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ContextItem[]>([]);

  const addItems = useCallback((newItems: ContextItem[]) => {
    setItems((prev) => {
      const seen = new Set(prev.map((i) => `${i.type}:${i.id}`));
      const deduped = newItems.filter((i) => !seen.has(`${i.type}:${i.id}`));
      return [...prev, ...deduped];
    });
  }, []);

  const addFile = useCallback(
    (file: ContextFile) => {
      const item: FileContextItem = {
        type: "file",
        id: file.path,
        name: file.name,
        path: file.path,
      };
      addItems([item]);
    },
    [addItems]
  );

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, addItems, addFile, removeItem, clear }),
    [items, addItems, addFile, removeItem, clear]
  );

  return <ContextItemsContext.Provider value={value}>{children}</ContextItemsContext.Provider>;
};
