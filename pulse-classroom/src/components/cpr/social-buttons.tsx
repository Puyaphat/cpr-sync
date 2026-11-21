import { toast } from "sonner";
import "@lovable.dev/cloud-auth-js/styles.css";
import { lovable } from "@/integrations/lovable/index";
import { GoogleIcon } from "./auth-ui";

async function signIn(provider: "google" | "lovable", onDone: () => void) {
  const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
  if (result.error) {
    toast.error(result.error.message || "Sign-in failed");
    return;
  }
  if (result.redirected) return;
  onDone();
}

export function SocialButtons({ onDone }: { onDone: () => void }) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => signIn("google", onDone)}
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] transition hover:opacity-90"
      >
        <GoogleIcon />
        Continue with Google
      </button>
      <button type="button" className="lovable-auth-button w-full" onClick={() => signIn("lovable", onDone)}>
        Continue with Lovable
      </button>
    </div>
  );
}
