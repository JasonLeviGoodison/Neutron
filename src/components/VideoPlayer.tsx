import React, { useEffect, useRef, useState } from "react";

interface VideoPlayerProps {
  videoBlob: Blob | null;
  onError?: (error: string) => void;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ videoBlob, onError }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoSrc, setVideoSrc] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (videoBlob && videoRef.current) {
      setIsLoading(true);
      console.log("🎬 Setting up video player with blob:", videoBlob.size, "bytes");

      // First try blob URL (should work with our CSP fix)
      try {
        const blobUrl = URL.createObjectURL(videoBlob);
        console.log("🎬 Created blob URL:", blobUrl);
        setVideoSrc(blobUrl);

        // Clean up the blob URL when component unmounts or video changes
        return () => {
          URL.revokeObjectURL(blobUrl);
        };
      } catch (e) {
        console.error("🎬 Blob URL creation failed:", e);

        // Fallback to data URL
        const reader = new FileReader();
        reader.onload = () => {
          if (reader.result) {
            console.log("🎬 Fallback to data URL, length:", (reader.result as string).length);
            setVideoSrc(reader.result as string);
          }
        };
        reader.onerror = () => {
          console.error("🎬 Data URL creation also failed");
          setIsLoading(false);
          onError?.("Failed to create video URL");
        };
        reader.readAsDataURL(videoBlob);
      }
    } else {
      setVideoSrc("");
      setIsLoading(false);
    }
  }, [videoBlob, onError]);

  const handleLoadedData = () => {
    console.log("🎬 Video loaded successfully");
    setIsLoading(false);
    if (videoRef.current) {
      console.log("🎬 Video duration:", videoRef.current.duration, "seconds");
      console.log(
        "🎬 Video dimensions:",
        videoRef.current.videoWidth,
        "x",
        videoRef.current.videoHeight
      );
    }
  };

  const handleError = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    const error = videoRef.current?.error;
    const errorMessage = error
      ? `Video error: ${error.code} - ${error.message}`
      : "Unknown video error";
    console.error("🎬 Video error:", errorMessage);
    setIsLoading(false);
    onError?.(errorMessage);
  };

  const downloadVideo = () => {
    if (videoBlob) {
      try {
        // Determine file extension based on the blob type
        const extension = videoBlob.type.includes("mp4") ? "mp4" : "webm";

        const url = URL.createObjectURL(videoBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `screen-recording-${Date.now()}.${extension}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (e) {
        console.error("🎬 Download failed:", e);
        onError?.("Failed to download video");
      }
    }
  };

  if (!videoBlob) {
    return <div className="text-gray-500">No video recorded yet</div>;
  }

  return (
    <div className="space-y-4">
      {isLoading && <div className="text-blue-500">Loading video...</div>}
      <video
        ref={videoRef}
        src={videoSrc}
        controls
        className="w-full max-w-md border rounded"
        onLoadedData={handleLoadedData}
        onError={handleError}
        preload="metadata"
        style={{ display: isLoading ? "none" : "block" }}
      >
        Your browser does not support the video tag.
      </video>

      <div className="flex gap-2">
        <button
          onClick={downloadVideo}
          disabled={!videoBlob}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
        >
          Download Video
        </button>
        <div className="text-sm text-gray-600">
          Video size: {Math.round(videoBlob.size / 1024)} KB
        </div>
      </div>
    </div>
  );
};
