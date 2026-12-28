"use client";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, LogOut, Plus, Plane, Users, Wallet, Clock3 } from "lucide-react";
import { accessAction, supabase } from "@/lib/supabase";

type Trip = { id:string; name:string; destination:string|null; currency:string; invite_code:string; start_date:string|null; end_date:string|null };
type JoinRequest = { id:string; trip_id:string; full_name:string; requested_at:string };
export default function Home() {
  const [mode,setMode] = useState<"login"|"create"|"join">("login");
  const [name,setName] = useState(""); const [code,setCode] = useState(""); const [invite,setInvite] = useState("");
  const [session,setSession] = useState<any>(null); const [trips,setTrips] = useState<Trip[]>([]);
  const [requests,setRequests] = useState<JoinRequest[]>([]); const [message,setMessage] = useState(""); const [busy,setBusy] = useState(false);
  const [issuedCode,setIssuedCode] = useState(""); const [newTrip,setNewTrip] = useState(false);
  const [tripName,setTripName] = useState(""); const [destination,setDestination] = useState("");
  const [activeTrip,setActiveTrip] = useState<Trip|null>(null);
  const notify=(s:string)=>setMessage(s);
  async function refresh() {
    const {data:{session:s}} = await supabase.auth.getSession(); setSession(s);
    if (!s) return;
    const {data: rows} = await supabase.from("trip_members").select("trip_id, role, trips(id,name,destination,currency,invite_code,start_date,end_date)").eq("user_id",s.user.id);
    const list = (rows??[]).map((x:any)=>x.trips).filter(Boolean) as Trip[]; setTrips(list);
    const adminTrips = (rows??[]).filter((x:any)=>x.role==="admin").map((x:any)=>x.trip_id);
    if (adminTrips.length) {
      const {data: pending} = await supabase.from("trip_join_requests").select("id,trip_id,full_name,requested_at").in("trip_id",adminTrips).eq("status","pending").order("requested_at");
      setRequests(pending??[]);
    } else setRequests([]);
  }
  useEffect(()=>{ refresh(); const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{refresh()}); return ()=>subscription.unsubscribe(); },[]);
  async function submitAuth(e:React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage(""); setIssuedCode("");
    try {
      if (mode==="join") { const d=await accessAction({action:"request-join",fullName:name,inviteCode:invite}); notify(d.message); setName(""); setInvite(""); }
      else if (mode==="create") {
        const d=await accessAction({action:"create-account",fullName:name});
        setIssuedCode(d.code); const {error}=await supabase.auth.signInWithPassword({email:d.email,password:d.code});
        if(error) throw error; notify("Account created. Save your personal access code safely.");
      } else {
        const d=await accessAction({action:"lookup-code",code});
        const {error}=await supabase.auth.signInWithPassword({email:d.email,password:code.trim().toUpperCase()});
        if(error) throw error; notify("Welcome back.");
      }
      await refresh();
    } catch(err:any) { notify(err.message||"Please try again."); }
    finally {setBusy(false);}
  }
  async function createTrip(e:React.FormEvent) {
    e.preventDefault(); if(!session) return; setBusy(true);
    try {
      const tripId=crypto.randomUUID();
      const inviteCode=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("");
      const {error}=await supabase.from("trips").insert({id:tripId,name:tripName,destination,currency:"INR",created_by:session.user.id,invite_code:inviteCode});
      if(error) throw error;
      const {error:memberError}=await supabase.from("trip_members").insert({trip_id:tripId,user_id:session.user.id,role:"admin"});
      if(memberError) { await supabase.from("trips").delete().eq("id",tripId); throw memberError; }
      setNewTrip(false); setTripName(""); setDestination(""); notify("Trip created. Share its invite code with your group."); await refresh();
    } catch(err:any) {notify(err.message||"Could not create trip.");}
    finally {setBusy(false);}
  }
  async function review(id:string,decision:"approved"|"rejected") {
    setBusy(true);
    try { const {data:{session:s}}=await supabase.auth.getSession(); const d=await accessAction({action:"review-request",requestId:id,decision,token:s?.access_token||""}); 
      if(d.code) setIssuedCode(d.code); notify(d.message); await refresh();
    } catch(err:any){notify(err.message||"Could not review request.");} finally{setBusy(false);}
  }
  async function signOut(){await supabase.auth.signOut();setSession(null);setTrips([]);setRequests([]);setActiveTrip(null);}
  if(!session) return <main className="shell min-h-screen flex items-center justify-center p-5">
    <section className="panel w-full max-w-md p-7 sm:p-9">
      <div className="flex items-center gap-3 mb-8"><div className="rounded-2xl bg-[#e7f1e9] p-3 text-[#1f6a43]"><Plane/></div><div><div className="text-xl font-bold tracking-tight">TripSplit</div><div className="text-xs muted">Travel together. Settle fairly.</div></div></div>
      <p className="text-sm font-semibold text-[#4e8060] mb-2">YOUR TRIPS, IN SYNC</p>
      <h1 className="text-3xl font-bold tracking-tight mb-2">{mode==="create"?"Create your account":mode==="join"?"Join a trip":"Welcome back"}</h1>
      <p className="muted text-sm mb-7">{mode==="create"?"Start with your name. We’ll issue a permanent personal access code.":mode==="join"?"Request access using the invite code shared by your trip admin.":"Enter your personal access code to continue."}</p>
      <form onSubmit={submitAuth} className="space-y-4">
        {mode!=="login"&&<input className="field" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} required minLength={2}/>}
        {mode==="login"&&<input className="field tracking-widest uppercase" placeholder="PERSONAL ACCESS CODE" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} required/>}
        {mode==="join"&&<input className="field tracking-widest uppercase" placeholder="TRIP INVITE CODE" value={invite} onChange={e=>setInvite(e.target.value.toUpperCase())} required/>}
        <button className="primary w-full flex items-center justify-center gap-2" disabled={busy}>{busy?"Please wait…":mode==="login"?"Continue":mode==="create"?"Create account":"Request to join"} <ArrowRight size={17}/></button>
      </form>
      {message&&<p className="mt-4 rounded-xl bg-[#f0f5f0] p-3 text-sm">{message}</p>}
      {issuedCode&&<div className="mt-4 rounded-2xl border border-[#b8d8c0] bg-[#f0f8f1] p-4"><div className="text-xs font-bold text-[#27623e] mb-2">YOUR PERSONAL ACCESS CODE</div><div className="flex items-center justify-between gap-3"><code className="text-xl font-bold tracking-[.18em]">{issuedCode}</code><button className="secondary" onClick={()=>navigator.clipboard.writeText(issuedCode)}><Copy size={16}/></button></div><p className="text-xs muted mt-2">Save it somewhere private. It cannot be recovered if lost.</p></div>}
      <div className="mt-7 border-t border-[#edf0ed] pt-5 flex flex-wrap gap-2 text-sm"><button className="text-[#1f6a43] font-semibold" onClick={()=>{setMode("login");setMessage("");}}>Sign in</button><span className="muted">·</span><button className="text-[#1f6a43] font-semibold" onClick={()=>{setMode("create");setMessage("");}}>Create account</button><span className="muted">·</span><button className="text-[#1f6a43] font-semibold" onClick={()=>{setMode("join");setMessage("");}}>Join a trip</button></div>
      <p className="muted text-xs mt-6">No email, phone number or OTP required.</p>
    </section></main>;
  return <main className="shell min-h-screen">
    <header className="mx-auto max-w-6xl px-5 py-6 flex items-center justify-between"><div className="flex items-center gap-3"><div className="rounded-xl bg-[#e7f1e9] p-2 text-[#1f6a43]"><Plane/></div><span className="text-xl font-bold">TripSplit</span></div><button className="secondary flex items-center gap-2 text-sm" onClick={signOut}><LogOut size={16}/> Sign out</button></header>
    <div className="mx-auto max-w-6xl px-5 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8"><div><p className="text-sm font-semibold text-[#4e8060] mb-2">YOUR TRAVEL SPACE</p><h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Good to see you.</h1><p className="muted mt-2">Keep every shared expense in one place.</p></div><button className="primary flex items-center gap-2" onClick={()=>setNewTrip(true)}><Plus size={18}/> Create a trip</button></div>
      {message&&<div className="panel p-4 mb-5 text-sm">{message}</div>}
      {issuedCode&&<div className="panel p-4 mb-5"><b>New member personal code:</b> <code className="font-bold tracking-widest">{issuedCode}</code><button className="secondary ml-3" onClick={()=>navigator.clipboard.writeText(issuedCode)}><Copy size={14}/></button><p className="muted text-xs mt-1">Share privately with the approved member.</p></div>}
      {requests.length>0&&<section className="panel p-5 mb-7"><div className="flex items-center gap-2 font-bold mb-4"><Users size={18}/> Join requests <span className="text-xs rounded-full bg-[#eaf3ec] px-2 py-1">{requests.length}</span></div><div className="space-y-3">{requests.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0ed] pt-3"><div><div className="font-semibold">{r.full_name}</div><div className="text-xs muted">Requested {new Date(r.requested_at).toLocaleString()}</div></div><div className="flex gap-2"><button className="secondary text-sm" disabled={busy} onClick={()=>review(r.id,"rejected")}>Reject</button><button className="primary text-sm" disabled={busy} onClick={()=>review(r.id,"approved")}>Approve</button></div></div>)}</div></section>}
      <div className="flex items-center justify-between mb-4"><h2 className="text-xl font-bold">Your trips</h2><span className="muted text-sm">{trips.length} trips</span></div>
      {trips.length===0?<div className="panel p-10 text-center"><div className="mx-auto mb-4 w-fit rounded-2xl bg-[#eaf3ec] p-4 text-[#1f6a43]"><Plane size={26}/></div><h3 className="font-bold text-lg">Your next trip starts here</h3><p className="muted text-sm mt-2 mb-5">Create a trip or ask a friend for an invite code.</p><button className="primary" onClick={()=>setNewTrip(true)}>Create your first trip</button></div>:<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{trips.map(t=><button key={t.id} onClick={()=>setActiveTrip(t)} className="panel p-5 text-left hover:-translate-y-0.5 transition"><div className="flex justify-between items-start"><div className="rounded-xl bg-[#eaf3ec] p-3 text-[#1f6a43]"><Plane/></div><ArrowRight size={18} className="muted"/></div><h3 className="text-lg font-bold mt-5">{t.name}</h3><p className="muted text-sm mt-1">{t.destination||"Destination not set"}</p><div className="mt-5 pt-4 border-t border-[#edf0ed] flex items-center justify-between text-xs muted"><span>{t.currency}</span><span>Invite: {t.invite_code}</span></div></button>)}</div>}
      {activeTrip&&<section className="panel p-6 mt-7"><div className="flex justify-between items-start gap-3"><div><p className="text-xs font-bold text-[#4e8060]">TRIP INVITE CODE</p><h3 className="text-2xl font-bold mt-1">{activeTrip.name}</h3><p className="muted">{activeTrip.destination}</p></div><button className="secondary" onClick={()=>setActiveTrip(null)}>Close</button></div><div className="mt-4 bg-[#f1f6f1] rounded-xl p-4 flex items-center justify-between"><code className="text-xl font-bold tracking-widest">{activeTrip.invite_code}</code><button className="secondary" onClick={()=>navigator.clipboard.writeText(activeTrip.invite_code)}><Copy size={16}/></button></div><p className="text-xs muted mt-2">Share this trip invite code. Members must be approved by an admin.</p></section>}
    </div>
    {newTrip&&<div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4"><form onSubmit={createTrip} className="panel p-6 w-full max-w-md"><h2 className="text-2xl font-bold mb-2">Create a trip</h2><p className="muted text-sm mb-5">Your account will become the trip admin.</p><div className="space-y-3"><input className="field" placeholder="Trip name (e.g. Goa getaway)" value={tripName} onChange={e=>setTripName(e.target.value)} required/><input className="field" placeholder="Destination" value={destination} onChange={e=>setDestination(e.target.value)}/></div><div className="flex gap-2 mt-5"><button type="button" className="secondary flex-1" onClick={()=>setNewTrip(false)}>Cancel</button><button className="primary flex-1" disabled={busy}>Create trip</button></div></form></div>}
  </main>;
}