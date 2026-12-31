import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: "",
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected application error",
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Application ErrorBoundary caught:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendlyMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          const lower = parsed.error.toLowerCase();
          if (
            lower.includes("unavailable") ||
            lower.includes("the client is offline") ||
            lower.includes("could not reach cloud firestore backend")
          ) {
            friendlyMessage =
              "इंटरनेट या सर्वर कनेक्शन अस्थायी रूप से उपलब्ध नहीं है। कृपया नेटवर्क जांचकर पुनः प्रयास करें।";
          } else {
            friendlyMessage = `${parsed.operationType || "operation"} (${parsed.path || "unknown"}): ${parsed.error}`;
          }
        }
      } catch {
        // Non-JSON error message
      }

      return (
        <div className="min-h-screen bg-[#0b1120] text-[#e8edf7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#151f33] border border-[#2b3953] rounded-2xl p-8 text-center">
            <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <h2 className="text-xl font-bold mb-2">कुछ तकनीकी त्रुटि हुई</h2>
            <p className="text-sm text-[#91a2bf] mb-6 break-words">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3478f6] hover:bg-[#2563d9] text-white text-sm font-semibold transition-colors"
            >
              <RefreshCw size={16} />
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
