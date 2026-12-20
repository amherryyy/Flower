import Link from "next/link";
import { redirect } from "next/navigation";
import { createItem, deleteItem, toggleItem } from "./actions";
import { createClient, isSupabaseConfigured } from "../../src/lib/supabase/server";

async function signOut() {
  "use server";
  const client = await createClient();
  await client.auth.signOut();
  redirect("/");
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ error?: string; created?: string }> }) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const supabase = await createClient();
  const { data: claimsData, error: authError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;
  const userEmail = typeof claims?.email === "string" ? claims.email : null;
  if (authError || !userId) redirect("/login");
  const { data: items, error } = await supabase.from("dashboard_items").select("id,title,detail,status,created_at").order("created_at", { ascending: false });
  const params = await searchParams;
  const activeCount = items?.filter((item) => item.status === "active").length ?? 0;
  return <main className="dashboard-shell"><header className="dashboard-topbar"><Link className="wordmark" href="/">{ {{projectNameJson}} }</Link><div className="account"><span className="avatar">{userEmail?.slice(0, 1).toUpperCase() ?? "U"}</span><span>{userEmail ?? "Signed in"}</span><form action={signOut}><button className="text-button" type="submit">Sign out</button></form></div></header>
    <section className="dashboard-heading"><p className="eyebrow">YOUR WORKSPACE · OVERVIEW</p><h1>Keep the next step <em>in sight.</em></h1><p className="lede">A small, clear list of what you’re moving forward.</p></section>
    <section className="dashboard-summary" aria-label="Workspace summary"><div><span className="summary-label">ACTIVE ITEMS</span><strong>{activeCount.toString().padStart(2, "0")}</strong></div><p>One step at a time. Your items are private to your account.</p></section>
    <section className="work-grid"><div className="item-list"><div className="section-head"><div><p className="eyebrow">PROJECT BOARD</p><h2>What’s moving</h2></div><span className="count-chip">{items?.length ?? 0} total</span></div>
      {error && <p className="form-error" role="alert">Items could not be loaded. Check the database migration and try again.</p>}
      {params.error && <p className="form-error" role="alert">{params.error === "validation" ? "Check the title and detail lengths." : params.error === "save" ? "We couldn’t save that change. Please try again." : "Something went wrong."}</p>}
      {params.created && <p className="success-note" role="status">Your new item is on the board.</p>}
      {!error && (!items || items.length === 0) && <div className="empty-state"><span className="empty-mark">✳</span><h3>A fresh start.</h3><p>Add one item to give your work a clear next step.</p></div>}
      {items?.map((item) => <article className={`work-item ${item.status === "done" ? "is-done" : ""}`} key={item.id}><form action={toggleItem}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="status" value={item.status === "done" ? "active" : "done"} /><button className="task-check" aria-label={item.status === "done" ? `Reopen ${item.title}` : `Complete ${item.title}`} type="submit">{item.status === "done" ? "✓" : ""}</button></form><div className="work-copy"><h3>{item.title}</h3>{item.detail && <p>{item.detail}</p>}<span className="task-tag">{item.status === "done" ? "COMPLETE" : "IN PROGRESS"}</span></div><form action={deleteItem}><input type="hidden" name="id" value={item.id} /><button className="text-button delete-button" type="submit" aria-label={`Delete ${item.title}`}>Remove</button></form></article>)}
    </div><aside className="create-panel"><p className="eyebrow">MAKE IT TANGIBLE</p><h2>Add a next step.</h2><p>Keep it small enough to start.</p><form action={createItem} className="item-form"><label htmlFor="title">Title <span aria-hidden="true">*</span></label><input id="title" name="title" maxLength={120} required placeholder="e.g. Draft the first outline" /><label htmlFor="detail">A little context <span className="optional">OPTIONAL</span></label><textarea id="detail" name="detail" maxLength={500} rows={4} placeholder="What will help you get started?" /><button className="button button-accent full-width" type="submit">Add to board <span aria-hidden="true">→</span></button></form></aside></section>
    <footer className="site-footer"><span>Private to your account · Protected by row-level access rules</span><Link href="/">Back to home →</Link></footer></main>;
}
