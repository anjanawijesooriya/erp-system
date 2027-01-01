"use client";

import { useRef, useState, useTransition } from "react";
import { useToast } from "@erp/ui/toast";
import { uploadAvatarAction, removeAvatarAction } from "./actions";

export function AvatarUploader({ name, image }: { name: string; image: string }) {
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(image);
  const toast = useToast();

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);

    const formData = new FormData();
    formData.set("file", file);
    startTransition(async () => {
      const result = await uploadAvatarAction(formData);
      if (result?.error) {
        toast(result.error, "error");
        setPreview(image);
      } else {
        toast("Avatar updated.", "success");
      }
      URL.revokeObjectURL(localUrl);
      if (inputRef.current) inputRef.current.value = "";
    });
  }

  function handleRemove() {
    startTransition(async () => {
      await removeAvatarAction();
      setPreview("");
      toast("Avatar removed.", "success");
    });
  }

  return (
    <div className="flex items-center gap-3">
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => inputRef.current?.click()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {pending ? "Uploading..." : "Change photo"}
          </button>
          {preview && (
            <button
              type="button"
              disabled={pending}
              onClick={handleRemove}
              className="text-xs font-medium text-slate-500 hover:text-danger-600 disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </div>
        <p className="text-xs text-slate-400">JPG, PNG, WEBP or GIF, up to 2MB.</p>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleFileChange} className="hidden" />
    </div>
  );
}
