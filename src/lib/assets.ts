import { useEffect, useState } from 'react';
import { getBlob, putBlob } from './db';
import { uid } from './utils';

const urlCache = new Map<string, string>();

export const storeAttachment = async (file: File): Promise<{ id: string; dataUrl: string }> => {
  const id = uid();
  await putBlob(id, file);
  const dataUrl = await blobToDataUrl(file);
  urlCache.set(id, dataUrl);
  return { id, dataUrl };
};

export const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export const assetDataUrl = async (attachmentId: string): Promise<string | null> => {
  const cached = urlCache.get(attachmentId);
  if (cached) return cached;
  const blob = await getBlob(attachmentId);
  if (!blob) return null;
  const url = await blobToDataUrl(blob);
  urlCache.set(attachmentId, url);
  return url;
};

/** Loads an attachment as a data URL for display and export. */
export const useAssetUrl = (attachmentId?: string): string | undefined => {
  const [url, setUrl] = useState<string | undefined>(() =>
    attachmentId ? urlCache.get(attachmentId) : undefined,
  );
  useEffect(() => {
    if (!attachmentId) {
      setUrl(undefined);
      return;
    }
    const cached = urlCache.get(attachmentId);
    if (cached) {
      setUrl(cached);
      return;
    }
    let active = true;
    void assetDataUrl(attachmentId).then((value) => {
      if (active && value) setUrl(value);
    });
    return () => {
      active = false;
    };
  }, [attachmentId]);
  return url;
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
};
