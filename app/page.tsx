"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Copy, LogOut, Plus, Plane, Users, Wallet, Clock3, Receipt, Scale, X, RefreshCw, Pencil, Trash2 } from "lucide-react";
import { accessAction, supabase } from "@/lib/supabase";

type Trip={id:string;name:string;destination:string|null;currency:string;invite_code:string;start_date:string|null;end_date:string|null};
type Member={user_id:string;role:string;profiles:{full_name:string}|null};
type Expense={id:string;trip_id:string;title:string;amount:number;category:string;expense_date:string;paid_by:string;split_type:string;notes:string|null;created_by:string};
type Split={id:string;expense_id:string;user_id:string;amount:number;ratio:number|null};
type Settlement={id:string;from_user:string;to_user:string;amount:number;method:string;settlement_date:string;notes:string|null};
type Activity={id:string;action:string;description:string|null;created_at:string;actor_id:string};
const money=(n:number,currency:string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency,maximumFractionDigits:2}).format(n||0);
const today=()=>new Date().toISOString().slice(0,10);
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export default function Home(){
 const [mode,setMode]=useState<"login"|"create"|"join">("login"),[name,setName]=useState(""),[code,setCode]=useState(""),[invite,setInvite]=useState("");
 const [session,setSession]=useState<any>(null),[trips,setTrips]=useState<Trip[]>([]),[requests,setRequests]=useState<any[]>([]),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[issuedCode,setIssuedCode]=useState("");
 const [newTrip,setNewTrip]=useState(false),[tripName,setTripName]=useState(""),[destination,setDestination]=useState(""),[activeTrip,setActiveTrip]=useState<Trip|null>(null);
 const [tab,setTab]=useState<"expenses"|"balances"|"activity"|"members">("expenses");
 const [members,setMembers]=useState<Member[]>([]),[expenses,setExpenses]=useState<Expense[]>([]),[splits,setSplits]=useState<Split[]>([]),[settlements,setSettlements]=useState<Settlement[]>([]),[activity,setActivity]=useState<Activity[]>([]);
 const [showExpense,setShowExpense]=useState(false),[showSettle,setShowSettle]=useState(false),[editingExpenseId,setEditingExpenseId]=useState<string|null>(null);
 const [title,setTitle]=useState(""),[amount,setAmount]=useState(""),[category,setCategory]=useState("food"),[paidBy,setPaidBy]=useState(""),[expenseDate,setExpenseDate]=useState(today()),[splitType,setSplitType]=useState("equal"),[selected,setSelected]=useState<string[]>([]),[splitValues,setSplitValues]=useState<Record<string,string>>({});
 const [settleFrom,setSettleFrom]=useState(""),[settleTo,setSettleTo]=useState(""),[settleAmount,setSettleAmount]=useState(""),[settleMethod,setSettleMethod]=useState("upi");
 const [resetCode,setResetCode]=useState("");
 const [showAddMember,setShowAddMember]=useState(false),[newMemberName,setNewMemberName]=useState(""),[newMemberCode,setNewMemberCode]=useState("");
 const [refreshing,setRefreshing]=useState(false);
 const notify=(s:string)=>setMessage(s);
 async function refresh(){
  const {data:{session:s}}=await supabase.auth.getSession();setSession(s);if(!s)return;
  const {data:rows}=await supabase.from("trip_members").select("trip_id,role,trips(id,name,destination,currency,invite_code,start_date,end_date)").eq("user_id",s.user.id);
  const list=(rows??[]).map((x:any)=>x.trips).filter(Boolean) as Trip[];setTrips(list);
  const preferredId=typeof window!=="undefined"?window.localStorage.getItem("tripsplit-active-trip"):null;
  const savedTab=typeof window!=="undefined"?window.localStorage.getItem("tripsplit-active-tab"):null;
  const preferredTrip=list.find(t=>t.id===preferredId);
  if(preferredTrip){await loadTrip(preferredTrip);if(savedTab&&["expenses","balances","activity","members"].includes(savedTab))setTab(savedTab as any)}
  const admins=(rows??[]).filter((x:any)=>x.role==="admin").map((x:any)=>x.trip_id);
  if(admins.length){const {data:p}=await supabase.from("trip_join_requests").select("id,trip_id,full_name,requested_at").in("trip_id",admins).eq("status","pending").order("requested_at");setRequests(p??[])}else setRequests([]);
 }
 async function loadTrip(t:Trip,preserveTab=false){
  setActiveTrip(t);if(!preserveTab)setTab("expenses");setMessage("");
  if(typeof window!=="undefined"){window.localStorage.setItem("tripsplit-active-trip",t.id);if(!preserveTab)window.localStorage.setItem("tripsplit-active-tab","expenses")}
  const [m,e,s,st,a]=await Promise.all([
   supabase.from("trip_members").select("user_id,role,profiles(full_name)").eq("trip_id",t.id),
   supabase.from("expenses").select("*").eq("trip_id",t.id).order("expense_date",{ascending:false}),
   supabase.from("settlements").select("*").eq("trip_id",t.id).order("settlement_date",{ascending:false}),
   supabase.from("expense_splits").select("id,expense_id,user_id,amount,ratio,expenses!inner(trip_id)").eq("expenses.trip_id",t.id),
   supabase.from("activity_logs").select("id,action,description,created_at,actor_id").eq("trip_id",t.id).order("created_at",{ascending:false}).limit(100)
  ]);
  setMembers((m.data??[]) as any);setExpenses((e.data??[]) as Expense[]);setSettlements((s.data??[]) as Settlement[]);setSplits((st.data??[]) as any);setActivity((a.data??[]) as Activity[]);
  const mine=(m.data??[]).map((x:any)=>x.user_id);setSelected(mine);setPaidBy(s.data?.[0]?.created_by||"");
  if(mine.length&&!paidBy)setPaidBy(mine[0]);
 }
 useEffect(()=>{refresh();const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{refresh()});return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{
  if(typeof window==="undefined"||!("serviceWorker" in navigator))return;
  navigator.serviceWorker.register("/sw.js").catch(error=>console.error("TripSplit service worker registration failed",error));
 },[]);
 useEffect(()=>{
  if(!session?.user?.id)return;
  const channel=supabase.channel(`my-trip-memberships-${session.user.id}`)
   .on("postgres_changes",{event:"*",schema:"public",table:"trip_members",filter:`user_id=eq.${session.user.id}`},()=>{void refresh()})
   .subscribe();
  return()=>{void supabase.removeChannel(channel)};
 },[session?.user?.id]);
 useEffect(()=>{
  if(!session?.user?.id||!activeTrip?.id)return;
  let timer:ReturnType<typeof setTimeout>|null=null;
  let disposed=false;
  const reload=()=>{
   if(timer)clearTimeout(timer);
   timer=setTimeout(()=>{if(!disposed)void loadTrip(activeTrip,true)},500);
  };
  const channel=supabase.channel(`trip-live-${activeTrip.id}-${session.user.id}`)
   .on("postgres_changes",{event:"*",schema:"public",table:"expenses",filter:`trip_id=eq.${activeTrip.id}`},reload)
   .on("postgres_changes",{event:"*",schema:"public",table:"settlements",filter:`trip_id=eq.${activeTrip.id}`},reload)
   .on("postgres_changes",{event:"*",schema:"public",table:"activity_logs",filter:`trip_id=eq.${activeTrip.id}`},reload)
   .on("postgres_changes",{event:"*",schema:"public",table:"trip_members",filter:`trip_id=eq.${activeTrip.id}`},reload)
   .subscribe();
  return()=>{
   disposed=true;
   if(timer)clearTimeout(timer);
   void supabase.removeChannel(channel);
  };
 },[activeTrip?.id,session?.user?.id]);
 async function submitAuth(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage("");setIssuedCode("");
  try{
   if(mode==="join"){const d=await accessAction({action:"request-join",fullName:name,inviteCode:invite});setIssuedCode(d.code);const {error}=await supabase.auth.signInWithPassword({email:d.email,password:d.code});if(error)throw new Error("Your request was created, but automatic sign-in failed. Keep the access code shown and sign in manually.");notify(d.message);setName("");setInvite("");setMode("login")}
   else if(mode==="create"){const d=await accessAction({action:"create-account",fullName:name});setIssuedCode(d.code);const {error}=await supabase.auth.signInWithPassword({email:d.email,password:d.code});if(error)throw error;notify("Account created. Save your personal access code safely.")}
   else{const d=await accessAction({action:"lookup-code",code});const {error}=await supabase.auth.signInWithPassword({email:d.email,password:code.trim().toUpperCase()});if(error)throw error;notify("Welcome back.")}
   await refresh();
  }catch(err:any){notify(err.message||"Please try again.")}finally{setBusy(false)}
 }
 async function createTrip(e:React.FormEvent){
  e.preventDefault();if(!session)return;setBusy(true);
  try{const tripId=crypto.randomUUID(),inviteCode=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("");
   const {error}=await supabase.from("trips").insert({id:tripId,name:tripName,destination,currency:"INR",created_by:session.user.id,invite_code:inviteCode});if(error)throw error;
   const {error:me}=await supabase.from("trip_members").insert({trip_id:tripId,user_id:session.user.id,role:"admin"});if(me){await supabase.from("trips").delete().eq("id",tripId);throw me}
   setNewTrip(false);setTripName("");setDestination("");notify("Trip created.");await refresh();
  }catch(err:any){notify(err.message||"Could not create trip.")}finally{setBusy(false)}
 }
 async function review(id:string,decision:"approved"|"rejected"){
  setBusy(true);try{const {data:{session:s}}=await supabase.auth.getSession();const d=await accessAction({action:"review-request",requestId:id,decision,token:s?.access_token||""});if(d.code)setIssuedCode(d.code);notify(d.message);await refresh()}catch(err:any){notify(err.message||"Could not review request.")}finally{setBusy(false)}
 }
 async function resetMemberCode(member:Member){
  if(!activeTrip||member.user_id===session.user.id)return;
  const confirmed=window.confirm(`Reset the personal access code for ${member.profiles?.full_name||"this member"}? Their old code will stop working for future sign-ins.`);
  if(!confirmed)return;
  setBusy(true);setResetCode("");setMessage("");
  try{
   const {data:{session:s}}=await supabase.auth.getSession();
   const d=await accessAction({action:"reset-member-code",tripId:activeTrip.id,memberUserId:member.user_id,token:s?.access_token||""});
   setResetCode(d.code);notify(`New personal code generated for ${member.profiles?.full_name||"member"}. Share it privately.`);
  }catch(err:any){notify(err.message||"Could not reset access code.")}finally{setBusy(false)}
 }
 async function addMember(e:React.FormEvent){
  e.preventDefault();if(!activeTrip||!session)return;setBusy(true);setNewMemberCode("");setMessage("");
  try{const {data:{session:s}}=await supabase.auth.getSession();const d=await accessAction({action:"add-member",tripId:activeTrip.id,fullName:newMemberName,token:s?.access_token||""});setNewMemberCode(d.code);setNewMemberName("");notify(d.message);await loadTrip(activeTrip,true)}
  catch(err:any){notify(err.message||"Could not add member.")}finally{setBusy(false)}
 }
 async function removeMember(member:Member){
  if(!activeTrip||!session||member.user_id===session.user.id)return;
  const confirmed=window.confirm("Remove "+(member.profiles?.full_name||"this member")+" from this trip? Their account and past expense records will remain. They must have a zero balance.");
  if(!confirmed)return;setBusy(true);setMessage("");
  try{const {data:{session:s}}=await supabase.auth.getSession();const d=await accessAction({action:"remove-member",tripId:activeTrip.id,memberUserId:member.user_id,token:s?.access_token||""});notify(d.message);await loadTrip(activeTrip,true)}
  catch(err:any){notify(err.message||"Could not remove member.")}finally{setBusy(false)}
 }
 function memberName(id:string){return members.find(m=>m.user_id===id)?.profiles?.full_name||"Member"}
 const balances=useMemo(()=>{
  const map:Record<string,number>={};members.forEach(m=>map[m.user_id]=0);
  expenses.forEach(e=>{map[e.paid_by]=(map[e.paid_by]||0)+Number(e.amount)});
  splits.forEach(s=>{map[s.user_id]=(map[s.user_id]||0)-Number(s.amount)});
  settlements.forEach(s=>{map[s.from_user]=(map[s.from_user]||0)+Number(s.amount);map[s.to_user]=(map[s.to_user]||0)-Number(s.amount)});
  return map;
 },[members,expenses,splits,settlements]);
 const transfers=useMemo(()=>{
  const debtors=Object.entries(balances).filter(([,v])=>v<-.009).map(([id,v])=>({id,v:-v})).sort((a,b)=>b.v-a.v);
  const creditors=Object.entries(balances).filter(([,v])=>v>.009).map(([id,v])=>({id,v})).sort((a,b)=>b.v-a.v);
  const out:{from:string;to:string;amount:number}[]=[];let i=0,j=0;
  while(i<debtors.length&&j<creditors.length){const n=round(Math.min(debtors[i].v,creditors[j].v));if(n>.009)out.push({from:debtors[i].id,to:creditors[j].id,amount:n});debtors[i].v=round(debtors[i].v-n);creditors[j].v=round(creditors[j].v-n);if(debtors[i].v<.01)i++;if(creditors[j].v<.01)j++}
  return out;
 },[balances]);
 function buildAmounts(total:number,ids:string[]){
  const raw=ids.map(id=>Number(splitValues[id]||0));let weights:number[];
  if(splitType==="equal")weights=ids.map(()=>1);
  else weights=raw;
  const sum=weights.reduce((a,b)=>a+b,0);if(sum<=0)throw new Error("Enter valid split values for selected members.");
  if(splitType==="exact"&&Math.abs(sum-total)>.01)throw new Error("Exact split amounts must add up to the expense total.");
  if(splitType==="percentage"&&Math.abs(sum-100)>.01)throw new Error("Percentages must add up to 100.");
  const values=weights.map((w,i)=>splitType==="exact"?round(w):round(total*w/sum));
  const diff=round(total-values.reduce((a,b)=>a+b,0));values[values.length-1]=round(values[values.length-1]+diff);
  return values;
 }
 function openEditExpense(expense:Expense){
  if(members.find(m=>m.user_id===session.user.id)?.role!=="admin")return;
  const current=splits.filter(s=>s.expense_id===expense.id);
  setEditingExpenseId(expense.id);setTitle(expense.title);setAmount(String(expense.amount));setCategory(expense.category);setPaidBy(expense.paid_by);setExpenseDate(expense.expense_date);setSplitType(expense.split_type);
  setSelected(current.map(s=>s.user_id));setSplitValues(Object.fromEntries(current.map(s=>[s.user_id,expense.split_type==="exact"?String(s.amount):expense.split_type==="percentage"?String(round(s.amount/Number(expense.amount)*100)):String(s.ratio??1)])));
  setShowExpense(true);
 }
 async function deleteExpense(expense:Expense){
  if(!activeTrip||members.find(m=>m.user_id===session.user.id)?.role!=="admin")return;
  if(!window.confirm(`Delete "${expense.title}" and its split details? This cannot be undone.`))return;
  setBusy(true);
  try{
   const {error:splitError}=await supabase.from("expense_splits").delete().eq("expense_id",expense.id);if(splitError)throw splitError;
   const {error}=await supabase.from("expenses").delete().eq("id",expense.id);if(error)throw error;
   notify("Expense deleted.");await loadTrip(activeTrip,true);
  }catch(err:any){notify(err.message||"Could not delete expense.")}finally{setBusy(false)}
 }
 async function addExpense(e:React.FormEvent){
  e.preventDefault();if(!activeTrip||!session)return;setBusy(true);
  try{
   const total=Number(amount),ids=selected.filter(id=>members.some(m=>m.user_id===id));
   if(!title.trim()||!Number.isFinite(total)||total<=0||!ids.length||!members.some(m=>m.user_id===paidBy))throw new Error("Complete the expense details and select the payer and participants.");
   const values=buildAmounts(total,ids);
   const payload=ids.map((id,i)=>({expense_id:editingExpenseId||"",user_id:id,amount:values[i],ratio:splitType==="equal"?1:Number(splitValues[id]||1)}));
   if(editingExpenseId){
    if(members.find(m=>m.user_id===session.user.id)?.role!=="admin")throw new Error("Only trip admins can edit expenses.");
    const {error}=await supabase.from("expenses").update({title:title.trim(),amount:round(total),category,expense_date:expenseDate,paid_by:paidBy,split_type:splitType}).eq("id",editingExpenseId).eq("trip_id",activeTrip.id);if(error)throw error;
    const existing=splits.filter(s=>s.expense_id===editingExpenseId);
    const removed=existing.filter(s=>!ids.includes(s.user_id));
    if(removed.length){const {error:e1}=await supabase.from("expense_splits").delete().in("id",removed.map(s=>s.id));if(e1)throw e1}
    for(let i=0;i<ids.length;i++){
     const found=existing.find(s=>s.user_id===ids[i]);
     if(found){const {error:e2}=await supabase.from("expense_splits").update({amount:values[i],ratio:splitType==="equal"?1:Number(splitValues[ids[i]]||1)}).eq("id",found.id);if(e2)throw e2}
     else{const {error:e3}=await supabase.from("expense_splits").insert({expense_id:editingExpenseId,user_id:ids[i],amount:values[i],ratio:splitType==="equal"?1:Number(splitValues[ids[i]]||1)});if(e3)throw e3}
    }
    notify("Expense updated.");
   }else{
    const {data:expense,error}=await supabase.from("expenses").insert({trip_id:activeTrip.id,title:title.trim(),amount:round(total),category,expense_date:expenseDate,paid_by:paidBy,split_type:splitType,created_by:session.user.id}).select().single();if(error)throw error;
    const newPayload=payload.map(p=>({...p,expense_id:expense.id}));
    const {error:splitError}=await supabase.from("expense_splits").insert(newPayload);if(splitError){await supabase.from("expenses").delete().eq("id",expense.id);throw splitError}
    notify("Expense added.");
   }
   setShowExpense(false);setEditingExpenseId(null);setTitle("");setAmount("");setSplitValues({});await loadTrip(activeTrip,true);
  }catch(err:any){notify(err.message||"Could not save expense.")}finally{setBusy(false)}
 }
 async function addSettlement(e:React.FormEvent){
  e.preventDefault();if(!activeTrip||!session)return;setBusy(true);
  try{const n=Number(settleAmount);if(!settleFrom||!settleTo||settleFrom===settleTo||!Number.isFinite(n)||n<=0)throw new Error("Enter valid settlement details.");
   const {error}=await supabase.from("settlements").insert({trip_id:activeTrip.id,from_user:settleFrom,to_user:settleTo,amount:round(n),method:settleMethod,settlement_date:today(),created_by:session.user.id});if(error)throw error;
   setShowSettle(false);setSettleAmount("");notify("Settlement recorded.");await loadTrip(activeTrip);
  }catch(err:any){notify(err.message||"Could not record settlement.")}finally{setBusy(false)}
 }
 async function signOut(){await supabase.auth.signOut();if(typeof window!=="undefined"){window.localStorage.removeItem("tripsplit-active-trip");window.localStorage.removeItem("tripsplit-active-tab")}setSession(null);setTrips([]);setRequests([]);setActiveTrip(null)}
 async function refreshCurrentPage(){setRefreshing(true);try{await refresh();setMessage("Latest trip data loaded.")}catch(err:any){setMessage(err.message||"Could not refresh data.")}finally{setRefreshing(false)}}
 const tabs=[{id:"expenses",label:"Expenses",icon:Receipt},{id:"balances",label:"Balances",icon:Scale},{id:"activity",label:"Activity",icon:Clock3},{id:"members",label:"Members",icon:Users}] as const;

 if(!session)return <main className="shell min-h-screen flex items-center justify-center p-5"><section className="panel w-full max-w-md p-7 sm:p-9">
  <div className="flex items-center gap-3 mb-8"><div className="rounded-2xl bg-[#e7f1e9] p-3 text-[#1f6a43]"><Plane/></div><div><div className="text-xl font-bold">TripSplit</div><div className="text-xs muted">Travel together. Settle fairly.</div></div></div>
  <p className="text-sm font-semibold text-[#4e8060] mb-2">YOUR TRIPS, IN SYNC</p><h1 className="text-3xl font-bold mb-2">{mode==="create"?"Create your account":mode==="join"?"Join a trip":"Welcome back"}</h1>
  <p className="muted text-sm mb-7">{mode==="create"?"Start with your name. We’ll issue a permanent personal access code.":mode==="join"?"Request access using the invite code shared by your trip admin.":"Enter your personal access code to continue."}</p>
  <form onSubmit={submitAuth} className="space-y-4">{mode!=="login"&&<input className="field" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} required minLength={2}/>}
   {mode==="login"&&<input className="field tracking-widest uppercase" placeholder="PERSONAL ACCESS CODE" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} required/>}
   {mode==="join"&&<input className="field tracking-widest uppercase" placeholder="TRIP INVITE CODE" value={invite} onChange={e=>setInvite(e.target.value.toUpperCase())} required/>}
   <button className="primary w-full flex items-center justify-center gap-2" disabled={busy}>{busy?"Please wait…":mode==="login"?"Continue":mode==="create"?"Create account":"Request to join"}<ArrowRight size={17}/></button></form>
  {message&&<p className="mt-4 rounded-xl bg-[#f0f5f0] p-3 text-sm">{message}</p>}
  {issuedCode&&<div className="mt-4 rounded-2xl border border-[#b8d8c0] bg-[#f0f8f1] p-4"><div className="text-xs font-bold text-[#27623e] mb-2">YOUR PERSONAL ACCESS CODE</div><div className="flex items-center justify-between"><code className="text-xl font-bold tracking-widest">{issuedCode}</code><button type="button" className="secondary" onClick={()=>navigator.clipboard.writeText(issuedCode)}><Copy size={16}/></button></div><p className="text-xs muted mt-2">Save it somewhere private. It cannot be recovered if lost.</p></div>}
  <div className="mt-7 border-t border-[#edf0ed] pt-5 flex flex-wrap gap-2 text-sm"><button className="text-[#1f6a43] font-semibold" onClick={()=>{setMode("login");setMessage("")}}>Sign in</button><span className="muted">·</span><button className="text-[#1f6a43] font-semibold" onClick={()=>{setMode("create");setMessage("")}}>Create account</button><span className="muted">·</span><button className="text-[#1f6a43] font-semibold" onClick={()=>{setMode("join");setMessage("")}}>Join a trip</button></div><p className="muted text-xs mt-6">No email, phone number or OTP required.</p>
 </section></main>;
 return <main className="shell min-h-screen">
  <header className="mx-auto max-w-6xl px-5 py-6 flex items-center justify-between"><div className="flex items-center gap-3"><div className="rounded-xl bg-[#e7f1e9] p-2 text-[#1f6a43]"><Plane/></div><span className="text-xl font-bold">TripSplit</span></div><button className="secondary flex items-center gap-2 text-sm" onClick={signOut}><LogOut size={16}/>Sign out</button></header>
  <div className="mx-auto max-w-6xl px-5 pb-12">
   {!activeTrip?<><div className="flex flex-wrap items-end justify-between gap-4 mb-8"><div><p className="text-sm font-semibold text-[#4e8060] mb-2">YOUR TRAVEL SPACE</p><h1 className="text-3xl sm:text-4xl font-bold">Good to see you.</h1><p className="muted mt-2">Keep every shared expense in one place.</p></div><button className="primary flex items-center gap-2" onClick={()=>setNewTrip(true)}><Plus size={18}/>Create a trip</button></div>
    {message&&<div className="panel p-4 mb-5 text-sm">{message}</div>}
    {issuedCode&&<div className="panel p-4 mb-5"><b>Your personal access code:</b> <code className="font-bold tracking-widest">{issuedCode}</code><button className="secondary ml-3" onClick={()=>navigator.clipboard.writeText(issuedCode)}><Copy size={14}/></button><p className="muted text-xs mt-1">Share privately with the approved member.</p></div>}
    {requests.length>0&&<section className="panel p-5 mb-7"><div className="flex items-center gap-2 font-bold mb-4"><Users size={18}/>Join requests <span className="text-xs rounded-full bg-[#eaf3ec] px-2 py-1">{requests.length}</span></div>{requests.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0ed] pt-3 mt-3"><div><b>{r.full_name}</b><div className="text-xs muted">Requested {new Date(r.requested_at).toLocaleString()}</div></div><div className="flex gap-2"><button className="secondary text-sm" disabled={busy} onClick={()=>review(r.id,"rejected")}>Reject</button><button className="primary text-sm" disabled={busy} onClick={()=>review(r.id,"approved")}>Approve</button></div></div>)}</section>}
    <div className="flex items-center justify-between mb-4"><h2 className="text-xl font-bold">Your trips</h2><span className="muted text-sm">{trips.length} trips</span></div>
    {trips.length===0?<div className="panel p-10 text-center"><div className="mx-auto mb-4 w-fit rounded-2xl bg-[#eaf3ec] p-4 text-[#1f6a43]"><Plane size={26}/></div><h3 className="font-bold text-lg">Your next trip starts here</h3><p className="muted text-sm mt-2 mb-5">Create a trip or ask a friend for an invite code.</p><button className="primary" onClick={()=>setNewTrip(true)}>Create your first trip</button></div>:<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{trips.map(t=><button key={t.id} onClick={()=>loadTrip(t)} className="panel p-5 text-left hover:-translate-y-0.5 transition"><div className="flex justify-between"><div className="rounded-xl bg-[#eaf3ec] p-3 text-[#1f6a43]"><Plane/></div><ArrowRight size={18} className="muted"/></div><h3 className="text-lg font-bold mt-5">{t.name}</h3><p className="muted text-sm mt-1">{t.destination||"Destination not set"}</p><div className="mt-5 pt-4 border-t border-[#edf0ed] flex justify-between text-xs muted"><span>{t.currency}</span><span>Invite: {t.invite_code}</span></div></button>)}</div>}
   </>:<><button className="muted flex items-center gap-2 text-sm mb-5" onClick={()=>{setActiveTrip(null);if(typeof window!=="undefined")window.localStorage.removeItem("tripsplit-active-trip")}}><ArrowLeft size={16}/>All trips</button>
    <section className="panel p-6 sm:p-8 mb-6"><div className="flex flex-wrap justify-between gap-4"><div><p className="text-xs font-bold text-[#4e8060] tracking-widest">TRIP WORKSPACE</p><h1 className="text-3xl font-bold mt-2">{activeTrip.name}</h1><p className="muted mt-1">{activeTrip.destination||"Destination not set"} · {members.length} members</p></div><div className="text-right"><div className="text-xs muted mb-2">TRIP INVITE CODE</div><div className="flex gap-2 items-center"><code className="font-bold tracking-widest text-lg">{activeTrip.invite_code}</code><button className="secondary !p-2" onClick={()=>navigator.clipboard.writeText(activeTrip.invite_code)}><Copy size={15}/></button></div></div></div>
     <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-6"><div className="rounded-2xl bg-[#f0f5f0] p-4"><div className="text-xs muted">Total expenses</div><div className="text-xl font-bold mt-1">{money(expenses.reduce((a,e)=>a+Number(e.amount),0),activeTrip.currency)}</div></div><div className="rounded-2xl bg-[#f0f5f0] p-4"><div className="text-xs muted">Your net balance</div><div className="text-xl font-bold mt-1">{money(balances[session.user.id]||0,activeTrip.currency)}</div></div><div className="rounded-2xl bg-[#f0f5f0] p-4 col-span-2 sm:col-span-1"><div className="text-xs muted">Recorded expenses</div><div className="text-xl font-bold mt-1">{expenses.length}</div></div></div>
    </section>
    <div className="flex gap-2 overflow-x-auto pb-2 mb-5">{tabs.map(t=><button key={t.id} onClick={()=>{setTab(t.id);if(typeof window!=="undefined")window.localStorage.setItem("tripsplit-active-tab",t.id)}} className={tab===t.id?"primary flex items-center gap-2 whitespace-nowrap":"secondary flex items-center gap-2 whitespace-nowrap"}><t.icon size={16}/>{t.label}</button>)}</div>
    {message&&<div className="panel p-4 mb-5 text-sm">{message}</div>}
    {tab==="expenses"&&<><div className="flex justify-between items-center mb-4"><h2 className="text-xl font-bold">Expenses</h2><button className="primary flex items-center gap-2" onClick={()=>{setEditingExpenseId(null);setTitle("");setAmount("");setCategory("food");setExpenseDate(today());setSplitType("equal");setSplitValues({});setSelected(members.map(m=>m.user_id));setPaidBy(session.user.id);setShowExpense(true)}}><Plus size={17}/>Add expense</button></div>
     {expenses.length===0?<div className="panel p-10 text-center"><Wallet size={28} className="mx-auto text-[#4e8060]"/><h3 className="font-bold mt-3">No expenses yet</h3><p className="muted text-sm mt-1">Add the first shared cost for this trip.</p></div>:<div className="space-y-3">{expenses.map(e=><div key={e.id} className="panel p-5 flex flex-wrap justify-between items-center gap-3"><div className="min-w-0"><div className="font-bold">{e.title}</div><div className="text-xs muted mt-1 capitalize">{e.category} · {new Date(e.expense_date+"T00:00:00").toLocaleDateString()} · Paid by {memberName(e.paid_by)}</div><div className="text-xs muted mt-1">{e.split_type} split</div></div><div className="flex items-center gap-3"><div className="text-lg font-bold">{money(Number(e.amount),activeTrip.currency)}</div>{members.find(m=>m.user_id===session.user.id)?.role==="admin"&&<div className="flex gap-2"><button type="button" className="secondary !p-2" title="Edit expense" aria-label={`Edit ${e.title}`} onClick={()=>openEditExpense(e)}><Pencil size={16}/></button><button type="button" className="secondary !p-2 text-[#b45335]" title="Delete expense" aria-label={`Delete ${e.title}`} disabled={busy} onClick={()=>deleteExpense(e)}><Trash2 size={16}/></button></div>}</div></div>)}</div>}</>}
    {tab==="balances"&&<><div className="flex flex-wrap justify-between items-center gap-3 mb-4"><div><h2 className="text-xl font-bold">Balances</h2><p className="muted text-sm">Positive means they should receive; negative means they owe.</p></div><button className="secondary" onClick={()=>setShowSettle(true)}>Record settlement</button></div>
     <div className="grid sm:grid-cols-2 gap-3 mb-6">{members.map(m=><div key={m.user_id} className="panel p-4 flex justify-between items-center"><div className="font-semibold">{m.profiles?.full_name||"Member"}{m.user_id===session.user.id?" (you)":""}<div className="text-xs muted capitalize">{m.role}</div></div><div className={balances[m.user_id]>=0?"text-[#1f6a43] font-bold":"text-[#b45335] font-bold"}>{money(balances[m.user_id]||0,activeTrip.currency)}</div></div>)}</div>
     <div className="panel p-5"><h3 className="font-bold mb-3">Suggested settlements</h3>{transfers.length===0?<p className="muted text-sm">Everyone is settled up.</p>:transfers.map((t,i)=><div key={i} className="flex flex-wrap justify-between items-center gap-2 border-t border-[#edf0ed] py-3"><div className="text-sm"><b>{memberName(t.from)}</b><span className="muted"> pays </span><b>{memberName(t.to)}</b></div><b>{money(t.amount,activeTrip.currency)}</b></div>)}</div></>}
    {tab==="activity"&&<><h2 className="text-xl font-bold mb-4">Activity</h2><div className="panel p-5">{activity.length===0?<p className="muted text-sm">No activity recorded yet.</p>:activity.map(a=><div key={a.id} className="border-b last:border-0 border-[#edf0ed] py-3"><div className="font-semibold text-sm">{a.description||a.action}</div><div className="text-xs muted mt-1">{memberName(a.actor_id)} · {new Date(a.created_at).toLocaleString()}</div></div>)}</div></>}
    {tab==="members"&&<><div className="flex flex-wrap justify-between items-center gap-3 mb-2"><h2 className="text-xl font-bold">Members</h2>{members.find(m=>m.user_id===session.user.id)?.role==="admin"&&<button className="primary flex items-center gap-2" onClick={()=>{setNewMemberName("");setNewMemberCode("");setShowAddMember(true)}}><Plus size={16}/>Add member</button>}</div><p className="muted text-sm mb-4">Admins can add or remove members and reset personal access codes. Removed members keep their account and historical expense records.</p>{(resetCode||newMemberCode)&&<div className="panel p-4 mb-4 border border-[#b8d8c0]"><div className="text-xs font-bold text-[#27623e] mb-2">NEW PERSONAL ACCESS CODE — SHOW ONCE</div><div className="flex items-center justify-between gap-3"><code className="text-lg font-bold tracking-widest break-all">{newMemberCode||resetCode}</code><button className="secondary" onClick={()=>navigator.clipboard.writeText(newMemberCode||resetCode)}><Copy size={15}/></button></div><p className="text-xs muted mt-2">Share privately with the member. It will not be shown again.</p></div>}<div className="panel p-5">{members.map(m=><div key={m.user_id} className="flex flex-wrap justify-between items-center gap-3 py-3 border-b last:border-0 border-[#edf0ed]"><div className="font-semibold">{m.profiles?.full_name||"Member"}{m.user_id===session.user.id?" (you)":""}<div className="text-xs muted capitalize">{m.role}</div></div>{m.user_id!==session.user.id&&members.find(x=>x.user_id===session.user.id)?.role==="admin"&&<div className="flex flex-wrap gap-2"><button className="secondary text-sm" disabled={busy} onClick={()=>resetMemberCode(m)}>Reset code</button><button className="secondary text-sm text-[#b45335]" disabled={busy} onClick={()=>removeMember(m)}>Remove</button></div>}</div>)}</div>{showAddMember&&<div className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"><form onSubmit={addMember} className="panel p-6 w-full max-w-md"><div className="flex justify-between items-center mb-4"><h2 className="text-2xl font-bold">Add a member</h2><button type="button" onClick={()=>setShowAddMember(false)}><X/></button></div><p className="muted text-sm mb-4">Create a TripSplit account and add this person directly to the trip.</p><input className="field" placeholder="Member's full name" value={newMemberName} onChange={e=>setNewMemberName(e.target.value)} required minLength={2} maxLength={80}/><div className="flex gap-2 mt-5"><button type="button" className="secondary flex-1" onClick={()=>setShowAddMember(false)}>Cancel</button><button className="primary flex-1" disabled={busy}>{busy?"Adding…":"Add member"}</button></div></form></div>}</>}
   </>}
  </div>
  {newTrip&&<div className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4"><form onSubmit={createTrip} className="panel p-6 w-full max-w-md"><div className="flex justify-between"><h2 className="text-2xl font-bold mb-2">Create a trip</h2><button type="button" onClick={()=>setNewTrip(false)}><X/></button></div><p className="muted text-sm mb-5">Your account will become the trip admin.</p><div className="space-y-3"><input className="field" placeholder="Trip name (e.g. Goa getaway)" value={tripName} onChange={e=>setTripName(e.target.value)} required/><input className="field" placeholder="Destination" value={destination} onChange={e=>setDestination(e.target.value)}/></div><div className="flex gap-2 mt-5"><button type="button" className="secondary flex-1" onClick={()=>setNewTrip(false)}>Cancel</button><button className="primary flex-1" disabled={busy}>Create trip</button></div></form></div>}
  {showExpense&&activeTrip&&<div className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto"><form onSubmit={addExpense} className="panel p-6 w-full max-w-lg my-5"><div className="flex justify-between items-center mb-4"><h2 className="text-2xl font-bold">{editingExpenseId?"Edit expense":"Add expense"}</h2><button type="button" onClick={()=>{setShowExpense(false);setEditingExpenseId(null)}}><X/></button></div><div className="space-y-3"><input className="field" placeholder="What was this for?" value={title} onChange={e=>setTitle(e.target.value)} required/><div className="grid grid-cols-2 gap-3"><input className="field" type="number" min="0.01" step="0.01" placeholder="Amount" value={amount} onChange={e=>setAmount(e.target.value)} required/><select className="field" value={category} onChange={e=>setCategory(e.target.value)}>{["food","stay","travel","drinks","shopping","other"].map(x=><option key={x} value={x}>{x}</option>)}</select></div><div className="grid grid-cols-2 gap-3"><select className="field" value={paidBy} onChange={e=>setPaidBy(e.target.value)}>{members.map(m=><option key={m.user_id} value={m.user_id}>{m.profiles?.full_name||"Member"} paid</option>)}</select><input className="field" type="date" value={expenseDate} onChange={e=>setExpenseDate(e.target.value)}/></div><label className="text-sm font-semibold">Split method</label><select className="field" value={splitType} onChange={e=>{setSplitType(e.target.value);setSplitValues({})}}>{["equal","exact","percentage","ratio","shares"].map(x=><option key={x} value={x}>{x}</option>)}</select>
    <div className="text-sm font-semibold">Included members</div>{members.map(m=><label key={m.user_id} className="flex items-center gap-2 text-sm py-1"><input type="checkbox" checked={selected.includes(m.user_id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,m.user_id]:prev.filter(x=>x!==m.user_id))}/><span className="flex-1">{m.profiles?.full_name||"Member"}</span>{splitType!=="equal"&&selected.includes(m.user_id)&&<input className="field !w-28 !py-2" type="number" min="0" step="0.01" placeholder={splitType==="exact"?"Amount":splitType==="percentage"?"%":"Weight"} value={splitValues[m.user_id]||""} onChange={e=>setSplitValues(v=>({...v,[m.user_id]:e.target.value}))}/>}</label>)}
    {amount&&selected.length>0&&<div className="rounded-xl bg-[#f0f5f0] p-3 text-sm"><b>Estimated split</b>{(()=>{try{const vals=buildAmounts(Number(amount),selected);return selected.map((id,i)=><div key={id} className="flex justify-between mt-1"><span>{memberName(id)}</span><span>{money(vals[i],activeTrip.currency)}</span></div>)}catch(err:any){return <p className="text-[#b45335] mt-1">{err.message}</p>}})()}</div>}
   </div><div className="flex gap-2 mt-5"><button type="button" className="secondary flex-1" onClick={()=>{setShowExpense(false);setEditingExpenseId(null)}}>Cancel</button><button className="primary flex-1" disabled={busy}>{busy?"Saving…":editingExpenseId?"Save changes":"Save expense"}</button></div></form></div>}
  <button type="button" onClick={refreshCurrentPage} disabled={refreshing||busy} aria-label="Refresh current page" title="Refresh current page" className="fixed bottom-5 right-5 z-40 rounded-full bg-[#1f6a43] text-white shadow-xl w-14 h-14 flex items-center justify-center hover:bg-[#185737] disabled:opacity-60"><RefreshCw size={21} className={refreshing?"animate-spin":""}/></button>
  {showSettle&&activeTrip&&<div className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"><form onSubmit={addSettlement} className="panel p-6 w-full max-w-md"><div className="flex justify-between mb-4"><h2 className="text-2xl font-bold">Record settlement</h2><button type="button" onClick={()=>setShowSettle(false)}><X/></button></div><div className="space-y-3"><select className="field" value={settleFrom} onChange={e=>setSettleFrom(e.target.value)} required><option value="">Paid by</option>{members.map(m=><option key={m.user_id} value={m.user_id}>{m.profiles?.full_name}</option>)}</select><select className="field" value={settleTo} onChange={e=>setSettleTo(e.target.value)} required><option value="">Paid to</option>{members.map(m=><option key={m.user_id} value={m.user_id}>{m.profiles?.full_name}</option>)}</select><input className="field" type="number" min="0.01" step="0.01" placeholder="Amount" value={settleAmount} onChange={e=>setSettleAmount(e.target.value)} required/><select className="field" value={settleMethod} onChange={e=>setSettleMethod(e.target.value)}><option value="upi">UPI</option><option value="cash">Cash</option><option value="bank">Bank transfer</option></select></div><div className="flex gap-2 mt-5"><button type="button" className="secondary flex-1" onClick={()=>setShowSettle(false)}>Cancel</button><button className="primary flex-1" disabled={busy}>Save settlement</button></div></form></div>}
 </main>;
}
