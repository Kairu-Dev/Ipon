import type { PDFDocumentProxy } from "pdfjs-dist";

export interface LoadedPdf {
  doc: PDFDocumentProxy;
  /** Releases the document and its worker resources. */
  destroy: () => void;
}

/**
 * Loads a PDF entirely in the browser for the visual preview.
 * The file bytes never leave the device.
 */
export async function loadPdfDocument(file: File): Promise<LoadedPdf> {
  const pdfjs = await import("pdfjs-dist");
  if (
    typeof window !== "undefined" &&
    pdfjs.GlobalWorkerOptions &&
    !pdfjs.GlobalWorkerOptions.workerSrc
  ) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  return {
    doc,
    destroy: () => {
      void task.destroy();
    },
  };
}
