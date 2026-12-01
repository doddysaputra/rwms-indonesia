export interface OcrValidationResult {
  status: 'idle' | 'processing' | 'matched' | 'mismatch' | 'unreadable' | 'skipped_pdf';
  extractedDigits: string[];
  rawSnippet?: string;
  errorMessage?: string;
}

/**
 * Menjalankan OCR sisi-klien untuk memvalidasi nomor 16 digit (NIK KTP / No. KK)
 * pada berkas gambar (JPG/PNG/WEBP). Berkas PDF dilewati tanpa memblokir unggahan.
 */
export async function validateDocumentOcr(
  file: File,
  expectedNumber: string,
  documentLabel: 'KTP' | 'KK'
): Promise<OcrValidationResult> {
  if (!file.type.startsWith('image/')) {
    return {
      status: 'skipped_pdf',
      extractedDigits: [],
    };
  }

  try {
    const Tesseract = await import('tesseract.js');
    const worker = await Tesseract.createWorker('ind');
    const {
      data: { text },
    } = await worker.recognize(file);
    await worker.terminate();

    const normalizedText = text
      .replace(/[Oo]/g, '0')
      .replace(/[Il|]/g, '1')
      .replace(/[Ss]/g, '5')
      .replace(/[Bb]/g, '8');

    const matches16 = normalizedText.match(/\b\d{16}\b/g) || [];
    const contiguousDigits = normalizedText.replace(/[^0-9]/g, ' ').split(/\s+/).filter((d) => d.length >= 12);
    const allCandidates = Array.from(new Set([...matches16, ...contiguousDigits]));

    const cleanExpected = expectedNumber.replace(/\D/g, '');

    if (allCandidates.length === 0) {
      return {
        status: 'unreadable',
        extractedDigits: [],
        errorMessage: `OCR ${documentLabel}: Angka 16 digit tidak terbaca jelas pada foto. Pastikan foto tidak buram/silau.`,
      };
    }

    if (cleanExpected && allCandidates.some((num) => num === cleanExpected)) {
      return {
        status: 'matched',
        extractedDigits: allCandidates,
        rawSnippet: cleanExpected,
      };
    }

    return {
      status: 'mismatch',
      extractedDigits: allCandidates,
      rawSnippet: allCandidates[0],
      errorMessage: `OCR ${documentLabel}: Nomor terbaca (${allCandidates[0]}) tidak sama dengan input (${cleanExpected || 'kosong'}).`,
    };
  } catch {
    return {
      status: 'unreadable',
      extractedDigits: [],
      errorMessage: `OCR ${documentLabel}: Gagal memproses pembacaan gambar.`,
    };
  }
}