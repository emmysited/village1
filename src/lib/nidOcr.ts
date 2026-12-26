const TESSERACT_CDN_URL =
  'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

interface TesseractLoggerMessage {
  status?: string;
  progress?: number;
}

interface TesseractWorker {
  recognize: (image: Blob | HTMLCanvasElement | string) => Promise<{
    data: {
      text: string;
    };
  }>;
  terminate: () => Promise<void>;
}

interface TesseractGlobal {
  createWorker: (
    langs?: string | string[],
    oem?: number,
    options?: {
      logger?: (msg: TesseractLoggerMessage) => void;
    }
  ) => Promise<TesseractWorker>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

export interface NidFrontResult {
  nin?: string;
  card_number?: string;
  sex?: 'Male' | 'Female';
  date_of_birth?: string; // YYYY-MM-DD
  age?: string;
  name?: string;
  nationality?: string;
  expiry_date?: string; // YYYY-MM-DD (used only for note, never saved)
  is_expired?: boolean;
  foundCount: number;
}

export interface NidBackResult {
  village?: string;
  parish?: string;
  sub_county?: string;
  district_of_origin?: string;
  foundCount: number;
}

let tesseractLoadPromise: Promise<TesseractGlobal> | null = null;

function loadTesseractFromCdn(): Promise<TesseractGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('OCR is only available in the browser.'));
  }

  if (window.Tesseract) {
    return Promise.resolve(window.Tesseract);
  }

  if (tesseractLoadPromise) {
    return tesseractLoadPromise;
  }

  tesseractLoadPromise = new Promise<TesseractGlobal>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TESSERACT_CDN_URL}"]`
    );

    if (existing) {
      existing.addEventListener('load', () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error('Tesseract loaded but was unavailable.'));
      });
      existing.addEventListener('error', () => {
        tesseractLoadPromise = null;
        reject(new Error('Could not load Tesseract.js from CDN.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = TESSERACT_CDN_URL;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if (window.Tesseract) {
        resolve(window.Tesseract);
      } else {
        tesseractLoadPromise = null;
        reject(new Error('Tesseract.js loaded without exposing window.Tesseract.'));
      }
    };
    script.onerror = () => {
      tesseractLoadPromise = null;
      reject(new Error('Failed to load Tesseract.js. Check your internet connection.'));
    };
    document.head.appendChild(script);
  });

  return tesseractLoadPromise;
}

async function loadImageElement(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement fallback
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/**
 * Resize the longest side to ~1800px, convert to grayscale, and raise contrast
 * entirely inside the browser using a canvas.
 */
async function preprocessImageForOcr(file: File): Promise<Blob> {
  const { source, width, height, cleanup } = await loadImageElement(file);
  try {
    const longestSide = Math.max(width, height);
    const targetLongest = 1800;
    const rawScale = longestSide > 0 ? targetLongest / longestSide : 1;
    // Cap upscaling on very small images to avoid excessive memory usage
    const scale = Math.min(Math.max(rawScale, 0.15), 3);

    const outWidth = Math.max(1, Math.round(width * scale));
    const outHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not create canvas context for image preprocessing.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outWidth, outHeight);
    ctx.drawImage(source, 0, 0, outWidth, outHeight);

    const imageData = ctx.getImageData(0, 0, outWidth, outHeight);
    const data = imageData.data;
    const pixelCount = outWidth * outHeight;

    // 1. Convert to grayscale and build luminance histogram
    const histogram = new Uint32Array(256);
    const gray = new Uint8Array(pixelCount);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      gray[p] = lum;
      histogram[lum]++;
    }

    // 2. Find 2nd and 98th percentile luminance for robust contrast stretching
    const lowCut = Math.floor(pixelCount * 0.02);
    const highCut = Math.floor(pixelCount * 0.98);
    let minLum = 0;
    let maxLum = 255;
    let cumulative = 0;

    for (let v = 0; v < 256; v++) {
      cumulative += histogram[v];
      if (cumulative >= lowCut) {
        minLum = v;
        break;
      }
    }

    cumulative = 0;
    for (let v = 255; v >= 0; v--) {
      cumulative += histogram[v];
      if (cumulative >= pixelCount - highCut) {
        maxLum = v;
        break;
      }
    }

    const range = Math.max(1, maxLum - minLum);
    const contrastFactor = 1.45;

    // 3. Apply stretch + contrast boost
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const stretched = ((gray[p] - minLum) / range) * 255;
      const contrasted = (stretched - 128) * contrastFactor + 128;
      const clamped = contrasted < 0 ? 0 : contrasted > 255 ? 255 : Math.round(contrasted);
      data[i] = clamped;
      data[i + 1] = clamped;
      data[i + 2] = clamped;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Could not export processed ID image.'));
        },
        'image/png'
      );
    });

    return blob;
  } finally {
    cleanup();
  }
}

export async function readIdImageText(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  onProgress?.(5);
  const processedBlob = await preprocessImageForOcr(file);
  onProgress?.(18);

  const Tesseract = await loadTesseractFromCdn();
  onProgress?.(28);

  let worker: TesseractWorker | null = null;
  try {
    worker = await Tesseract.createWorker('eng', 1, {
      logger: (msg) => {
        if (typeof msg.progress === 'number') {
          if (msg.status === 'recognizing text') {
            onProgress?.(Math.min(99, Math.round(40 + msg.progress * 59)));
          } else {
            onProgress?.(Math.min(39, Math.round(28 + msg.progress * 11)));
          }
        }
      },
    });

    const { data } = await worker.recognize(processedBlob);
    onProgress?.(100);
    return data.text || '';
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b([a-z])/g, (char) => char.toUpperCase());
}

function cleanTextLine(line: string): string {
  return line.replace(/\s+/g, ' ').trim();
}

function cleanNameValue(raw: string): string {
  const cleaned = raw
    .replace(/[^A-Za-z' -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 2) return '';
  // Skip obvious label-only lines
  if (/^(SURNAME|GIVEN|NAMES?|NATIONALITY|SEX|DATE|BIRTH|EXPIRY|NIN|REPUBLIC|UGANDA|NATIONAL|IDENTITY|CARD)$/i.test(cleaned)) {
    return '';
  }
  return cleaned;
}

function normalizeDateParts(dayStr: string, monthStr: string, yearStr: string): string | null {
  const day = Number(dayStr);
  const month = Number(monthStr);
  const year = Number(yearStr);

  if (
    Number.isNaN(day) ||
    Number.isNaN(month) ||
    Number.isNaN(year) ||
    day < 1 ||
    day > 31 ||
    month < 1 ||
    month > 12 ||
    year < 1900 ||
    year > 2100
  ) {
    return null;
  }

  // Validate real calendar date (e.g., reject 31.02.2000)
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(
    day
  ).padStart(2, '0')}`;
}

export function calculateAgeFromDob(dob: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const today = new Date();
  let age = today.getFullYear() - year;
  const m = today.getMonth() + 1 - month;
  if (m < 0 || (m === 0 && today.getDate() < day)) {
    age--;
  }
  if (age >= 0 && age <= 130) {
    return String(age);
  }
  return '';
}

function extractDateNearLabel(lines: string[], labelRegex: RegExp): string | undefined {
  const dateRegex = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/;

  for (let i = 0; i < lines.length; i++) {
    if (!labelRegex.test(lines[i])) continue;

    // Check same line after label
    const sameLineMatch = lines[i].match(dateRegex);
    if (sameLineMatch) {
      const normalized = normalizeDateParts(
        sameLineMatch[1],
        sameLineMatch[2],
        sameLineMatch[3]
      );
      if (normalized) return normalized;
    }

    // Check next 2 non-empty lines
    for (let j = i + 1; j <= Math.min(i + 2, lines.length - 1); j++) {
      const nextMatch = lines[j].match(dateRegex);
      if (nextMatch) {
        const normalized = normalizeDateParts(nextMatch[1], nextMatch[2], nextMatch[3]);
        if (normalized) return normalized;
      }
    }
  }

  return undefined;
}

function extractNin(rawText: string): string | undefined {
  const upper = rawText.toUpperCase();

  // First try exact 14-char alphanumeric tokens starting with CM or CF
  const directCandidates = upper.match(/\bC[MF][A-Z0-9]{12}\b/g);
  if (directCandidates && directCandidates.length > 0) {
    for (const candidate of directCandidates) {
      const fixed =
        candidate.slice(0, 2) +
        candidate
          .slice(2)
          .replace(/O/g, '0')
          .replace(/I/g, '1');
      if (/^C[MF][A-Z0-9]{12}$/.test(fixed)) {
        return fixed;
      }
    }
  }

  // Fallback: look line-by-line stripping spaces/hyphens inside NIN-like tokens
  const lines = upper.split(/\r?\n/);
  for (const line of lines) {
    const compact = line.replace(/[\s-]+/g, '');
    const match = compact.match(/C[MF][A-Z0-9]{12}/);
    if (match) {
      const candidate = match[0];
      const fixed =
        candidate.slice(0, 2) +
        candidate
          .slice(2)
          .replace(/O/g, '0')
          .replace(/I/g, '1');
      if (/^C[MF][A-Z0-9]{12}$/.test(fixed)) {
        return fixed;
      }
    }
  }

  return undefined;
}

function extractCardNumber(lines: string[]): string | undefined {
  const labelRegex = /\b(?:CARD\s*(?:NO\.?|NUMBER)|DOC(?:UMENT)?\s*(?:NO\.?|NUMBER))\b/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = labelRegex.exec(line);
    if (!match) continue;

    // 1. Same line after label
    const sameLineAfter = line
      .slice(match.index + match[0].length)
      .replace(/^[:;/.\s#-]+/, '')
      .trim();
    const sameToken = /^([A-Za-z0-9]{5,20})\b/.exec(sameLineAfter);
    if (sameToken) {
      const candidate = sameToken[1].toUpperCase().replace(/O/g, '0').replace(/I/g, '1');
      if (/\d{4,}/.test(candidate)) return candidate;
    }

    // 2. Next line
    if (i + 1 < lines.length) {
      const nextLine = lines[i + 1].trim();
      const nextToken = /^([A-Za-z0-9]{5,20})\b/.exec(nextLine);
      if (nextToken) {
        const candidate = nextToken[1].toUpperCase().replace(/O/g, '0').replace(/I/g, '1');
        if (/\d{4,}/.test(candidate)) return candidate;
      }
    }
  }

  return undefined;
}

export function formatIdExpiryDate(yyyyMmDd: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(yyyyMmDd);
  if (!match) return yyyyMmDd;
  const local = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return local.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function extractSex(lines: string[]): 'Male' | 'Female' | undefined {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toUpperCase();
    const sameLineMatch = /\bSEX\b[^A-Z0-9]*([MF])\b/.exec(line);
    if (sameLineMatch) {
      return sameLineMatch[1] === 'M' ? 'Male' : 'Female';
    }
    if (/\bSEX\b/.test(line) && i + 1 < lines.length) {
      const nextLine = lines[i + 1].toUpperCase().trim();
      const nextMatch = /^([MF])\b/.exec(nextLine);
      if (nextMatch) {
        return nextMatch[1] === 'M' ? 'Male' : 'Female';
      }
    }
  }
  return undefined;
}

function extractValueAfterLabel(
  lines: string[],
  labelRegex: RegExp,
  cleaner: (val: string) => string
): string | undefined {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = labelRegex.exec(line);
    if (!match) continue;

    // 1. Check remainder on same line if label and value appear together
    const afterLabel = line.slice(match.index + match[0].length).replace(/^[:;/.\s-]+/, '');
    if (afterLabel.length >= 2) {
      const cleanedSame = cleaner(afterLabel);
      if (cleanedSame) return cleanedSame;
    }

    // 2. Check next non-empty line
    if (i + 1 < lines.length) {
      const cleanedNext = cleaner(lines[i + 1]);
      if (cleanedNext) return cleanedNext;
    }
  }
  return undefined;
}

function isDateInPast(yyyyMmDd: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(yyyyMmDd);
  if (!match) return false;
  const now = new Date();
  const todayStr = `${String(now.getFullYear()).padStart(4, '0')}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return yyyyMmDd < todayStr;
}

export function parseIdFrontText(rawText: string): NidFrontResult {
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanTextLine)
    .filter((line) => line.length > 0);

  const upperText = rawText.toUpperCase();
  const result: NidFrontResult = { foundCount: 0 };

  const nin = extractNin(rawText);
  if (nin) {
    result.nin = nin;
    result.foundCount++;
  }

  const cardNumber = extractCardNumber(lines);
  if (cardNumber) {
    result.card_number = cardNumber;
    result.foundCount++;
  }

  const sex = extractSex(lines);
  if (sex) {
    result.sex = sex;
    result.foundCount++;
  }

  const dob = extractDateNearLabel(lines, /DATE\s*OF\s*BIRTH/i);
  if (dob) {
    result.date_of_birth = dob;
    result.foundCount++;
    const age = calculateAgeFromDob(dob);
    if (age) {
      result.age = age;
    }
  }

  const surname = extractValueAfterLabel(lines, /\bSURNAME\b/i, cleanNameValue);
  const givenNames = extractValueAfterLabel(lines, /\bGIVEN\s+NAMES?\b/i, cleanNameValue);

  if (surname && givenNames) {
    result.name = toTitleCase(`${surname} ${givenNames}`);
    result.foundCount++;
  } else if (surname) {
    result.name = toTitleCase(surname);
    result.foundCount++;
  } else if (givenNames) {
    result.name = toTitleCase(givenNames);
    result.foundCount++;
  }

  if (/\bUGANDAN\b|\bUGA\b/.test(upperText)) {
    result.nationality = 'Ugandan';
    result.foundCount++;
  }

  const expiry = extractDateNearLabel(lines, /\bEXPIRY\b/i);
  if (expiry) {
    result.expiry_date = expiry;
    result.is_expired = isDateInPast(expiry);
  }

  return result;
}

function cleanLocationValue(raw: string): string {
  const cleaned = raw
    .replace(/^[:;/.\s-]+/, '')
    .replace(/[^A-Za-z0-9' /-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 2) return '';
  // Reject values that are actually another label keyword
  if (
    /^(VILLAGE|PARISH|SUB[\s-]?COUNTY|DISTRICT|TOWN|COUNCIL|DIVISION|COUNTY|NIN|SIGNATURE|HOLDER|ISSUED|EXPIRY|DATE|REPUBLIC|UGANDA|LC1|CELL|WARD|ZONE)$/i.test(
      cleaned
    )
  ) {
    return '';
  }
  // Reject purely numeric strings
  if (/^\d+$/.test(cleaned)) return '';

  return toTitleCase(cleaned);
}

export function parseIdBackText(rawText: string): NidBackResult {
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanTextLine)
    .filter((line) => line.length > 0);

  const result: NidBackResult = { foundCount: 0 };

  const village = extractValueAfterLabel(lines, /\bVILLAGE\b/i, cleanLocationValue);
  if (village) {
    result.village = village;
    result.foundCount++;
  }

  const parish = extractValueAfterLabel(lines, /\bPARISH\b/i, cleanLocationValue);
  if (parish) {
    result.parish = parish;
    result.foundCount++;
  }

  const subCounty = extractValueAfterLabel(
    lines,
    /\bSUB[\s-]?COUNTY\b/i,
    cleanLocationValue
  );
  if (subCounty) {
    result.sub_county = subCounty;
    result.foundCount++;
  }

  const district = extractValueAfterLabel(lines, /\bDISTRICT\b/i, cleanLocationValue);
  if (district) {
    result.district_of_origin = district;
    result.foundCount++;
  }

  return result;
}
