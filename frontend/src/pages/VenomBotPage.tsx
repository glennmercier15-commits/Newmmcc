import { useState } from "react";
import { Copy, Check, ExternalLink, Bot, Shield, Zap, Sparkles, Terminal, Activity, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const COMMANDS = [
  { cmd: "/start", desc: "Launch bot and link your AnonymousRoad.cc account" },
  { cmd: "/balance", desc: "Check current USD balance, VIP rank, and recent top-ups" },
  { cmd: "/drops", desc: "Get real-time notification alerts for newly added CC bins and logs" },
  { cmd: "/check", desc: "Run instant card validity check on purchased orders" },
  { cmd: "/redeem <code>", desc: "Redeem gift or balance codes directly inside Telegram" },
  { cmd: "/support", desc: "Get immediate priority support from on-duty agents" },
];

export default function VenomBotPage() {
  const { toast } = useToast();
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const botUsername = "CardVenomBot";
  const botTelegramUrl = "https://t.me/CardVenomBot";

  const copyCommand = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCmd(text);
    toast({ title: "Command copied!", description: text });
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  return (
    <div className="min-h-screen bg-[#0d0d0d] text-white pb-20 pt-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Hero Card */}
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#181818] to-[#101010] p-6 sm:p-10 shadow-2xl">
          {/* Ambient Glow */}
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-red-600/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative flex flex-col md:flex-row items-center gap-8 text-center md:text-left">
            {/* Logo Badge */}
            <div className="relative shrink-0 group">
              <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-red-500 to-amber-500 opacity-70 blur-md group-hover:opacity-100 transition duration-500" />
              <img
                src="/venombot-logo.png"
                alt="VenomBot™ Logo"
                className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full object-cover border-2 border-white/20 shadow-2xl bg-black"
              />
              <span className="absolute bottom-1 right-1 flex h-5 w-5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-5 w-5 bg-emerald-500 border-2 border-black" />
              </span>
            </div>

            {/* Hero Copy */}
            <div className="flex-1 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-xs font-semibold text-red-400 uppercase tracking-widest">
                <Bot className="h-3.5 w-3.5" />
                Official Tools · Automation Suite
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white flex items-center justify-center md:justify-start gap-2">
                VenomBot<span className="text-red-500">™</span>
              </h1>

              <p className="text-sm sm:text-base text-white/65 leading-relaxed max-w-xl">
                The premier automated Telegram companion for AnonymousRoad.cc. Get instant drop notifications, 
                run rapid card checks, monitor wallet balances, and automate deliveries 24/7 with zero latency.
              </p>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
                <a
                  href={botTelegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition-colors shadow-lg shadow-red-600/20"
                >
                  <ExternalLink className="h-4 w-4" />
                  Launch VenomBot™
                </a>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copyCommand(`@${botUsername}`)}
                  className="h-10 border-white/10 bg-white/5 hover:bg-white/10 text-white font-semibold text-xs rounded-xl"
                >
                  {copiedCmd === `@${botUsername}` ? (
                    <>
                      <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                      Copied @{botUsername}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 mr-1.5" />
                      Copy @{botUsername}
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl border border-white/10 bg-[#141414] space-y-2">
            <div className="h-10 w-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-3">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-base text-white">Instant Flash Drops</h3>
            <p className="text-xs text-white/55 leading-relaxed">
              Never miss fresh bins or aged accounts. VenomBot™ pings your private chat the instant high-validity stock lands.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-white/10 bg-[#141414] space-y-2">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-3">
              <Shield className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-base text-white">Rapid Card Checker</h3>
            <p className="text-xs text-white/55 leading-relaxed">
              Verify purchases seamlessly with our automated gate engine. Instant replacement credits if validity thresholds aren't met.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-white/10 bg-[#141414] space-y-2">
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-3">
              <Sparkles className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-base text-white">Wallet & Code Redemptions</h3>
            <p className="text-xs text-white/55 leading-relaxed">
              Top up your balance, redeem exclusive promo codes, and check referral earnings directly within Telegram chats.
            </p>
          </div>
        </div>

        {/* Command Reference Section */}
        <div className="rounded-3xl border border-white/10 bg-[#141414] p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Terminal className="h-5 w-5 text-red-400" />
              <h2 className="text-lg font-bold text-white">Bot Command Reference</h2>
            </div>
            <span className="text-xs text-white/45 font-mono">Click any command to copy</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {COMMANDS.map((item) => {
              const isCopied = copiedCmd === item.cmd;
              return (
                <button
                  key={item.cmd}
                  onClick={() => copyCommand(item.cmd)}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-white/5 bg-black/40 hover:bg-white/[0.04] hover:border-white/15 transition-all text-left group"
                >
                  <div className="space-y-0.5 min-w-0 pr-3">
                    <p className="text-sm font-mono font-bold text-red-400 group-hover:text-red-300">
                      {item.cmd}
                    </p>
                    <p className="text-xs text-white/50 truncate">
                      {item.desc}
                    </p>
                  </div>
                  <div className="shrink-0 p-1.5 rounded-lg bg-white/5 group-hover:bg-white/10 text-white/60">
                    {isCopied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* System Health / Status */}
        <div className="rounded-2xl border border-white/10 bg-gradient-to-r from-red-950/20 via-[#141414] to-black p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-emerald-400 animate-pulse" />
            <div>
              <p className="text-xs font-bold text-white uppercase tracking-wider">Bot Network Status</p>
              <p className="text-xs text-white/50">All clusters operational · Response time &lt; 280ms</p>
            </div>
          </div>
          <a
            href={botTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 font-bold uppercase tracking-wider transition-colors"
          >
            Open Telegram Session
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>

      </div>
    </div>
  );
}
