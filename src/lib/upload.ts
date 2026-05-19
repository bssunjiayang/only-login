import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

export const UPLOAD_DIR = path.join(process.cwd(), "upload");

const ALLOWED_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
  ["application/pdf", ".pdf"]
]);

export function isAllowedUploadType(type: string) {
  return ALLOWED_TYPES.has(type);
}

export function getUploadContentType(filename: string) {
  const extension = path.extname(filename).toLowerCase();

  if (extension === ".pdf") return "application/pdf";
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  if (extension === ".gif") return "image/gif";
  return "image/jpeg";
}

export function createStoredFilename(originalName: string, mimeType: string) {
  const parsed = path.parse(originalName);
  const safeBaseName =
    parsed.name
      .normalize("NFKD")
      .replace(/[^\w.-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 80) || "upload";
  const extension = ALLOWED_TYPES.get(mimeType) ?? parsed.ext.toLowerCase();

  return `${safeBaseName}_${Date.now()}${extension}`;
}

export async function saveUploadFile(file: File) {
  if (!isAllowedUploadType(file.type)) {
    throw new Error("只支持图片或 PDF 文件。");
  }

  await mkdir(UPLOAD_DIR, { recursive: true });

  const storedName = createStoredFilename(file.name, file.type);
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, storedName), bytes);

  return {
    originalName: file.name,
    storedName,
    size: file.size,
    type: file.type
  };
}

export async function readUploadFile(filename: string) {
  const safeName = path.basename(filename);
  return readFile(path.join(UPLOAD_DIR, safeName));
}
