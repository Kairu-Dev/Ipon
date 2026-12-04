import { describe, it, expect } from "vitest";
import {
  compressImageForImport,
  computeTargetDimensions,
  MAX_RAW_IMAGE_BYTES,
} from "./compress-image";

describe("src/lib/import/compress-image", () => {
  it("computes scaled dimensions preserving aspect ratio within 1280px longest edge", () => {
    expect(computeTargetDimensions(4000, 3000, 1280)).toEqual({
      width: 1280,
      height: 960,
    });
    expect(computeTargetDimensions(1500, 3000, 1280)).toEqual({
      width: 640,
      height: 1280,
    });
    expect(computeTargetDimensions(800, 600, 1280)).toEqual({
      width: 800,
      height: 600,
    });
  });

  it("rejects unsupported MIME types", async () => {
    const fakeTxt = new File(["hello"], "note.txt", { type: "text/plain" });
    const res = await compressImageForImport(fakeTxt);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("unsupported_type");
    }
  });

  it("rejects oversized raw image files above MAX_RAW_IMAGE_BYTES", async () => {
    const bigFile = new File(["x"], "huge.png", { type: "image/png" });
    Object.defineProperty(bigFile, "size", { value: MAX_RAW_IMAGE_BYTES + 1024 });

    const res = await compressImageForImport(bigFile);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe("file_too_large");
    }
  });

  it("downscales valid image via injectable decode/render pipeline to WebP base64", async () => {
    const validFile = new File(["fake-image-bytes"], "receipt.jpg", {
      type: "image/jpeg",
    });

    const res = await compressImageForImport(validFile, {
      maxDimension: 1280,
      decodeAndRender: async (_file, maxDim) => {
        const dims = computeTargetDimensions(2560, 1920, maxDim);
        return {
          width: dims.width,
          height: dims.height,
          mimeType: "image/webp",
          base64Data: "UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=",
        };
      },
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.width).toBe(1280);
      expect(res.height).toBe(960);
      expect(res.mimeType).toBe("image/webp");
      expect(res.base64Data).toBe(
        "UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA="
      );
    }
  });
});
