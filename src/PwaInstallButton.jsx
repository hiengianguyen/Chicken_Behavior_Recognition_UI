import { useEffect, useState } from "react";

export default function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handleInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const clearInstallPrompt = () => setInstallPrompt(null);

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", clearInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", clearInstallPrompt);
    };
  }, []);

  const installApp = async () => {
    if (!installPrompt) return;

    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
    } catch (error) {
      console.error("Could not prompt to install the app", error);
    } finally {
      setInstallPrompt(null);
    }
  };

  if (!installPrompt) return null;

  return (
    <button
      type="button"
      onClick={installApp}
      className="fixed bottom-4 right-4 z-[60] rounded-xl border border-emerald-300/30 bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-xl transition hover:bg-emerald-400"
    >
      Cài ứng dụng
    </button>
  );
}
