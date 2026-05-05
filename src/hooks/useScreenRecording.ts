import { useState, useRef, useCallback } from "react";
import { ClickEvent, ClickTrackingData } from "../types/click-tracking";

export const useScreenRecording = () => {
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordedVideo, setRecordedVideo] = useState<Blob | null>(null);
  const [recordingTimeLeft, setRecordingTimeLeft] = useState<number>(30);
  const [hasAudio, setHasAudio] = useState<boolean>(false);
  const [clickTrackingData, setClickTrackingData] = useState<ClickTrackingData | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const clickEventsRef = useRef<ClickEvent[]>([]);
  const recordingStartTimeRef = useRef<number>(0);

  const startClickMonitoring = useCallback(async () => {
    try {
      console.log("📍 Starting click monitoring via IPC...");

      // Remove all existing click event listeners first
      window.electronAPI.removeClickEventListeners();

      // Reset click events and start time
      clickEventsRef.current = [];
      recordingStartTimeRef.current = Date.now();

      // Set up click event listener - only capture mouseup events (completed clicks)
      const handleClickEvent = (clickEvent: ClickEvent) => {
        // Only capture mouseup events to avoid duplicates (each click generates mousedown + mouseup)
        if (clickEvent.type === "mouseup") {
          clickEvent.type = "click"; // HACKY, JUST FOR NOW
          clickEventsRef.current.push(clickEvent);
          console.log(
            `📍 Click captured: ${clickEvent.button} at (${clickEvent.x}, ${clickEvent.y})`
          );
        }
      };

      // Register the new click event listener
      window.electronAPI.onClickEvent(handleClickEvent);

      // Start click monitoring via IPC
      const result = await window.electronAPI.startClickMonitoring();
      if (result.success) {
        console.log("📍 Click monitoring started successfully via IPC");
      } else {
        console.error("📍 Failed to start click monitoring:", result.error);
        throw new Error(result.error || "Failed to start click monitoring");
      }
    } catch (error) {
      console.error("📍 Failed to start click monitoring:", error);
      throw error;
    }
  }, []);

  const stopClickMonitoring = useCallback(async () => {
    try {
      console.log("📍 Stopping click monitoring via IPC...");

      // Stop click monitoring via IPC
      await window.electronAPI.stopClickMonitoring();

      // Remove all click event listeners
      window.electronAPI.removeClickEventListeners();

      // Remove the last click (the clicking stop record button)
      const clickEventsFinal = clickEventsRef.current.slice(0, -1);
      const recordingDuration = Date.now() - recordingStartTimeRef.current;
      const trackingData: ClickTrackingData = {
        events: [...clickEventsFinal],
        recordingDuration,
        screenDimensions: {
          width: window.screen.width,
          height: window.screen.height,
        },
      };

      setClickTrackingData(trackingData);
      console.log(`📍 Click monitoring stopped. Captured ${clickEventsRef.current.length} events`);
    } catch (error) {
      console.error("📍 Error stopping click monitoring:", error);
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }

      // Stop click monitoring when video stops
      void stopClickMonitoring();
    }
  }, [isRecording, stopClickMonitoring]);

  const startRecording = useCallback(
    async (selectedScreen?: { id: string; name: string; thumbnail: string }) => {
      try {
        let screenSource;

        if (selectedScreen) {
          // Use the selected screen
          screenSource = selectedScreen;
        } else {
          // Get screen sources using Electron's desktopCapturer
          const sources = await window.electronAPI.getScreenSources();

          if (sources.length === 0) {
            throw new Error("No screen sources available");
          }

          // Use the first available screen source
          screenSource = sources[0];
        }

        console.log("📹 Getting desktop video stream...");

        // Get desktop video stream (no audio to avoid conflicts)
        const videoConstraints = {
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: "desktop",
              chromeMediaSourceId: screenSource.id,
              maxFrameRate: 30, // Limit framerate for efficiency and smaller file sizes
            },
          } as any,
        };

        const videoStream = await navigator.mediaDevices.getUserMedia(videoConstraints);

        console.log("📹 Getting microphone audio stream...");

        // Get microphone audio stream separately
        let audioStream: MediaStream | null = null;
        try {
          audioStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              sampleRate: 16000, // High quality audio for AI models
            },
            video: false,
          });
          console.log("📹 Microphone audio captured successfully");
        } catch (audioError) {
          console.warn("📹 Failed to capture microphone audio:", audioError);
          console.log("📹 Proceeding with video-only recording");
        }

        // Combine video and audio tracks into a single stream
        const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
        if (audioStream) {
          combinedTracks.push(...audioStream.getAudioTracks());
        }

        const stream = new MediaStream(combinedTracks);

        // Debug the combined stream
        console.log("📹 Combined stream created:", stream);
        console.log("📹 Video tracks:", stream.getVideoTracks().length);
        console.log("📹 Audio tracks:", stream.getAudioTracks().length);

        stream.getVideoTracks().forEach((track, index) => {
          console.log(
            `📹 Video track ${index}:`,
            track.label,
            "enabled:",
            track.enabled,
            "ready state:",
            track.readyState
          );
        });

        stream.getAudioTracks().forEach((track, index) => {
          console.log(
            `🎤 Audio track ${index}:`,
            track.label,
            "enabled:",
            track.enabled,
            "ready state:",
            track.readyState
          );
        });

        const audioEnabled = stream.getAudioTracks().length > 0;
        setHasAudio(audioEnabled);

        if (audioEnabled) {
          console.log("✅ Recording will include microphone audio");
        } else {
          console.log("⚠️ Recording will be video-only (no microphone access)");
        }

        // Check format support and use the best available
        let options: MediaRecorderOptions = {
          videoBitsPerSecond: 2500000, // 2.5 Mbps for good quality with smaller file size
          audioBitsPerSecond: 128000, // 128 kbps for high quality audio (good for AI models)
        };

        // Try formats in order of preference
        const preferredFormats = [
          "video/mp4; codecs=h264",
          "video/mp4",
          "video/webm; codecs=vp9",
          "video/webm; codecs=vp8",
          "video/webm",
        ];

        let selectedFormat = "";
        for (const format of preferredFormats) {
          if (MediaRecorder.isTypeSupported(format)) {
            console.log(`📹 Selected supported format: ${format}`);
            selectedFormat = format;
            options.mimeType = format;
            break;
          } else {
            console.log(`📹 Format not supported: ${format}`);
          }
        }

        if (!selectedFormat) {
          console.log("📹 No preferred formats supported, using default");
        }

        const mediaRecorder = new MediaRecorder(stream, options);

        console.log("📹 MediaRecorder created with mimeType:", mediaRecorder.mimeType);

        // Start click monitoring alongside video recording
        await startClickMonitoring();

        const chunks: Blob[] = [];

        mediaRecorder.ondataavailable = (event) => {
          console.log("📹 Data available:", event.data.size, "bytes");
          if (event.data.size > 0) {
            chunks.push(event.data);
          }
        };

        mediaRecorder.onstop = () => {
          console.log(
            "📹 Recording stopped, chunks:",
            chunks.length,
            "Total size:",
            chunks.reduce((size, chunk) => size + chunk.size, 0),
            "bytes"
          );
          // Use the actual MIME type that was used for recording
          const finalMimeType = mediaRecorder.mimeType || selectedFormat || "video/webm";
          const videoBlob = new Blob(chunks, { type: finalMimeType });
          console.log("📹 Created video blob:", videoBlob.size, "bytes, type:", videoBlob.type);

          // Log if audio was included in the final recording
          if (stream.getAudioTracks().length > 0) {
            console.log("🎤 Recording includes microphone audio");
          }

          setRecordedVideo(videoBlob);

          // Stop all tracks from both original streams
          videoStream.getTracks().forEach((track) => track.stop());
          if (audioStream) {
            audioStream.getTracks().forEach((track) => track.stop());
          }
          // Also stop combined stream tracks as backup
          stream.getTracks().forEach((track) => track.stop());
        };

        mediaRecorderRef.current = mediaRecorder;
        // Start recording with timeslice to ensure data is captured
        mediaRecorder.start(1000); // Capture data every 1 second
        console.log("📹 MediaRecorder started with state:", mediaRecorder.state);
        setIsRecording(true);
        setRecordingTimeLeft(30);

        // Start countdown timer
        recordingTimerRef.current = setInterval(() => {
          setRecordingTimeLeft((prev) => {
            if (prev <= 1) {
              stopRecording();
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } catch (error) {
        console.error("Error starting screen recording:", error);
        throw new Error(
          "Failed to start screen recording. Please ensure you grant screen recording permissions."
        );
      }
    },
    [stopRecording, startClickMonitoring]
  );

  const clearRecording = useCallback(() => {
    setRecordedVideo(null);
    setRecordingTimeLeft(30);
    setHasAudio(false);
    setClickTrackingData(null);

    // Ensure click monitoring is stopped and cleaned up
    void window.electronAPI.stopClickMonitoring();
    window.electronAPI.removeClickEventListeners();
    clickEventsRef.current = [];
  }, []);

  const downloadRecording = useCallback(() => {
    if (!recordedVideo) return;

    // Determine file extension based on the blob type
    const extension = recordedVideo.type.includes("mp4") ? "mp4" : "webm";

    const url = URL.createObjectURL(recordedVideo);
    const a = document.createElement("a");
    a.href = url;
    a.download = `screen-recording-${Date.now()}.${extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    console.log("📹 Download triggered for video:", recordedVideo.size, "bytes");
  }, [recordedVideo]);

  return {
    isRecording,
    recordedVideo,
    recordingTimeLeft,
    hasAudio,
    clickTrackingData,
    startRecording,
    stopRecording,
    clearRecording,
    downloadRecording,
  };
};
