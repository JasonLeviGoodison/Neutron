export interface HoldShortcut {
  action: string;
  keyCodes: number[];
  requiresCmd: boolean;
  requiresShift: boolean;
  requiresFn: boolean;
}
