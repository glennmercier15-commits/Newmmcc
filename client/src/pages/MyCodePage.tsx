import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Copy, Check, ShieldCheck, AlertTriangle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function MyCodePage() {
  const { user, isLoading } = useAuth();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const copyCode = () => {
    if (!user?.loginCode) return;
    navigator.clipboard.writeText(user.loginCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Login code copied!" });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#ffdc66]" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="mx-auto max-w-sm space-y-6 py-10">
        <div className="space-y-2 text-center">
          <div className="gui-badge-coin gui-badge-coin-gold mx-auto h-14 w-14">
            <ShieldCheck className="h-7 w-7 text-[#232931]" />
          </div>
          <h1 className="gui-canvas-title text-2xl">Your Login Code</h1>
          <p className="gui-canvas-subtitle text-xs">This is the only way to sign into your account</p>
        </div>

        <div className="gui-panel space-y-5 p-6">
          <div className="gui-panel-gold space-y-3 p-5 text-center shadow-none">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#54400a]">Login Code</p>
            <p
              className="cursor-text select-all font-mono text-2xl font-black tracking-[0.25em] text-[#232931]"
              data-testid="text-login-code"
            >
              {user?.loginCode ?? "—"}
            </p>
            <button
              onClick={copyCode}
              className="gui-btn gui-btn-white mx-auto px-3.5 py-1.5 text-xs"
              data-testid="btn-copy-login-code"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy code"}
            </button>
          </div>

          <div className="gui-alert gui-alert-warning flex items-start gap-2.5 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-0.5">
              <p className="text-xs font-extrabold">Keep this code safe!</p>
              <p className="text-[11px] font-semibold leading-relaxed">
                This is the <span className="font-extrabold">only way</span> to log in. There is no password reset. Losing this code means losing access permanently.
              </p>
            </div>
          </div>

          <p className="text-center text-[11px] font-semibold leading-relaxed text-[#64748b]">
            Save it in a password manager, screenshot it, or write it down somewhere safe.
          </p>
        </div>
      </div>
    </div>
  );
}
