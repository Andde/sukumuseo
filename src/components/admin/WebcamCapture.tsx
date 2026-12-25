"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Takes a still photo with a webcam (getUserMedia) and hands it back as a
// JPEG File, so the upload form can treat it exactly like a chosen file.
// getUserMedia works only over HTTPS or on localhost.
export default function WebcamCapture({
  onCapture,
  onClose,
}: {
  onCapture: (file: File) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      setReady(false);
      setError(null);
      stop();
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "Selain ei salli kameran käyttöä tällä sivulla (vaatii HTTPS-yhteyden).",
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
            width: { ideal: 3840 },
            height: { ideal: 2160 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        // Device labels are available only after permission is granted.
        const all = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) {
          setDevices(all.filter((d) => d.kind === "videoinput"));
          setReady(true);
        }
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : "";
        setError(
          name === "NotAllowedError"
            ? "Kameran käyttö estettiin. Salli kamera selaimen osoiterivin kuvakkeesta."
            : name === "NotFoundError"
              ? "Kameraa ei löytynyt."
              : name === "NotReadableError"
                ? "Kamera on toisen ohjelman käytössä."
                : `Kameraa ei voitu avata: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    start();
    return () => {
      cancelled = true;
      stop();
    };
  }, [deviceId, stop]);

  function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Kuvan tallennus epäonnistui.");
          return;
        }
        const stamp = new Date()
          .toISOString()
          .replace(/[:T]/g, "-")
          .slice(0, 19);
        stop();
        onCapture(
          new File([blob], `kamera-${stamp}.jpg`, { type: "image/jpeg" }),
        );
      },
      "image/jpeg",
      0.92,
    );
  }

  return (
    <div className="grid gap-2 rounded-md border border-[color:var(--border)] p-3">
      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : (
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full max-h-[60vh] rounded bg-black object-contain"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {devices.length > 1 && (
          <select
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
            className="px-2 py-1 rounded-md border border-[color:var(--border)] bg-[color:var(--card)] text-sm"
          >
            <option value="">Oletuskamera</option>
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Kamera ${i + 1}`}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={capture}
          disabled={!ready}
          className="px-3 py-1.5 rounded-md bg-[color:var(--accent)] text-white text-sm font-medium disabled:opacity-60"
        >
          Ota kuva
        </button>
        <button
          type="button"
          onClick={() => {
            stop();
            onClose();
          }}
          className="px-3 py-1.5 rounded-md border border-[color:var(--border)] text-sm"
        >
          Peruuta
        </button>
      </div>
    </div>
  );
}
