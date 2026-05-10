import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  import("virtual:pwa-register").then(({ registerSW }) => {
    const updateSW = registerSW({
      onNeedRefresh() {
        const event = new CustomEvent("sw-update-available", { detail: { updateSW } });
        window.dispatchEvent(event);
      },
      onOfflineReady() {},
    });
  });
}
