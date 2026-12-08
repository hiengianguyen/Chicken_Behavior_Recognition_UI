import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import PwaInstallButton from "./PwaInstallButton.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <>
      <App />
      <PwaInstallButton />
    </>
  </React.StrictMode>
);

const shouldRegisterServiceWorker = import.meta.env.PROD
  || (import.meta.env.DEV && import.meta.env.VITE_MOBILE_PWA === "true");

if (shouldRegisterServiceWorker && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.error("Could not register the app service worker", error);
    });
  });
}
