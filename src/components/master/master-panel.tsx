'use client';
import Image from 'next/image';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { ArrowDownAZ, BarChart3, Building2, ChevronLeft, ChevronRight, CreditCard, Eye, LayoutGrid, MapPin, Search, LogOut, RefreshCw, Star, Store, Users, X, Plus, ExternalLink, ShieldCheck, Trophy, Image as ImageIcon, MessagesSquare, Mail, Moon, Sun, TicketPercent } from 'lucide-react';
import { adminClient, formatContactPhone, normalizeWhatsApp } from '@/lib/admin';
import { RESTAURANT_CATEGORIES, states } from '@/lib/domain';
import { DF_CITIES, getCitiesForState } from '@/lib/locations';
import { RestaurantControls, Ranking, Banners, SiteVitrineManager, ServicePlanOrdersManager } from './master-extensions';
import SupportPanel from '../support/support-panel';
import { EmailCenter } from './email-center';
import { CouponsManager } from './coupons-manager';
import { Turnstile, TURNSTILE_SITE_KEY } from '../turnstile';

 type Restaurant={
 id:string;
 name:string;
 slug:string;
 state:string;
 city:string;
 address:string;
 whatsapp:string|null;
 cuisine:string;
 status:string;
 active:boolean;
 is_demo:boolean;
 cover_url?:string|null;
 delivery_fee?:number;
 created_at:string;
 trial_started_at:string|null;
 requested_plan:string|null;
 requested_at:string|null;
 visits?:number;
 whatsapp_clicks?:number;
 reviews_count?:number;
 avg_rating?:number;
};
type Restriction={restaurant_id:string;blocked:boolean;deleted_at:string|null};
type PlanExtra={restaurant_id:string;plan:string;plan_tier?:string;item_limit?:number|null;active_services?:string[]};
type Extras={restrictions:Restriction[];plans:PlanExtra[]};
type Payment={id:string;restaurant_id:string;amount:number;paid_on:string;note:string;source?:'manual'|'mercadopago'};
type Data={restaurants:Restaurant[];payments:Payment[]};
type SituationFilter=''|'published'|'draft'|'inactive'|'blocked'|'deleted';
type SortOption='newest'|'most_visits'|'best_rating'|'alpha_asc'|'alpha_desc'|'category_asc';

const brl=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
const day=(s:string)=>s.length>10?new Date(s).toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'}):s;
const date=(s:string)=>new Date(s+'T12:00:00').toLocaleDateString('pt-BR');

function getRestaurantSituation(r:Restaurant,restrictions:Restriction[]):{code:Exclude<SituationFilter,''>;label:string;good:boolean}{
 const rest=restrictions.find(x=>x.restaurant_id===r.id);
 if(rest?.deleted_at)return {code:'deleted',label:'Excluído',good:false};
 if(rest?.blocked)return {code:'blocked',label:'Bloqueado',good:false};
 if(!r.active)return {code:'inactive',label:'Inativo',good:false};
 if(r.status==='published')return {code:'published',label:'Publicado',good:true};
 return {code:'draft',label:'Rascunho',good:false};
}

function buildPageNumbers(current:number,total:number):(number|'ellipsis')[]{
 if(total<=7)return Array.from({length:total},(_,i)=>i+1);
 const pages:(number|'ellipsis')[]=[1];
 const start=Math.max(2,current-1);
 const end=Math.min(total-1,current+1);
 if(start>2)pages.push('ellipsis');
 for(let p=start;p<=end;p++)pages.push(p);
 if(end<total-1)pages.push('ellipsis');
 pages.push(total);
 return pages;
}

function Groups({title,rows,empty}:{title:string;rows:[string,number][];empty:string}){const max=Math.max(1,...rows.map(x=>x[1]));return <section className="master-card"><div className="master-card-title"><div><span className="master-kicker">DISTRIBUIÇÃO</span><h2>{title}</h2></div><BarChart3 size={20}/></div>{rows.length?<div className="master-bars">{rows.slice(0,8).map(([name,n])=><div key={name}><div><span>{name}</span><strong>{n}</strong></div><div className="master-bar"><i style={{width:`${n/max*100}%`}}/></div></div>)}</div>:<p className="master-empty">{empty}</p>}</section>}

export default function MasterPanel(){
 const [theme,setTheme]=useState<'light'|'dark'>('light');
 const [auth,setAuth]=useState<'loading'|'login'|'denied'|'ok'>('loading');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [captcha,setCaptcha]=useState('');
 const [captchaReset,setCaptchaReset]=useState(0);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [data,setData]=useState<Data>({restaurants:[],payments:[]});
 const [section,setSection]=useState<'overview'|'restaurants'|'payments'|'ranking'|'vitrine'|'banners'|'messages'|'emails'|'coupons'>('overview');
 const [extras,setExtras]=useState<Extras>({restrictions:[],plans:[]});
 const [search,setSearch]=useState('');
 const [state,setState]=useState('');
 const [city,setCity]=useState('');
 const [category,setCategory]=useState('');
 const [situation,setSituation]=useState<SituationFilter>('');
 const [sortBy,setSortBy]=useState<SortOption>('newest');
 const [page,setPage]=useState(1);
 const [perPage,setPerPage]=useState<10|25|50>(50);
 const [from,setFrom]=useState('');
 const [to,setTo]=useState(today());
 const [edit,setEdit]=useState<Restaurant|null>(null);
 const [pay,setPay]=useState(false);
 const [payRestaurant,setPayRestaurant]=useState('');
 const [amount,setAmount]=useState('');
 const [paidOn,setPaidOn]=useState(today());
 const [note,setNote]=useState('Até 50 itens');

 async function load(){const {data:d,error:e}=await adminClient().rpc('fooddf_master_dashboard');if(e){setAuth(e.code==='42501'?'denied':'login');setError(e.code==='42501'?'Esta conta não tem acesso ao painel master.':'Não foi possível carregar o painel.');return;}setData(d as Data);const extra=await adminClient().rpc('fooddf_master_extras');if(extra.error){setError('Não foi possível carregar os controles dos restaurantes.');setAuth('denied');return;}setExtras(extra.data as Extras);setAuth('ok');setError('');}
 useEffect(()=>{let active=true;const db=adminClient();void db.auth.getUser().then(({data})=>{if(!active)return;if(data.user)void load();else setAuth('login')});const {data:subscription}=db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){setData({restaurants:[],payments:[]});setAuth('login')}if(event==='SIGNED_IN')setTimeout(()=>{if(active)void load()},0)});return()=>{active=false;subscription.subscription.unsubscribe()}},[]);
 // Notificação de serviços pagos aguardando a equipe (badge no menu), atualizada a cada minuto.
 const [pendingServices,setPendingServices]=useState(0);
 const refreshPendingServices=useCallback(()=>{void adminClient().rpc('fooddf_master_pending_service_requests').then(({data,error})=>{if(!error&&typeof data==='number')setPendingServices(data)})},[]);
 useEffect(()=>{if(auth!=='ok')return;refreshPendingServices();const t=setInterval(refreshPendingServices,60000);return()=>clearInterval(t)},[auth,refreshPendingServices]);
 useEffect(()=>{try{const saved=localStorage.getItem('fooddf-master-theme')||localStorage.getItem('fooddf-theme');if(saved==='dark'||saved==='light')setTheme(saved)}catch{}},[]);
 function toggleTheme(){setTheme(current=>{const next=current==='light'?'dark':'light';try{localStorage.setItem('fooddf-master-theme',next);localStorage.setItem('fooddf-theme',next);document.documentElement.dataset.theme=next;document.documentElement.style.colorScheme=next;}catch{}return next})}
 async function login(e:React.FormEvent){e.preventDefault();setError('');if(TURNSTILE_SITE_KEY&&!captcha){setError('Aguarde a verificação de segurança.');return;}setBusy(true);const {error}=await adminClient().auth.signInWithPassword({email:email.trim(),password,options:{captchaToken:captcha||undefined}});if(error)setError(/captcha/i.test(error.message)?'A verificação de segurança não foi aceita. Tente de novo.':'Confira o e-mail e a senha.');if(TURNSTILE_SITE_KEY)setCaptchaReset(n=>n+1);setBusy(false)}

 const categories=useMemo(()=>{
  const merged=new Set<string>(RESTAURANT_CATEGORIES);
  for(const r of data.restaurants){if(r.cuisine)merged.add(r.cuisine);}
  return [...merged];
 },[data]);

 const cities=useMemo(()=>{
  if(state){
   const byState=new Set<string>(getCitiesForState(state));
   for(const r of data.restaurants){if(r.state===state&&r.city)byState.add(r.city);}
   return [...byState].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  }
  const all=new Set<string>(DF_CITIES);
  for(const r of data.restaurants){if(r.city)all.add(r.city);}
  return [...all].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 },[data,state]);

 const editCities=useMemo(()=>{
  if(!edit)return [];
  const base=getCitiesForState(edit.state||'DF');
  if(edit.city&&!base.includes(edit.city))return [edit.city,...base];
  return base;
 },[edit]);

 const editCategories=useMemo(()=>{
  if(!edit)return [...RESTAURANT_CATEGORIES];
  if(edit.cuisine&&!RESTAURANT_CATEGORIES.includes(edit.cuisine as (typeof RESTAURANT_CATEGORIES)[number])){
   return [edit.cuisine,...RESTAURANT_CATEGORIES];
  }
  return [...RESTAURANT_CATEGORIES];
 },[edit]);

 const regional=useMemo(()=>data.restaurants.filter(r=>(!state||r.state===state)&&(!city||r.city===city)&&(!category||r.cuisine===category)),[data,state,city,category]);
 const regionRestaurants=regional.filter(r=>!extras.restrictions.some(x=>x.restaurant_id===r.id&&x.deleted_at));
 const inRange=(s:string)=>{const d=day(s);return (!from||d>=from)&&(!to||d<=to)};
 const selected=regionRestaurants.filter(r=>inRange(r.created_at));
 const ids=new Set(regional.map(r=>r.id));
 const payments=data.payments.filter(p=>ids.has(p.restaurant_id)&&inRange(p.paid_on));
 const revenue=payments.reduce((n,p)=>n+p.amount,0);
 const groups=(key:'state'|'cuisine')=>Object.entries(selected.reduce<Record<string,number>>((a,r)=>{const k=r[key]||'Não informado';a[k]=(a[k]||0)+1;return a},{})).sort((a,b)=>b[1]-a[1]);

 const filteredAndSorted=useMemo(()=>{
  const q=search.trim().toLocaleLowerCase('pt-BR');
  const list=regional
   .filter(r=>inRange(r.created_at))
   .filter(r=>{
    if(!situation)return true;
    return getRestaurantSituation(r,extras.restrictions).code===situation;
   })
   .filter(r=>{
    if(!q)return true;
    return `${r.name} ${r.city} ${r.state} ${r.cuisine}`.toLocaleLowerCase('pt-BR').includes(q);
   });

  const sorted=[...list];
  sorted.sort((a,b)=>{
   if(sortBy==='most_visits'){
    const vDiff=(b.visits||0)-(a.visits||0);
    if(vDiff!==0)return vDiff;
    return a.name.localeCompare(b.name,'pt-BR');
   }
   if(sortBy==='best_rating'){
    const rDiff=Number(b.avg_rating||0)-Number(a.avg_rating||0);
    if(rDiff!==0)return rDiff;
    const cDiff=(b.reviews_count||0)-(a.reviews_count||0);
    if(cDiff!==0)return cDiff;
    return a.name.localeCompare(b.name,'pt-BR');
   }
   if(sortBy==='alpha_asc'){
    return a.name.localeCompare(b.name,'pt-BR');
   }
   if(sortBy==='alpha_desc'){
    return b.name.localeCompare(a.name,'pt-BR');
   }
   if(sortBy==='category_asc'){
    const catDiff=(a.cuisine||'').localeCompare(b.cuisine||'','pt-BR');
    if(catDiff!==0)return catDiff;
    return a.name.localeCompare(b.name,'pt-BR');
   }
   return b.created_at.localeCompare(a.created_at);
  });
  return sorted;
 },[regional,from,to,situation,search,sortBy,extras.restrictions]);

 // Reset página ao mudar qualquer filtro
 useEffect(()=>{setPage(1)},[search,state,city,category,situation,sortBy,from,to,perPage]);

 const totalPages=Math.max(1,Math.ceil(filteredAndSorted.length/perPage));
 const safePage=Math.min(page,totalPages);
 const pagedRestaurants=useMemo(()=>{
  const start=(safePage-1)*perPage;
  return filteredAndSorted.slice(start,start+perPage);
 },[filteredAndSorted,safePage,perPage]);
 const pageNumbers=useMemo(()=>buildPageNumbers(safePage,totalPages),[safePage,totalPages]);

 function clearAllFilters(){
  setFrom('');
  setTo(today());
  setState('');
  setCity('');
  setCategory('');
  setSituation('');
  setSortBy('newest');
  setSearch('');
  setPage(1);
 }

 async function saveRestaurant(e:React.FormEvent){e.preventDefault();if(!edit)return;setBusy(true);setError('');const {error:e2}=await adminClient().rpc('fooddf_master_update_restaurant',{rid:edit.id,fields:{name:edit.name,city:edit.city,state:edit.state,cuisine:edit.cuisine,address:edit.address,whatsapp:normalizeWhatsApp(edit.whatsapp||''),status:edit.status,active:edit.active}});if(e2)setError(e2.message);else{setEdit(null);await load();setNotice('Estabelecimento atualizado e sincronizado com o painel do restaurante.')}setBusy(false)}
 async function addPayment(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');const cents=Math.round(Number(amount.replace(',','.'))*100);const {error:e2}=await adminClient().rpc('fooddf_master_add_payment',{rid:payRestaurant,amount_cents:cents,payment_date:paidOn,description:note});if(e2)setError(e2.message);else{setPay(false);setAmount('');setNote('Até 50 itens');await load();setNotice('Pagamento registrado.')}setBusy(false)}

 if(auth==='loading')return <div className="admin-auth">Carregando painel…</div>;
 if(auth!=='ok')return <div className="admin-auth"><a href="/" className="admin-wordmark" aria-label="FOODDF Master" style={{display:'inline-flex',alignItems:'center',gap:'8px'}}><Image src="/images/home/fooddf-logo-hd.webp" alt="FOODDF" width={156} height={42} quality={95} style={{height:'38px',width:'auto',display:'block'}}/><span>MASTER</span></a><section className="admin-auth-card"><div className="admin-auth-icon"><ShieldCheck size={32}/></div><h1>{auth==='denied'?'Acesso restrito':'Acesso master'}</h1><p>{auth==='denied'?'Esta conta não possui permissão para administrar a plataforma.':'Entre com a conta administradora da plataforma.'}</p>{error&&<div className="admin-alert" role="alert">{error}</div>}{auth==='denied'?<button className="button primary wide" onClick={()=>void adminClient().auth.signOut()}>Entrar com outra conta</button>:<form onSubmit={login}><label className="master-label">E-mail<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="master-label">Senha<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><Turnstile onToken={setCaptcha} resetKey={captchaReset} className="auth-captcha"/><button className="button primary wide" disabled={busy}>Entrar no painel</button><a className="admin-auth-back" href="/painel">Recuperar minha senha</a></form>}</section></div>;

 return <div className="master-shell" data-theme={theme}><aside className="master-sidebar"><a className="master-logo" href="/" aria-label="FOODDF Master" style={{display:'inline-flex',alignItems:'center',gap:'6px'}}><Image src={theme==='dark'?'/images/home/fooddf-logo-white-hd.webp':'/images/home/fooddf-logo-hd.webp'} alt="FOODDF" width={124} height={33} quality={95} style={{height:'30px',width:'auto',display:'block'}}/><small>MASTER</small></a><p>GESTÃO DA PLATAFORMA</p><nav aria-label="Menu master">{([{key:'overview',label:'Visão geral',Icon:BarChart3},{key:'restaurants',label:'Restaurantes',Icon:Store},{key:'payments',label:'Serviços e Planos',Icon:CreditCard},{key:'vitrine',label:'Vitrine do site',Icon:LayoutGrid},{key:'banners',label:'Banners',Icon:ImageIcon},{key:'ranking',label:'Top 20 vendas',Icon:Trophy},{key:'messages',label:'Mensagens',Icon:MessagesSquare},{key:'emails',label:'E-mails',Icon:Mail},{key:'coupons',label:'Cupons',Icon:TicketPercent}] as const).map(({key,label,Icon})=><button key={key} className={section===key?'active':''} onClick={()=>{setSection(key);setNotice('');setError('')}}><Icon size={19}/>{label}{key==='payments'&&pendingServices>0&&<span className="master-nav-badge" aria-label={`${pendingServices} pedido(s) de serviço aguardando`}>{pendingServices}</span>}</button>)}</nav><div className="master-side-bottom"><button type="button" onClick={toggleTheme} aria-label={theme==='light'?'Ativar tema escuro':'Ativar tema claro'}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>} {theme==='light'?'Tema escuro':'Tema claro'}</button><a href="/" target="_blank">Ver FOODDF <ExternalLink size={15}/></a><button onClick={()=>void adminClient().auth.signOut()}><LogOut size={17}/> Sair</button></div></aside><main className="master-main"><header className="master-header"><div><span className="master-kicker">FOODDF / {section==='overview'?'VISÃO GERAL':section==='restaurants'?'RESTAURANTES':section==='payments'?'SERVIÇOS E PLANOS':section==='vitrine'?'VITRINE DO SITE':section==='ranking'?'TOP 20 VENDAS':section==='banners'?'BANNERS':section==='emails'?'E-MAILS':section==='coupons'?'CUPONS':'MENSAGENS'}</span><h1>{section==='overview'?'Visão geral':section==='restaurants'?'Restaurantes':section==='payments'?'Serviços e Planos':section==='vitrine'?'Vitrine do site':section==='ranking'?'Top 20 vendas':section==='banners'?'Banners':section==='emails'?'Central de e-mails':section==='coupons'?'Cupons de desconto':'Mensagens'}</h1><p>Acompanhe e gerencie sua plataforma em um só lugar.</p></div><div className="master-user"><ShieldCheck size={18}/> Administrador master</div></header>
 {error&&<div className="admin-alert" role="alert">{error}</div>}{notice&&<div className="master-notice" role="status">{notice}</div>}
 {section!=='banners'&&section!=='vitrine'&&section!=='messages'&&section!=='emails'&&section!=='coupons'&&<>
  <section className="master-filters" aria-label="Filtros da dashboard">
   <label>De<input type="date" value={from} max={to||undefined} onChange={e=>setFrom(e.target.value)}/></label>
   <label>Até<input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)}/></label>
   <label>Estado<select aria-label="Estado" value={state} onChange={e=>{setState(e.target.value);setCity('')}}><option value="">Todos os estados</option>{states.map(([uf,name])=><option key={uf} value={uf}>{name} ({uf})</option>)}</select></label>
   <label>Cidade<select aria-label="Cidade" value={city} onChange={e=>setCity(e.target.value)}><option value="">Todas as cidades</option>{cities.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
   <label>Categoria<select aria-label="Categoria" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas as categorias</option>{categories.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
   {section==='restaurants'&&(
    <label>
     Situação
     <select aria-label="Situação" value={situation} onChange={e=>setSituation(e.target.value as SituationFilter)}>
      <option value="">Todas as situações</option>
      <option value="published">Publicado</option>
      <option value="draft">Rascunho</option>
      <option value="inactive">Inativo</option>
      <option value="blocked">Bloqueado</option>
      <option value="deleted">Excluído</option>
     </select>
    </label>
   )}
   <button type="button" onClick={clearAllFilters}><RefreshCw size={15}/> Limpar</button>
  </section>
  <p className="master-filter-note">Período aplicado à data de cadastro e à data dos pagamentos. Use os filtros de estado, cidade, categoria, situação e ordenação para refinar.</p>
 </>}

 {section==='overview'&&<div className="master-fade"><div className="master-stats two"><article><span><Building2/></span><p>Restaurantes cadastrados</p><strong>{regionRestaurants.length}</strong><small>{selected.length} no período</small></article><article><span className="green"><Users/></span><p>Publicados e ativos</p><strong>{regionRestaurants.filter(r=>r.active&&r.status==='published').length}</strong><small>Estabelecimentos visíveis</small></article></div><div className="master-chart-grid"><Groups title="Restaurantes por estado" rows={groups('state')} empty="Nenhum cadastro neste período."/><Groups title="Restaurantes por categoria" rows={groups('cuisine')} empty="Nenhuma categoria neste período."/></div><section className="master-card master-latest"><div className="master-card-title"><div><span className="master-kicker">ACOMPANHAMENTO</span><h2>Cadastros recentes</h2></div><button onClick={()=>setSection('restaurants')}>Ver todos →</button></div><RestaurantTable rows={selected.slice(0,5)} restrictions={extras.restrictions} onEdit={setEdit}/></section></div>}

 {section==='restaurants'&&(
  <section className="master-card master-fade">
   <div className="master-card-title">
    <div>
     <span className="master-kicker">ESTABELECIMENTOS</span>
     <h2>Gerenciar restaurantes</h2>
     <p>
      {filteredAndSorted.length} resultado(s) encontrado(s) · Exibindo até {perPage} restaurantes por página
     </p>
    </div>
   </div>

   {/* Pílulas rápidas de ordenação / filtragem */}
   <div className="master-quick-sorts" role="group" aria-label="Ordenação rápida de restaurantes">
    <button type="button" className={sortBy==='newest'?'active':''} onClick={()=>setSortBy('newest')}>
     Mais recentes
    </button>
    <button type="button" className={sortBy==='most_visits'?'active':''} onClick={()=>setSortBy('most_visits')}>
     <Eye size={14}/> Mais visitas
    </button>
    <button type="button" className={sortBy==='best_rating'?'active':''} onClick={()=>setSortBy('best_rating')}>
     <Star size={14}/> Avaliação de pedido
    </button>
    <button type="button" className={sortBy==='alpha_asc'?'active':''} onClick={()=>setSortBy('alpha_asc')}>
     <ArrowDownAZ size={14}/> Ordem alfabética (A–Z)
    </button>
    <button type="button" className={sortBy==='category_asc'?'active':''} onClick={()=>setSortBy('category_asc')}>
     Por categoria
    </button>
   </div>

   {/* Barra interna de busca, situação, ordenação completa e limite por página */}
   <div className="master-restaurants-toolbar">
    <label className="master-search" style={{marginBottom:0,flex:'1 1 260px',maxWidth:'none'}}>
     <Search size={18}/>
     <input
      placeholder="Buscar por nome, cidade, estado ou categoria…"
      value={search}
      onChange={e=>setSearch(e.target.value)}
     />
     {search&&(
      <button type="button" onClick={()=>setSearch('')} aria-label="Limpar busca">
       <X size={15}/>
      </button>
     )}
    </label>

    <label className="master-inline-select">
     <span>Situação</span>
     <select aria-label="Filtrar por situação" value={situation} onChange={e=>setSituation(e.target.value as SituationFilter)}>
      <option value="">Todas</option>
      <option value="published">Publicado</option>
      <option value="draft">Rascunho</option>
      <option value="inactive">Inativo</option>
      <option value="blocked">Bloqueado</option>
      <option value="deleted">Excluído</option>
     </select>
    </label>

    <label className="master-inline-select">
     <span>Ordenar por</span>
     <select aria-label="Ordenar restaurantes" value={sortBy} onChange={e=>setSortBy(e.target.value as SortOption)}>
      <option value="newest">Cadastro mais recente</option>
      <option value="most_visits">Mais visitas</option>
      <option value="best_rating">Melhor avaliação de pedido</option>
      <option value="alpha_asc">Ordem alfabética (A–Z)</option>
      <option value="alpha_desc">Ordem alfabética (Z–A)</option>
      <option value="category_asc">Categoria (A–Z)</option>
     </select>
    </label>

    <label className="master-inline-select">
     <span>Por página</span>
     <select
      aria-label="Restaurantes por página"
      value={perPage}
      onChange={e=>setPerPage(Number(e.target.value) as 10|25|50)}
     >
      <option value={10}>10 por página</option>
      <option value={25}>25 por página</option>
      <option value={50}>50 por página</option>
     </select>
    </label>
   </div>

   <RestaurantTable rows={pagedRestaurants} restrictions={extras.restrictions} onEdit={setEdit} showMetrics/>

   {/* Paginação numérica de até 50 restaurantes por página */}
   <nav className="master-pagination" aria-label="Paginação de restaurantes">
    <span className="master-pagination-info">
     {filteredAndSorted.length>0
      ?`Exibindo ${(safePage-1)*perPage+1}–${Math.min(safePage*perPage,filteredAndSorted.length)} de ${filteredAndSorted.length} restaurante(s) · Página ${safePage} de ${totalPages}`
      :'0 restaurantes encontrados'}
    </span>
    <div className="master-pagination-pages">
     <button
      type="button"
      className="master-page-btn"
      disabled={safePage<=1}
      onClick={()=>setPage(p=>Math.max(1,p-1))}
      aria-label="Página anterior"
     >
      <ChevronLeft size={16}/> Anterior
     </button>
     {pageNumbers.map((item,idx)=>
      item==='ellipsis'?(
       <span key={`el-${idx}`} className="master-page-ellipsis" aria-hidden="true">…</span>
      ):(
       <button
        key={item}
        type="button"
        className={`master-page-num ${safePage===item?'active':''}`}
        aria-current={safePage===item?'page':undefined}
        onClick={()=>setPage(item)}
       >
        {item}
       </button>
      )
     )}
     <button
      type="button"
      className="master-page-btn"
      disabled={safePage>=totalPages}
      onClick={()=>setPage(p=>Math.min(totalPages,p+1))}
      aria-label="Próxima página"
     >
      Próxima <ChevronRight size={16}/>
     </button>
    </div>
   </nav>
  </section>
 )}

 {section==='payments'&&<div className="master-fade"><ServicePlanOrdersManager restaurants={data.restaurants.filter(r=>!extras.restrictions.some(x=>x.restaurant_id===r.id&&x.deleted_at))} onChanged={()=>{void load();refreshPendingServices()}}/><div className="master-pay-top"><section className="master-card"><span className="master-kicker">VALOR RECEBIDO NO PERÍODO</span><h2 className="master-amount">{brl(revenue)}</h2><p>Pagamentos aprovados no Mercado Pago e registrados manualmente, já sem os estornos.</p></section><section className="master-card"><span className="master-kicker">PLANOS E SERVIÇOS ATIVOS</span><h2 className="master-amount">{extras.plans.filter(p=>(p.plan_tier&&p.plan_tier!=='none')||(p.active_services&&p.active_services.length>0)).length}</h2><p>Restaurantes com plano mensal ou serviço ativo liberado pelo painel Master.</p><button className="master-primary" onClick={()=>setPay(true)}><Plus size={17}/> Registrar pagamento</button></section></div><section className="master-card"><div className="master-card-title"><div><span className="master-kicker">FINANCEIRO</span><h2>Pagamentos confirmados</h2></div></div>{payments.length?<div className="master-table-wrap"><table><thead><tr><th>Data</th><th>Restaurante</th><th>Descrição</th><th>Valor</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td>{date(p.paid_on)}</td><td>{data.restaurants.find(r=>r.id===p.restaurant_id)?.name||'Restaurante'}</td><td>{p.source==='mercadopago'?<span className="master-status good" style={{marginRight:'8px'}}>Mercado Pago</span>:<span className="master-status" style={{marginRight:'8px'}}>Manual</span>}{p.note||'—'}</td><td><strong>{brl(p.amount)}</strong></td></tr>)}</tbody></table></div>:<p className="master-empty">Nenhum pagamento confirmado registrado neste período.</p>}</section></div>}
 {section==='vitrine'&&<SiteVitrineManager restaurants={data.restaurants.filter(r=>!extras.restrictions.some(x=>x.restaurant_id===r.id&&x.deleted_at))}/>}
 {section==='ranking'&&<Ranking from={from} to={to} state={state} city={city} category={category}/>}
 {section==='banners'&&<Banners/>}
 {section==='emails'&&<EmailCenter/>}
 {section==='coupons'&&<CouponsManager/>}
 {section==='messages'&&<SupportPanel side="master" restaurants={data.restaurants.filter(r=>!extras.restrictions.some(x=>x.restaurant_id===r.id&&x.deleted_at))}/>}
 <footer>FOODDF MASTER · Dados da plataforma</footer></main>
 {edit&&<div className="master-modal-shade" onClick={()=>setEdit(null)}><section className="master-modal" role="dialog" aria-modal="true" aria-label="Editar restaurante" onClick={e=>e.stopPropagation()}><button className="master-close" onClick={()=>setEdit(null)} aria-label="Fechar"><X/></button><h2>Editar estabelecimento</h2><p>Atualize os dados e os serviços/planos. Tudo será refletido automaticamente no painel do restaurante.</p><form onSubmit={saveRestaurant}><label className="master-label">Nome<input required value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label><div className="master-two"><label className="master-label">Estado<select aria-label="Estado do estabelecimento" value={edit.state} onChange={e=>{const nextState=e.target.value;const stateCities=getCitiesForState(nextState);const defaultCity=nextState==='DF'?'Brasília':(stateCities[0]||'');setEdit({...edit,state:nextState,city:defaultCity});}}>{states.map(([uf,n])=><option key={uf} value={uf}>{n}</option>)}</select></label><label className="master-label">Cidade<select aria-label="Cidade do estabelecimento" required value={edit.city} onChange={e=>setEdit({...edit,city:e.target.value})}>{editCities.map(c=><option key={c} value={c}>{c}</option>)}</select></label></div><label className="master-label">Categoria<select aria-label="Categoria do estabelecimento" value={edit.cuisine||'Restaurante'} onChange={e=>setEdit({...edit,cuisine:e.target.value})}>{editCategories.map(c=><option key={c} value={c}>{c}</option>)}</select></label><label className="master-label">Endereço<input value={edit.address} onChange={e=>setEdit({...edit,address:e.target.value})}/></label><label className="master-label">WhatsApp<input type="tel" value={formatContactPhone(edit.whatsapp||'')} onChange={e=>setEdit({...edit,whatsapp:formatContactPhone(e.target.value)})}/></label><label className="master-label">Visibilidade<select value={edit.status} onChange={e=>setEdit({...edit,status:e.target.value})}><option value="draft">Rascunho</option><option value="published">Publicado</option></select></label><label className="master-checkbox"><input type="checkbox" checked={edit.active} onChange={e=>setEdit({...edit,active:e.target.checked})}/> Estabelecimento ativo</label>{error&&<p role="alert" className="master-error">{error}</p>}<button className="master-primary wide" disabled={busy}>Salvar alterações</button></form><RestaurantControls id={edit.id} name={edit.name} onChange={()=>{void load()}}/></section></div>}
 {pay&&<div className="master-modal-shade" onClick={()=>setPay(false)}><section className="master-modal" role="dialog" aria-modal="true" aria-label="Registrar pagamento" onClick={e=>e.stopPropagation()}><button className="master-close" onClick={()=>setPay(false)} aria-label="Fechar"><X/></button><h2>Registrar pagamento</h2><p>Registre somente pagamentos de plano ou serviço já confirmados.</p><form onSubmit={addPayment}><label className="master-label">Restaurante<select aria-label="Restaurante" required value={payRestaurant} onChange={e=>setPayRestaurant(e.target.value)}><option value="">Selecione o restaurante</option>{data.restaurants.map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label><label className="master-label">Valor recebido (R$)<input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="master-label">Data do pagamento<input required type="date" max={today()} value={paidOn} onChange={e=>setPaidOn(e.target.value)}/></label><label className="master-label">Descrição<input maxLength={200} value={note} placeholder="Ex.: Até 50 itens / Destaque do restaurante" onChange={e=>setNote(e.target.value)}/></label>{error&&<p role="alert" className="master-error">{error}</p>}<button className="master-primary wide" disabled={busy}>Confirmar registro</button></form></section></div>}</div>
}

function RestaurantTable({
 rows,
 onEdit,
 restrictions,
 showMetrics=false,
}:{
 rows:Restaurant[];
 restrictions:Restriction[];
 onEdit:(r:Restaurant)=>void;
 showMetrics?:boolean;
}){
 return rows.length?(
  <div className="master-table-wrap">
   <table>
    <thead>
     <tr>
      <th>Restaurante</th>
      <th>Região</th>
      <th>Categoria</th>
      {showMetrics&&<th>Visitas</th>}
      {showMetrics&&<th>Avaliação</th>}
      <th>Cadastro</th>
      <th>Situação</th>
      <th></th>
     </tr>
    </thead>
    <tbody>
     {rows.map(r=>{
      const sit=getRestaurantSituation(r,restrictions);
      const visits=r.visits||0;
      const revCount=r.reviews_count||0;
      const avg=Number(r.avg_rating||0);
      return (
       <tr key={r.id}>
        <td>
         <div className="master-store">
          <span><Store size={18}/></span>
          <div>
           <strong>{r.name}</strong>
           <small>{r.is_demo?'Demonstração':'Estabelecimento'}</small>
          </div>
         </div>
        </td>
        <td><MapPin size={14}/> {r.city} / {r.state}</td>
        <td>{r.cuisine||'—'}</td>
        {showMetrics&&(
         <td>
          <span className="master-metric-badge">
           <Eye size={13}/> {visits}
          </span>
         </td>
        )}
        {showMetrics&&(
         <td>
          {revCount>0?(
           <span className="master-rating-badge">
            <Star size={13} fill="#f59e0b" color="#f59e0b"/>
            {avg.toFixed(1).replace('.',',')} <small>({revCount})</small>
           </span>
          ):(
           <span className="master-muted-dash">—</span>
          )}
         </td>
        )}
        <td>{date(day(r.created_at))}</td>
        <td><span className={`master-status ${sit.good?'good':''}`}>{sit.label}</span></td>
        <td>
         <div className="master-actions">
          <button className="master-edit" onClick={()=>onEdit({...r})}>Gerenciar</button>
          <a className="master-edit" href={`/painel?restaurant=${encodeURIComponent(r.id)}`} target="_blank" rel="noreferrer">
           Cardápio e configurações ↗
          </a>
         </div>
        </td>
       </tr>
      );
     })}
    </tbody>
   </table>
  </div>
 ):(
  <p className="master-empty">Nenhum restaurante encontrado para os filtros selecionados.</p>
 );
}
