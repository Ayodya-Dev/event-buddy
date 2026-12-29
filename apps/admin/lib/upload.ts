import { bffFetch } from "@/lib/api/bff";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_RECEIPT_TYPES = [...ALLOWED_IMAGE_TYPES, "application/pdf"];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_RECEIPT_BYTES = 25 * 1024 * 1024;

export interface UploadedImage {
  fileId: string;
  url: string;
}

export async function uploadImage(file: File, kind = "misc"): Promise<UploadedImage> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error(`Unsupported image type: ${file.type || "unknown"}. Use JPEG, PNG, or WebP.`);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image is too large (max 10 MB).");
  }

  const ticket = await bffFetch<{ assetId: string; uploadUrl: string }>("admin/files/uploads", {
    method: "POST",
    body: JSON.stringify({
      visibility: "public",
      kind,
      filename: file.name,
      contentType: file.type,
    }),
  });

  const put = await fetch(ticket.uploadUrl, {
    method: "PUT",
    headers: { "content-type": file.type },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`Upload to storage failed (${put.status}).`);
  }

  const asset = await bffFetch<{ id: string; url: string | null }>(
    `admin/files/${ticket.assetId}/confirm`,
    { method: "POST" },
  );
  return { fileId: asset.id, url: asset.url ?? "" };
}

export async function uploadReceipt(file: File): Promise<{ fileId: string }> {
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
    throw new Error("Unsupported file type. Upload a JPG, PNG, WebP image or PDF.");
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    throw new Error("Receipt file is too large (max 25 MB).");
  }

  const ticket = await bffFetch<{ assetId: string; uploadUrl: string }>("admin/files/uploads", {
    method: "POST",
    body: JSON.stringify({
      visibility: "private",
      kind: "receipt",
      filename: file.name,
      contentType: file.type,
    }),
  });

  const put = await fetch(ticket.uploadUrl, {
    method: "PUT",
    headers: { "content-type": file.type },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`Upload to storage failed (${put.status}).`);
  }

  const asset = await bffFetch<{ id: string }>(`admin/files/${ticket.assetId}/confirm`, {
    method: "POST",
  });
  return { fileId: asset.id };
}
