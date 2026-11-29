// import { useEffect, useState } from "react";
// import { AnimatePresence, motion } from "framer-motion";
// import { Cpu } from "lucide-react";
// import { getToken } from "../../apis";
// import AccessGranted from "./AccessGranted";
// import BootSequence from "./BootSequence";
// import FaceScan from "./FaceScan";
// import LoginPanel from "./LoginPanel";

// // boot -> login -> camera -> granted -> app
// const STEPS = [
//   { stage: "login", label: "CREDENTIALS" },
//   { stage: "camera", label: "FACE SCAN" },
//   { stage: "granted", label: "ACCESS" },
// ];

// export default function AuthGate({ children }) {
//   const [stage, setStage] = useState("boot");
//   const [name, setName] = useState("");

//   // a rejected token (expired / deleted) sends the user back to the login screen
//   useEffect(() => {
//     const back = () => setStage("login");
//     window.addEventListener("jarvis:unauthorized", back);
//     return () => window.removeEventListener("jarvis:unauthorized", back);
//   }, []);

//   if (stage === "app") {
//     return (
//       <motion.div
//         className="h-full"
//         initial={{ opacity: 0 }}
//         animate={{ opacity: 1 }}
//         transition={{ duration: 0.7 }}
//       >
//         {children}
//       </motion.div>
//     );
//   }

//   const current = STEPS.findIndex((s) => s.stage === stage);

//   return (
//     <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,#001a1a_0%,#000_70%)] p-6 text-cyan-50">
//       <div className="hud-grid absolute inset-0 animate-grid" />
//       <div className="pointer-events-none absolute inset-x-0 h-px animate-scan-y bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent" />
//       <div className="pointer-events-none absolute left-[15%] top-[20%] h-72 w-72 rounded-full bg-cyan-500/10 blur-[60px]" />
//       <div className="pointer-events-none absolute bottom-[15%] right-[15%] h-96 w-96 rounded-full bg-blue-500/10 blur-[60px]" />

//       <div className="relative z-10 flex w-full flex-col items-center gap-8">
//         {stage !== "boot" && (
//           <div className="flex flex-col items-center gap-4">
//             <div className="flex items-center gap-3">
//               <Cpu className="h-8 w-8 text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
//               <h1 className="bg-gradient-to-r from-cyan-300 to-sky-400 bg-clip-text font-hud text-2xl font-black uppercase tracking-[0.2em] text-transparent">
//                 J.A.R.V.I.S.
//               </h1>
//             </div>
//             <ol className="flex items-center gap-3 font-hud text-[10px] font-bold tracking-[0.2em]">
//               {STEPS.map((s, i) => (
//                 <li key={s.stage} className="flex items-center gap-3">
//                   <span
//                     className={
//                       i < current
//                         ? "text-emerald-400"
//                         : i === current
//                           ? "text-cyan-200"
//                           : "text-cyan-800"
//                     }
//                   >
//                     0{i + 1} {s.label}
//                   </span>
//                   {i < STEPS.length - 1 && (
//                     <span className="h-px w-6 bg-cyan-800" />
//                   )}
//                 </li>
//               ))}
//             </ol>
//           </div>
//         )}

//         <AnimatePresence mode="wait">
//           <motion.div
//             key={stage}
//             initial={{ opacity: 0, y: 12 }}
//             animate={{ opacity: 1, y: 0 }}
//             exit={{ opacity: 0, y: -12 }}
//             transition={{ duration: 0.35 }}
//             className="flex w-full justify-center"
//           >
//             {stage === "boot" && (
//               <BootSequence
//                 onDone={() => setStage(getToken() ? "camera" : "login")}
//               />
//             )}
//             {stage === "login" && (
//               <LoginPanel
//                 onSuccess={(u) => {
//                   setName(u);
//                   setStage("camera");
//                 }}
//               />
//             )}
//             {stage === "camera" && (
//               <FaceScan
//                 onAuthorized={(n) => {
//                   if (n) setName(n);
//                   setStage("granted");
//                 }}
//               />
//             )}
//             {stage === "granted" && (
//               <AccessGranted name={name} onDone={() => setStage("app")} />
//             )}
//           </motion.div>
//         </AnimatePresence>
//       </div>
//     </div>
//   );
// }
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Cpu } from "lucide-react";
import { getToken } from "../../apis";
import AccessGranted from "./AccessGranted";
import BootSequence from "./BootSequence";
import FaceScan from "./FaceScan";
import LoginPanel from "./LoginPanel";

// boot -> login -> camera -> granted -> app
const STEPS = [
  { stage: "login", label: "CREDENTIALS" },
  { stage: "camera", label: "FACE SCAN" },
  { stage: "granted", label: "ACCESS" },
];

export default function AuthGate({ children }) {
  const [stage, setStage] = useState("boot");
  const [name, setName] = useState("");

  // a rejected token (expired / deleted) sends the user back to the login screen
  useEffect(() => {
    const toLogin = () => setStage("login");
    const toCamera = () => setStage("camera"); // token ok, but the face check is missing or expired
    window.addEventListener("jarvis:unauthorized", toLogin);
    window.addEventListener("jarvis:face-required", toCamera);
    return () => {
      window.removeEventListener("jarvis:unauthorized", toLogin);
      window.removeEventListener("jarvis:face-required", toCamera);
    };
  }, []);

  if (stage === "app") {
    return (
      <motion.div
        className="h-full"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7 }}
      >
        {children}
      </motion.div>
    );
  }

  const current = STEPS.findIndex((s) => s.stage === stage);

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,#001a1a_0%,#000_70%)] p-6 text-cyan-50">
      <div className="hud-grid absolute inset-0 animate-grid" />
      <div className="pointer-events-none absolute inset-x-0 h-px animate-scan-y bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent" />
      <div className="pointer-events-none absolute left-[15%] top-[20%] h-72 w-72 rounded-full bg-cyan-500/10 blur-[60px]" />
      <div className="pointer-events-none absolute bottom-[15%] right-[15%] h-96 w-96 rounded-full bg-blue-500/10 blur-[60px]" />

      <div className="relative z-10 flex w-full flex-col items-center gap-8">
        {stage !== "boot" && (
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-center gap-3">
              <Cpu className="h-8 w-8 text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
              <h1 className="bg-gradient-to-r from-cyan-300 to-sky-400 bg-clip-text font-hud text-2xl font-black uppercase tracking-[0.2em] text-transparent">
                J.A.R.V.I.S.
              </h1>
            </div>
            <ol className="flex items-center gap-3 font-hud text-[10px] font-bold tracking-[0.2em]">
              {STEPS.map((s, i) => (
                <li key={s.stage} className="flex items-center gap-3">
                  <span
                    className={
                      i < current
                        ? "text-emerald-400"
                        : i === current
                          ? "text-cyan-200"
                          : "text-cyan-800"
                    }
                  >
                    0{i + 1} {s.label}
                  </span>
                  {i < STEPS.length - 1 && (
                    <span className="h-px w-6 bg-cyan-800" />
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={stage}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35 }}
            className="flex w-full justify-center"
          >
            {stage === "boot" && (
              <BootSequence
                onDone={() => setStage(getToken() ? "camera" : "login")}
              />
            )}
            {stage === "login" && (
              <LoginPanel
                onSuccess={(u) => {
                  setName(u);
                  setStage("camera");
                }}
              />
            )}
            {stage === "camera" && (
              <FaceScan
                onAuthorized={(n) => {
                  if (n) setName(n);
                  setStage("granted");
                }}
              />
            )}
            {stage === "granted" && (
              <AccessGranted name={name} onDone={() => setStage("app")} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
