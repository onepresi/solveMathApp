import type { SolveResult } from '@/types/solution';

/** A solved problem (from a photo or typed) and its full solution, saved on this device. */
export type SavedScan = {
  id: string;
  /** Unix time in milliseconds. */
  savedAt: number;
  /** Displayable image URI, or null for a typed problem. Resolved at load time; never persisted as-is. */
  imageUri: string | null;
  /** 0 for a typed problem. */
  imageWidth: number;
  imageHeight: number;
  /** The problem as typed, for problems without a photo. Missing on scans saved before typing existed. */
  typedText?: string | null;
  result: SolveResult;
};

/** Everything except the image, which storage keeps separately. */
export type SavedScanMeta = Omit<SavedScan, 'imageUri'>;

export type SavedStorage = {
  loadAll(): Promise<SavedScan[]>;
  /** Persist the scan. `imageUri` points to a freshly encoded JPEG the storage may take ownership of, or is null for a typed problem. */
  add(meta: SavedScanMeta, imageUri: string | null): Promise<SavedScan>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
};
