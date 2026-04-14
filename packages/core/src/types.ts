export interface DiffChange {
  type: "equal" | "insert" | "delete";
  value: string;
  count: number;
}

export interface PatchOptions {
  context?: number;
  oldHeader?: string;
  newHeader?: string;
}
