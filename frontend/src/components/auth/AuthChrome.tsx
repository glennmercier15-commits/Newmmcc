import { Link } from "wouter";

export function SpiderBrand() {
  return (
    <Link href="/auth" className="nexus-brand" aria-label="AnonymousRoad.cc home">
      <img src="/assets/aistudio/BackgroundEraser_20261030_025350904_09763303.png" alt="AnonymousRoad.cc" className="h-16 w-16 mx-auto rounded-2xl object-contain shadow-lg shadow-cyan-500/20" />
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
