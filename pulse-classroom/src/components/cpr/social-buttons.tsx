
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { GoogleIcon } from "./auth-ui";

async function signIn(onDone: () => void) {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    toast.error(error.message || "Sign-in failed");
    return;
  }

  onDone();
}

export function SocialButtons({ onDone }: { onDone: () => void }) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => signIn(onDone)}
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] transition hover:opacity-90"
      >
        <GoogleIcon />
        Continue with Google
      </button>
    </div>
  );
}
