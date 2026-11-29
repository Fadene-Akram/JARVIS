// import { useEffect, useRef, useState } from "react";
// import { RefreshCw } from "lucide-react";
// import { verifyFace } from "../../apis";

// const MIN_SCAN_MS = 2600; // keeps the scanning animation visible even if the backend answers instantly
// const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// const LABEL = {
//   starting: "STARTING CAMERA…",
//   ready: "ALIGN YOUR FACE WITH THE FRAME",
//   scanning: "SCANNING FACE…",
//   denied: "ACCESS DENIED",
//   error: "SCAN ERROR",
// };

// const BORDER = {
//   starting: "border-cyan-500/40",
//   ready: "border-cyan-400 shadow-[0_0_40px_rgba(34,211,238,0.35)]",
//   scanning: "border-cyan-300 shadow-[0_0_50px_rgba(34,211,238,0.6)]",
//   denied: "border-red-500 shadow-[0_0_40px_rgba(239,68,68,0.5)]",
//   error: "border-amber-500 shadow-[0_0_40px_rgba(245,158,11,0.4)]",
// };

// export default function FaceScan({ onAuthorized }) {
//   const videoRef = useRef(null);
//   const busy = useRef(false);
//   const [state, setState] = useState("starting"); // starting | ready | scanning | denied | error
//   const [message, setMessage] = useState("");
//   const [attempt, setAttempt] = useState(0);

//   // camera on/off
//   useEffect(() => {
//     let stream;
//     let cancelled = false;
//     setState("starting");
//     setMessage("");

//     if (!navigator.mediaDevices?.getUserMedia) {
//       setState("error");
//       setMessage(
//         "Camera is not available (a secure https or localhost page is required).",
//       );
//       return;
//     }
//     navigator.mediaDevices
//       .getUserMedia({
//         video: {
//           facingMode: "user",
//           width: { ideal: 640 },
//           height: { ideal: 480 },
//         },
//         audio: false,
//       })
//       .then((s) => {
//         if (cancelled) return s.getTracks().forEach((t) => t.stop());
//         stream = s;
//         videoRef.current.srcObject = s;
//       })
//       .catch(() => {
//         if (cancelled) return;
//         setState("error");
//         setMessage(
//           "Camera access was blocked. Allow it in the browser and retry.",
//         );
//       });

//     return () => {
//       cancelled = true;
//       stream?.getTracks().forEach((t) => t.stop());
//     };
//   }, [attempt]);

//   // grab a frame, send it to the backend
//   const scan = async () => {
//     if (busy.current) return;
//     const video = videoRef.current;
//     if (!video?.videoWidth) return;
//     busy.current = true;
//     setState("scanning");
//     setMessage("");
//     try {
//       const canvas = document.createElement("canvas");
//       canvas.width = video.videoWidth;
//       canvas.height = video.videoHeight;
//       canvas.getContext("2d").drawImage(video, 0, 0);
//       const blob = await new Promise((r) =>
//         canvas.toBlob(r, "image/jpeg", 0.9),
//       );
//       if (!blob) throw new Error("Could not capture the camera frame");

//       const [result] = await Promise.all([
//         verifyFace(blob),
//         sleep(MIN_SCAN_MS),
//       ]);
//       if (result.authorized) {
//         onAuthorized(result.name);
//       } else {
//         setState("denied");
//         setMessage(result.error || "Face not recognized.");
//       }
//     } catch (e) {
//       setState("error");
//       setMessage(e.message || "Verification failed.");
//     } finally {
//       busy.current = false;
//     }
//   };

//   // scan automatically once the camera has been showing the user for a moment
//   useEffect(() => {
//     if (state !== "ready") return;
//     const t = setTimeout(scan, 1600);
//     return () => clearTimeout(t);
//   }, [state]);

//   const retry = () => {
//     if (videoRef.current?.srcObject) setState("ready");
//     else setAttempt((a) => a + 1);
//   };

//   const scanning = state === "scanning";
//   const failed = state === "denied" || state === "error";

//   return (
//     <div className="flex w-full max-w-md flex-col items-center gap-6">
//       <div
//         className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 bg-black transition-all duration-300 ${BORDER[state]}`}
//       >
//         <video
//           ref={videoRef}
//           autoPlay
//           playsInline
//           muted
//           onPlaying={() => setState((s) => (s === "starting" ? "ready" : s))}
//           className="h-full w-full -scale-x-100 object-cover"
//         />

//         {/* face guide */}
//         <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
//           <div
//             className={`h-[70%] w-[48%] rounded-[50%] border-2 border-dashed ${failed ? "border-red-400/60" : "border-cyan-300/60"}`}
//           />
//         </div>

//         {/* corner brackets */}
//         {[
//           "left-3 top-3 border-l-2 border-t-2",
//           "right-3 top-3 border-r-2 border-t-2",
//           "bottom-3 left-3 border-b-2 border-l-2",
//           "bottom-3 right-3 border-b-2 border-r-2",
//         ].map((c) => (
//           <span
//             key={c}
//             className={`pointer-events-none absolute h-6 w-6 ${c} ${failed ? "border-red-400" : "border-cyan-300"}`}
//           />
//         ))}

//         {/* scan line */}
//         {scanning && (
//           <>
//             <div className="pointer-events-none absolute inset-x-0 h-0.5 animate-scan-y bg-cyan-300 shadow-[0_0_18px_4px_rgba(34,211,238,0.8)] [animation-duration:1.4s]" />
//             <div className="pointer-events-none absolute inset-0 bg-cyan-400/5" />
//           </>
//         )}
//       </div>

//       <div className="text-center">
//         <p
//           className={`font-hud text-sm font-bold tracking-[0.25em] ${failed ? "text-red-400" : "text-cyan-300"} ${state === "ready" || scanning ? "animate-pulse" : ""}`}
//         >
//           {LABEL[state]}
//         </p>
//         {message && (
//           <p className="mt-2 max-w-sm text-sm text-cyan-500">{message}</p>
//         )}
//       </div>

//       {failed && (
//         <button
//           onClick={retry}
//           className="flex items-center gap-2 rounded-xl border border-cyan-400 bg-cyan-500/10 px-6 py-2.5 font-hud text-xs font-bold tracking-[0.25em] text-cyan-200 transition hover:bg-cyan-500/20"
//         >
//           <RefreshCw className="h-4 w-4" />
//           RETRY
//         </button>
//       )}
//     </div>
//   );
// }

import { useEffect, useRef, useState } from "react";
import { RefreshCw, UserPlus } from "lucide-react";
import { enrollFace, verifyFace } from "../../apis";

const MIN_SCAN_MS = 2600; // keeps the scanning animation visible even if the backend answers instantly
const ENROLL_FRAMES = 6;
const ENROLL_PROMPTS = [
  "Look straight at the camera",
  "Hold still…",
  "Turn slightly left",
  "Turn slightly right",
  "Look straight again",
  "Almost done…",
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LABEL = {
  starting: "STARTING CAMERA…",
  ready: "ALIGN YOUR FACE WITH THE FRAME",
  scanning: "SCANNING FACE…",
  enroll: "NO FACE REGISTERED",
  enrolling: "REGISTERING FACE…",
  denied: "ACCESS DENIED",
  error: "SCAN ERROR",
};

const BORDER = {
  starting: "border-cyan-500/40",
  ready: "border-cyan-400 shadow-[0_0_40px_rgba(34,211,238,0.35)]",
  scanning: "border-cyan-300 shadow-[0_0_50px_rgba(34,211,238,0.6)]",
  enroll: "border-amber-400 shadow-[0_0_40px_rgba(251,191,36,0.4)]",
  enrolling: "border-amber-300 shadow-[0_0_50px_rgba(251,191,36,0.6)]",
  denied: "border-red-500 shadow-[0_0_40px_rgba(239,68,68,0.5)]",
  error: "border-amber-500 shadow-[0_0_40px_rgba(245,158,11,0.4)]",
};

const capture = (video) =>
  new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(resolve, "image/jpeg", 0.9);
  });

export default function FaceScan({ onAuthorized }) {
  const videoRef = useRef(null);
  const busy = useRef(false);
  // starting | ready | scanning | enroll | enrolling | denied | error
  const [state, setState] = useState("starting");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  // camera on/off
  useEffect(() => {
    let stream;
    let cancelled = false;
    setState("starting");
    setMessage("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setState("error");
      setMessage(
        "Camera is not available (a secure https or localhost page is required).",
      );
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        videoRef.current.srcObject = s;
      })
      .catch(() => {
        if (cancelled) return;
        setState("error");
        setMessage(
          "Camera access was blocked. Allow it in the browser and retry.",
        );
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [attempt]);

  // send one frame to the backend for verification
  const scan = async () => {
    const video = videoRef.current;
    if (busy.current || !video?.videoWidth) return;
    busy.current = true;
    setState("scanning");
    setMessage("");
    try {
      const blob = await capture(video);
      if (!blob) throw new Error("Could not capture the camera frame");

      const [result] = await Promise.all([
        verifyFace(blob),
        sleep(MIN_SCAN_MS),
      ]);
      if (result.authorized) {
        onAuthorized(result.name);
      } else if (result.enroll_required) {
        setState("enroll");
        setMessage(
          "This account has no registered face yet. Register it now to continue.",
        );
      } else {
        setState("denied");
        setMessage(result.error || "Face not recognized.");
      }
    } catch (e) {
      setState("error");
      setMessage(e.message || "Verification failed.");
    } finally {
      busy.current = false;
    }
  };

  // register the face: several frames while the user turns the head slightly
  const enroll = async () => {
    const video = videoRef.current;
    if (busy.current || !video?.videoWidth) return;
    busy.current = true;
    setState("enrolling");
    try {
      const blobs = [];
      for (let i = 0; i < ENROLL_FRAMES; i++) {
        setMessage(ENROLL_PROMPTS[i]);
        await sleep(700);
        const blob = await capture(video);
        if (blob) blobs.push(blob);
      }
      setMessage("Saving…");
      await enrollFace(blobs);
      setState("ready"); // the normal scan starts automatically
      setMessage("Face registered. Verifying…");
    } catch (e) {
      setState("enroll");
      setMessage(e.message || "Registration failed. Try again.");
    } finally {
      busy.current = false;
    }
  };

  // scan automatically once the camera has been showing the user for a moment
  useEffect(() => {
    if (state !== "ready") return;
    const t = setTimeout(scan, 1600);
    return () => clearTimeout(t);
  }, [state]);

  const retry = () => {
    if (videoRef.current?.srcObject) setState("ready");
    else setAttempt((a) => a + 1);
  };

  const active = state === "scanning" || state === "enrolling";
  const failed = state === "denied" || state === "error";

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6">
      <div
        className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 bg-black transition-all duration-300 ${BORDER[state]}`}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onPlaying={() => setState((s) => (s === "starting" ? "ready" : s))}
          className="h-full w-full -scale-x-100 object-cover"
        />

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className={`h-[70%] w-[48%] rounded-[50%] border-2 border-dashed ${failed ? "border-red-400/60" : "border-cyan-300/60"}`}
          />
        </div>

        {[
          "left-3 top-3 border-l-2 border-t-2",
          "right-3 top-3 border-r-2 border-t-2",
          "bottom-3 left-3 border-b-2 border-l-2",
          "bottom-3 right-3 border-b-2 border-r-2",
        ].map((c) => (
          <span
            key={c}
            className={`pointer-events-none absolute h-6 w-6 ${c} ${failed ? "border-red-400" : "border-cyan-300"}`}
          />
        ))}

        {active && (
          <>
            <div className="pointer-events-none absolute inset-x-0 h-0.5 animate-scan-y bg-cyan-300 shadow-[0_0_18px_4px_rgba(34,211,238,0.8)] [animation-duration:1.4s]" />
            <div className="pointer-events-none absolute inset-0 bg-cyan-400/5" />
          </>
        )}
      </div>

      <div className="text-center">
        <p
          className={`font-hud text-sm font-bold tracking-[0.25em] ${failed ? "text-red-400" : state === "enroll" || state === "enrolling" ? "text-amber-300" : "text-cyan-300"} ${state === "ready" || active ? "animate-pulse" : ""}`}
        >
          {LABEL[state]}
        </p>
        {message && (
          <p className="mt-2 max-w-sm text-sm text-cyan-500">{message}</p>
        )}
      </div>

      {state === "enroll" && (
        <button
          onClick={enroll}
          className="flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-400/10 px-6 py-2.5 font-hud text-xs font-bold tracking-[0.25em] text-amber-200 transition hover:bg-amber-400/20"
        >
          <UserPlus className="h-4 w-4" />
          REGISTER MY FACE
        </button>
      )}

      {failed && (
        <button
          onClick={retry}
          className="flex items-center gap-2 rounded-xl border border-cyan-400 bg-cyan-500/10 px-6 py-2.5 font-hud text-xs font-bold tracking-[0.25em] text-cyan-200 transition hover:bg-cyan-500/20"
        >
          <RefreshCw className="h-4 w-4" />
          RETRY
        </button>
      )}
    </div>
  );
}
