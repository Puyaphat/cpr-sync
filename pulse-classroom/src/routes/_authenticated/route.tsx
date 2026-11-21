import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    // Remember where the user was going (e.g. /join?code=123456 from a QR scan) and come back after sign-in.
    if (!data.user) throw redirect({ to: "/login", search: { redirect: location.href } });
  },
  component: () => <Outlet />,
});
