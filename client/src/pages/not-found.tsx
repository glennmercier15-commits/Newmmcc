import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center px-4">
      <Card className="gui-panel w-full max-w-md overflow-hidden">
        <div className="border-b-[3px] border-[#232931] bg-gradient-to-b from-[#ffdc66] to-[#f7be2b] px-6 py-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#232931] bg-[#f05d30] text-white shadow-[0_2px_0_#232931]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#232931]">404 Page Not Found</h1>
        </div>
        <CardContent className="pt-6 pb-6">
          <p className="text-sm font-semibold text-[#617389]">
            Did you forget to add the page to the router?
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
