import { EncryptedPDFError, PDFDocument } from '../vendor/pdf-lib/pdf-lib.esm.min.js';

export const LARGE_PDF_BYTES = 50 * 1024 * 1024;

let pdfJsPromise = null;

export function yieldToMain() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function loadPdfJs() {
  if (!pdfJsPromise) {
    pdfJsPromise = import('../vendor/pdfjs/pdf.min.mjs').then((mod) => {
      mod.GlobalWorkerOptions.workerSrc = new URL(
        '../vendor/pdfjs/pdf.worker.min.mjs',
        import.meta.url
      ).href;
      return mod;
    });
  }
  return pdfJsPromise;
}

export async function openPdfForRender(fileOrBytes) {
  const bytes = await readPdfBytes(fileOrBytes);
  if (bytes.byteLength === 0) {
    throw new Error('The PDF file is empty.');
  }

  const pdfjs = await loadPdfJs();
  try {
    const task = pdfjs.getDocument({ data: bytes });
    return await task.promise;
  } catch (err) {
    if (err?.name === 'PasswordException' || /password/i.test(err?.message || '')) {
      throw new Error('This PDF is password-protected. Remove the password before processing.');
    }
    throw new Error('Could not read this PDF. The file may be damaged or not a valid PDF.');
  }
}

export async function renderPdfPageToCanvas(pdfJsDoc, pageNumber, { scale = 1, canvas = null } = {}) {
  const page = await pdfJsDoc.getPage(pageNumber);
  try {
    const viewport = page.getViewport({ scale });
    const target = canvas || document.createElement('canvas');
    target.width = Math.max(1, Math.floor(viewport.width));
    target.height = Math.max(1, Math.floor(viewport.height));
    const ctx = target.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return { canvas: target, width: target.width, height: target.height };
  } finally {
    if (typeof page.cleanup === 'function') {
      page.cleanup();
    }
  }
}

export async function readPdfBytes(fileOrBytes) {
  if (fileOrBytes instanceof Blob) {
    const buffer = await fileOrBytes.arrayBuffer();
    return new Uint8Array(buffer);
  }
  if (fileOrBytes instanceof ArrayBuffer) {
    return new Uint8Array(fileOrBytes);
  }
  if (ArrayBuffer.isView(fileOrBytes)) {
    return new Uint8Array(fileOrBytes.buffer, fileOrBytes.byteOffset, fileOrBytes.byteLength);
  }
  throw new Error('Invalid PDF input.');
}

export async function loadPdfDocument(fileOrBytes, { ignoreEncryption = false } = {}) {
  const bytes = await readPdfBytes(fileOrBytes);
  if (bytes.byteLength === 0) {
    throw new Error('The PDF file is empty.');
  }

  try {
    return await PDFDocument.load(bytes, { ignoreEncryption });
  } catch (err) {
    if (err instanceof EncryptedPDFError || /encrypted/i.test(err?.message || '')) {
      throw new Error('This PDF is password-protected. Remove the password before processing.');
    }
    throw new Error('Could not read this PDF. The file may be damaged or not a valid PDF.');
  }
}

export async function mergePdfFiles(files, { onProgress } = {}) {
  if (!Array.isArray(files) || files.length < 2) {
    throw new Error('Add at least 2 PDF files to merge.');
  }

  const report = (percent, label) => {
    if (typeof onProgress === 'function') {
      onProgress(percent, label);
    }
  };

  const merged = await PDFDocument.create();
  let totalPages = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const name = file.name || `File ${i + 1}`;
    const basePercent = Math.round((i / files.length) * 90);
    const nextPercent = Math.round(((i + 1) / files.length) * 90);

    report(basePercent, `Reading ${name} (${i + 1}/${files.length})...`);
    await yieldToMain();

    let srcDoc;
    try {
      srcDoc = await loadPdfDocument(file);
    } catch (err) {
      throw new Error(`"${name}": ${err.message}`);
    }

    const indices = srcDoc.getPageIndices();
    if (indices.length === 0) {
      throw new Error(`"${name}" has no pages.`);
    }

    const copiedPages = await merged.copyPages(srcDoc, indices);
    for (let p = 0; p < copiedPages.length; p += 1) {
      merged.addPage(copiedPages[p]);
      totalPages += 1;
      if ((p + 1) % 10 === 0 || p === copiedPages.length - 1) {
        const pageRatio = (p + 1) / copiedPages.length;
        const pct = Math.round(basePercent + (nextPercent - basePercent) * pageRatio);
        report(pct, `Adding pages from ${name} (${p + 1}/${copiedPages.length})...`);
        await yieldToMain();
      }
    }
  }

  report(95, 'Saving merged PDF...');
  await yieldToMain();

  const bytes = await merged.save();
  report(100, 'Merge complete.');

  return {
    blob: new Blob([bytes], { type: 'application/pdf' }),
    pageCount: totalPages,
    fileCount: files.length
  };
}
