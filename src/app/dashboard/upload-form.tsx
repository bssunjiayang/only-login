"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type UploadResponse = {
  storedName?: string;
  message?: string;
};

export default function UploadForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsUploading(true);

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData
    });
    const body = (await response.json().catch(() => ({}))) as UploadResponse;

    setIsUploading(false);

    if (!response.ok || !body.storedName) {
      setError(body.message ?? "上传失败，请重试。");
      return;
    }

    router.push(`/dashboard/edit?file=${encodeURIComponent(body.storedName)}`);
  }

  return (
    <form className="upload-form" onSubmit={handleSubmit}>
      <label className="upload-drop">
        <span>选择图片或 PDF</span>
        <strong>支持 JPG、PNG、WEBP、GIF 和 PDF</strong>
        <input
          name="file"
          type="file"
          accept="image/*,application/pdf"
          required
        />
      </label>
      <button className="primary-button upload-button" disabled={isUploading} type="submit">
        {isUploading ? "上传中..." : "上传并编辑"}
      </button>
      <p className="error-text" role="status">
        {error}
      </p>
    </form>
  );
}
