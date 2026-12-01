import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { Toaster } from "sonner";
import App from "./App";
import "./styles.css";
import "./pwa";

function ResponsiveToaster() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)").matches : true
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (event) => setIsDesktop(event.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <Toaster
      richColors
      position={isDesktop ? "bottom-center" : "top-center"}
      visibleToasts={3}
      toastOptions={{
        classNames: {
          toast: "splix-toast",
          success: "splix-toast splix-toast-success",
          error: "splix-toast splix-toast-error"
        },
        duration: 2600
      }}
    />
  );
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <ResponsiveToaster />
      <Analytics />
    </BrowserRouter>
  </React.StrictMode>
);
