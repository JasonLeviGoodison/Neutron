import { useState } from "react";
import { useMutationRequest } from "../requests/renderer/useAuthenticatedRequests";
import { GetVideoUploadUrlRequest, GetVideoUploadUrlResponse } from "../requests/types";
import { RequestType } from "../requests/api-types";

interface UploadVideoParams {
  file: Blob;
  filename: string;
  contentType: string;
}

interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export default function useVideoUpload() {
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const getUploadUrlMutation = useMutationRequest({
    requestType: RequestType.GetVideoUploadUrl,
  });

  const uploadVideo = async ({
    file,
    filename,
    contentType,
  }: UploadVideoParams): Promise<string> => {
    try {
      setIsUploading(true);
      setUploadProgress({ loaded: 0, total: file.size, percentage: 0 });

      // Step 1: Get signed URL
      const uploadUrlResponse = await new Promise<GetVideoUploadUrlResponse>((resolve, reject) => {
        getUploadUrlMutation.mutate({ filename, contentType } as GetVideoUploadUrlRequest, {
          onSuccess: resolve,
          onError: reject,
        });
      });

      // Step 2: Upload to S3
      return new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener("progress", (event) => {
          if (event.lengthComputable) {
            const progress = {
              loaded: event.loaded,
              total: event.total,
              percentage: Math.round((event.loaded / event.total) * 100),
            };
            setUploadProgress(progress);
          }
        });

        xhr.onload = () => {
          if (xhr.status === 200 || xhr.status === 204) {
            setUploadProgress(null);
            setIsUploading(false);
            resolve(uploadUrlResponse.signedUrl);
          } else {
            setUploadProgress(null);
            setIsUploading(false);
            reject(new Error(`Upload failed with status: ${xhr.status}`));
          }
        };

        xhr.onerror = () => {
          setUploadProgress(null);
          setIsUploading(false);
          reject(new Error("Upload failed"));
        };

        xhr.open("PUT", uploadUrlResponse.signedUrl);
        xhr.setRequestHeader("Content-Type", contentType);
        xhr.send(file);
      });
    } catch (error) {
      setUploadProgress(null);
      setIsUploading(false);
      throw error;
    }
  };

  const cancelUpload = () => {
    setIsUploading(false);
    setUploadProgress(null);
  };

  return {
    uploadVideo,
    isUploading,
    uploadProgress,
    cancelUpload,
    isGettingUploadUrl: getUploadUrlMutation.isPending,
  };
}
