'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, AlertTriangle, CheckCircle2 } from 'lucide-react';

export type AiEventType =
  | 'NO_FACE_DETECTED'
  | 'MULTIPLE_FACES_DETECTED'
  | 'LOOKING_AWAY'
  | 'CAMERA_INTERRUPTED';

interface ProctorCameraProps {
  stream: MediaStream | null;
  active: boolean;
  onAnomaly: (eventType: AiEventType, details: string) => void;
}

export function ProctorCamera({ stream, active, onAnomaly }: ProctorCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [statusText, setStatusText] = useState('Initializing AI...');
  const [statusLevel, setStatusLevel] = useState<'ok' | 'warn' | 'alert'>('ok');

  // Attach webcam MediaStream
  useEffect(() => {
    const video = videoRef.current;
    if (video && stream) {
      video.srcObject = stream;
    }
  }, [stream]);

  // Load lightweight face-api models from /public/models
  useEffect(() => {
    let cancelled = false;
    async function loadModels() {
      try {
        const faceapi = await import('@vladmandic/face-api');
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models'),
        ]);
        if (!cancelled) {
          setModelsReady(true);
          setStatusText('Proctoring Active');
          setStatusLevel('ok');
        }
      } catch (err) {
        console.error('[ProctorCamera] Failed to load AI models:', err);
        if (!cancelled) {
          setStatusText('Camera Active');
          setStatusLevel('ok');
        }
      }
    }
    loadModels();
    return () => {
      cancelled = true;
    };
  }, []);

  // Periodic AI face & head-pose monitoring
  useEffect(() => {
    if (!active || !modelsReady || !stream) return;

    let timer: ReturnType<typeof setInterval> | null = null;
    let faceapiModule: typeof import('@vladmandic/face-api') | null = null;

    const runCheck = async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack || videoTrack.readyState === 'ended' || !videoTrack.enabled) {
        setStatusText('Camera Interrupted');
        setStatusLevel('alert');
        onAnomaly('CAMERA_INTERRUPTED', 'Webcam video track ended or was disabled.');
        return;
      }

      try {
        if (!faceapiModule) {
          faceapiModule = await import('@vladmandic/face-api');
        }

        const detections = await faceapiModule
          .detectAllFaces(
            video,
            new faceapiModule.TinyFaceDetectorOptions({
              inputSize: 224,
              scoreThreshold: 0.45,
            })
          )
          .withFaceLandmarks(true);

        if (detections.length === 0) {
          setStatusText('No Face Detected');
          setStatusLevel('alert');
          onAnomaly('NO_FACE_DETECTED', 'Candidate face not visible in webcam frame.');
          return;
        }

        if (detections.length > 1) {
          setStatusText(`${detections.length} Faces Detected`);
          setStatusLevel('alert');
          onAnomaly(
            'MULTIPLE_FACES_DETECTED',
            `${detections.length} faces detected simultaneously in webcam frame.`
          );
          return;
        }

        // Single face: estimate yaw/pitch head pose using 68-point landmarks
        const landmarks = detections[0].landmarks;
        const leftEye = landmarks.getLeftEye();
        const rightEye = landmarks.getRightEye();
        const nose = landmarks.getNose();

        const avg = (pts: { x: number; y: number }[]) => ({
          x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
          y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
        });

        const leftCenter = avg(leftEye);
        const rightCenter = avg(rightEye);
        const noseTip = nose[3] || avg(nose);

        const eyeMidX = (leftCenter.x + rightCenter.x) / 2;
        const eyeDist = Math.max(1, Math.hypot(rightCenter.x - leftCenter.x, rightCenter.y - leftCenter.y));
        const yawRatio = Math.abs(noseTip.x - eyeMidX) / eyeDist;

        if (yawRatio > 0.38) {
          setStatusText('Looking Away');
          setStatusLevel('warn');
          onAnomaly(
            'LOOKING_AWAY',
            `Head pose deviation detected (yaw ratio ${yawRatio.toFixed(2)}).`
          );
          return;
        }

        setStatusText('Proctoring Active');
        setStatusLevel('ok');
      } catch {
        // Ignore transient frame read errors
      }
    };

    timer = setInterval(runCheck, 2500);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [active, modelsReady, stream, onAnomaly]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="relative aspect-video w-full bg-slate-900">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full object-cover -scale-x-100"
        />
        <div
          className={`absolute bottom-2 left-2 right-2 flex items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-medium backdrop-blur-xs ${
            statusLevel === 'ok'
              ? 'bg-slate-900/75 text-emerald-300'
              : statusLevel === 'warn'
                ? 'bg-amber-950/85 text-amber-200'
                : 'bg-red-950/90 text-red-200'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            {statusLevel === 'ok' ? (
              <CheckCircle2 className="h-3 w-3 shrink-0" />
            ) : (
              <AlertTriangle className="h-3 w-3 shrink-0" />
            )}
            {statusText}
          </span>
          <Camera className="h-3 w-3 shrink-0 opacity-80" />
        </div>
      </div>
    </div>
  );
}
