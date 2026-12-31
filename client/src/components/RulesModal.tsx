import { useState } from "react";
import { X, ShieldAlert } from "lucide-react";

export const RULES = [
  {
    title: "NO SHARING OF ACCOUNT",
    body: "3 DIFFERENT IPs LOGGED IN WILL RESULT IN AN IMMEDIATE TERMINATION. Your account is for your use only.",
  },
  {
    title: "DON'T FAKE OWNING A CHANNEL",
    body: "Do not submit a Telegram channel that is not yours. Fraud will result in permanent termination.",
  },
  {
    title: "ALWAYS UPDATE YOUR TELEGRAM NAME",
    body: "If you change your Telegram username, update it in your account Settings immediately.",
  },
  {
    title: "DON'T TEXT ADMIN TO CHECK YOUR ORDER",
    body: "Orders are delivered within 4 hours. Do not contact admin to check your order status.",
  },
];

export function RulesButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-sm font-bold text-primary hover:text-primary/80 transition-colors uppercase tracking-wider"
      >
        Rules
      </button>
      {open && <RulesModal onClose={() => setOpen(false)} />}
    </>
  );
}

export function RulesLink({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="text-primary underline underline-offset-2 font-bold hover:text-primary/80 transition-colors">
      RULES
    </button>
  );
}

export function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#19202a]/60 p-4 backdrop-blur-[2px]">
      <div className="gui-panel w-full max-w-lg overflow-hidden">
        <div className="gui-panel-gold flex items-center justify-between rounded-none border-x-0 border-t-0 border-b-[2.5px] border-[#232931] px-5 py-4 shadow-none">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-[#c8431b]" />
            <h2 className="font-display text-lg font-bold text-[#232931]">Store Rules</h2>
          </div>
          <button onClick={onClose} aria-label="Close rules" className="gui-circle-btn h-9 w-9 bg-white text-[#232931]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] space-y-3 overflow-y-auto bg-white p-5">
          {RULES.map((rule, i) => (
            <div key={i} className="gui-panel-cream space-y-1 p-4 shadow-none">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-[#c8431b]">{String(i + 1).padStart(2, "0")}. {rule.title}</p>
              <p className="text-sm font-medium leading-relaxed text-[#232931]">{rule.body}</p>
            </div>
          ))}
          <p className="pt-2 text-center text-[11px] font-bold text-[#64748b]">
            Violation of any rule may result in immediate termination without refund.
          </p>
        </div>
      </div>
    </div>
  );
}
