import React from "react";
import ReactDOM from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { InstalledAppsProvider } from "./context/InstalledAppsContext";
import { LanguageProvider } from "./context/LanguageContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./index.css";

registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <InstalledAppsProvider>
          <LanguageProvider>
            <App />
          </LanguageProvider>
        </InstalledAppsProvider>
      </AuthProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
