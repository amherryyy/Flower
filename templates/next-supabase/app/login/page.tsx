import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "../../src/lib/supabase/server";

async function signIn(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) redirect("/login?error=missing");
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=credentials");
  redirect("/dashboard");
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const configured = isSupabaseConfigured();
  return <main className="auth-shell"><Link className="wordmark" href="/">{ {{projectNameJson}} }</Link><section className="auth-card">
    <p className="eyebrow">YOUR WORKSPACE</p><h1>Welcome back.</h1><p className="lede small-lede">Sign in to pick up where you left off.</p>
    {error && <p className="form-error" role="alert">{error === "missing" ? "Enter your email and password." : error === "configuration" ? "Connect a Supabase project to enable sign in. Copy .env.example to .env.local and add your project URL and publishable key." : "We couldn’t sign you in. Check your details and try again."}</p>}
    {!configured && <p className="setup-note" role="status">Sign-in is paused until Supabase is configured. Add your project URL and publishable key to .env.local.</p>}
    <form action={signIn} className="auth-form"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required /><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /><button className="button button-accent full-width" type="submit" disabled={!configured}>Sign in <span aria-hidden="true">→</span></button></form>
    <p className="auth-footnote">Authentication is handled by your configured Supabase project.</p>
  </section></main>;
}
