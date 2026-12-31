import { Link } from "wouter";

const AUTH_LOGO_VIDEO =
  "/assets/aistudio/From_Klickpin.com-_Love_this_smart_comfort_food_roundup_that_make_everything_look_instantly_polished_that_balance_trend_comfort_and_everyday_funct_b8ba39d9.mp4";

export function SpiderBrand() {
  return (
    <Link href="/auth" className="nexus-brand" aria-label="AnonymousRoad.cc home">
      <video
        src={AUTH_LOGO_VIDEO}
        autoPlay
        loop
        muted
        playsInline
        aria-label="AnonymousRoad.cc"
        className="h-28 w-28 mx-auto rounded-2xl bg-black object-cover object-center ring-1 ring-emerald-500/25 shadow-lg shadow-emerald-500/20"
      />
    </Link>
  );
}

export function SpiderFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`spider-footer ${className}`}>
      <Link href="/privacy">Privacy Policy</Link>
      <span aria-hidden="true">•</span>
      <Link href="/terms">Terms of Service</Link>
    </footer>
  );
}
