export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB cap before compression
export const SUPPORTED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
] as const;

export type CompressImageErrorReason =
  | "unsupported_type"
  | "file_too_large"
  | "decode_failed";

export type CompressImageResult =
  | {
      ok: true;
      mimeType: string;
      base64Data: string;
      width: number;
      height: number;
    }
  | {
      ok: false;
      reason: CompressImageErrorReason;
    };

export function computeTargetDimensions(
  width: number,
  height: number,
  maxDimension = 1280
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxDimension, height: maxDimension };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width, height };
  }
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
  decodeAndRender?: (
    file: File,
    maxDimension: number,
    quality: number
  ) => Promise<{
    width: number;
    height: number;
    mimeType: string;
    base64Data: string;
  }>;
}

async function browserDecodeAndRender(
  file: File,
  maxDimension: number,
  quality: number
): Promise<{
  width: number;
  height: number;
  mimeType: string;
  base64Data: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = objectUrl;
    });

    const dims = computeTargetDimensions(
      img.naturalWidth || img.width || maxDimension,
      img.naturalHeight || img.height || maxDimension,
      maxDimension
    );

    const canvas = document.createElement("canvas");
    canvas.width = dims.width;
    canvas.height = dims.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }
    ctx.drawImage(img, 0, 0, dims.width, dims.height);

    let dataUrl = canvas.toDataURL("image/webp", quality);
    let mimeType = "image/webp";
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", quality);
      mimeType = "image/jpeg";
    }

    const base64Data = dataUrl.replace(/^data:[^;]+;base64,/, "");
    return {
      width: dims.width,
      height: dims.height,
      mimeType,
      base64Data,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressImageForImport(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressImageResult> {
  const mime = (file.type || "").toLowerCase();
  if (
    !(SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)
  ) {
    return { ok: false, reason: "unsupported_type" };
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return { ok: false, reason: "file_too_large" };
  }

  const maxDimension = options.maxDimension ?? 1280;
  const quality = options.quality ?? 0.82;
  const renderer = options.decodeAndRender ?? browserDecodeAndRender;

  try {
    const rendered = await renderer(file, maxDimension, quality);
    return {
      ok: true,
      mimeType: rendered.mimeType,
      base64Data: rendered.base64Data,
      width: rendered.width,
      height: rendered.height,
    };
  } catch {
    return { ok: false, reason: "decode_failed" };
  }
}
