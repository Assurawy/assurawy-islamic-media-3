"use client";

/**
 * Shared upload helper — prefers a direct-to-storage presigned upload
 * (required for larger files, since serverless request bodies cap out
 * around ~4.5MB) and falls back to the small-file local route when cloud
 * storage isn't configured. Used for lesson attachments/audio/video and
 * Qur'an Academy recitation uploads.
 */
export async function uploadFileToStorage(
  file: File
): Promise<{ fileName: string; fileUrl: string }> {
  const maxBytes = 50 * 1024 * 1024;
  if (file.size < 1 || file.size > maxBytes) {
    throw new Error("Choose a file smaller than 50MB.");
  }

  const presignRes = await fetch("/api/uploads/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: file.name, contentType: file.type, fileSize: file.size }),
  });

  if (presignRes.ok) {
    const { uploadUrl, uploadToken } = await presignRes.json();
    const putRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!putRes.ok) throw new Error("Upload to cloud storage failed.");
    const completeRes = await fetch("/api/uploads/complete", {\n      method: "POST",\n      headers: { "Content-Type": "application/json" },\n      body: JSON.stringify({ uploadToken }),\n    });\n    const completeData = await completeRes.json().catch(() => ({}));\n    if (!completeRes.ok) throw new Error(completeData.error || "Uploaded file failed server verification.");\n    return { fileName: file.name, fileUrl: completeData.fileUrl };
  }

  if (presignRes.status === 501) {
    if (file.size > 50 * 1024 * 1024) {
      throw new Error(
        "This file is over 50MB and cloud storage isn't configured yet. Set the S3_* environment variables (see .env.example) to enable large uploads."
      );
    }
    const form = new FormData();
    form.append("file", file);
    const uploadRes = await fetch("/api/uploads", { method: "POST", body: form });
    const uploadData = await uploadRes.json().catch(() => ({}));
    if (!uploadRes.ok) throw new Error(uploadData.error || "Upload failed.");
    return { fileName: uploadData.fileName, fileUrl: uploadData.fileUrl };
  }

  const errData = await presignRes.json().catch(() => ({}));
  throw new Error(errData.error || "Upload failed.");
}
