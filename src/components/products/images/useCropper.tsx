"use client";

import { useRef, useState } from "react";
import CropModal from "./CropModal";
import type { CropKind } from "./imageMath";

interface Pending {
  file: File;
  progress?: string;
  /** Bumped per request, so each file opens a fresh crop window */
  seq: number;
}

/**
 * Crop files one after another: `await crop(file)` opens the crop window and resolves with
 * the cropped file, or null when the admin cancels (skips) it. Render `cropModal`.
 */
export function useCropper({ aspect, kind }: { aspect: number; kind: CropKind }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const resolver = useRef<((file: File | null) => void) | null>(null);
  const seq = useRef(0);

  const crop = (file: File, progress?: string) =>
    new Promise<File | null>((resolve) => {
      resolver.current?.(null);
      resolver.current = resolve;
      seq.current += 1;
      setPending({ file, progress, seq: seq.current });
    });

  const finish = (result: File | null) => {
    const resolve = resolver.current;
    resolver.current = null;
    setPending(null);
    resolve?.(result);
  };

  const cropModal = pending ? (
    <CropModal
      key={pending.seq}
      file={pending.file}
      aspect={aspect}
      kind={kind}
      progress={pending.progress}
      onCancel={() => finish(null)}
      onDone={(file) => finish(file)}
    />
  ) : null;

  return { crop, cropModal };
}
