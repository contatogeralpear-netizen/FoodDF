'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarClock, CheckCircle2, Clock3, Info, Pencil, Plus, RotateCcw, Search, Sparkles, Star, Store, Trash2, Upload, X } from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { demoRestaurant, MASTER_PLAN_OPTIONS, MASTER_SERVICE_OPTIONS, RESTAURANT_CATEGORIES } from '@/lib/domain';
import {
  convertFileToWebp,
  DEFAULT_BUSCAS_HERO_BANNER,
  DEFAULT_CRAVINGS_CATEGORIES,
  DEFAULT_HOME_HERO_BANNER,
  type CravingCategoryItem,
  type SiteBannerItem,
} from '@/lib/vitrine';

type Restriction={restaurant_id:string;blocked:boolean;deleted_at:string|null};
type Assignment={restaurant_id:string;plan:string;plan_tier?:string;item_limit?:number|null;active_services?:string[]};
type Extras={restrictions:Restriction[];plans:Assignment[]};
type SubscriptionState={plan_tier:string;item_limit:number|null;active_services:string[]};
type Ranked={id:string;name:string;city:string;state:string;cuisine:string;sales:number;total:number};
export type MasterRestaurantItem={
 id:string;
 name:string;
 slug:string;
 city:string;
 state:string;
 cuisine:string;
 status:string;
 active:boolean;
 is_demo:boolean;
 cover_url?:string|null;
 delivery_fee?:number;
 avg_rating?:number;
 reviews_count?:number;
};

export interface ServicePlanOrderRow {
 id:string;
 restaurant_id:string;
 restaurant_name:string;
 restaurant_city:string;
 restaurant_state:string;
 restaurant_cuisine:string;
 restaurant_whatsapp:string|null;
 offer_id:string;
 offer_kind:'plan'|'service';
 offer_title:string;
 price_label:string;
 status:'requested'|'active'|'expired'|'removed'|'completed'|'cancelled';
 starts_on:string|null;
 expires_on:string|null;
 notes:string;
 requested_at:string;
 updated_at:string;
 completed_at?:string|null;
 cancelled_at?:string|null;
 payment?:{amount:number;status:string;paid_online:boolean;coupon_code:string|null}|null;
}

const brl=(cents:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((cents||0)/100);

function resolvePreviewCover(r:MasterRestaurantItem):string{
 if(r.cover_url&&r.cover_url.startsWith('https://'))return r.cover_url;
 const c=(r.cuisine||'').toLocaleLowerCase('pt-BR');
 if(c.includes('pizza'))return '/images/buscas/card-pizzaria-praca.webp';
 if(c.includes('hamb')||c.includes('burger')||c.includes('lanche'))return '/images/buscas/card-lanches-vila.webp';
 if(c.includes('açaí')||c.includes('acai'))return '/images/home/cat-acai.webp';
 if(c.includes('doce')||c.includes('confeitaria')||c.includes('bolo'))return '/images/home/cat-doces.webp';
 return '/images/buscas/card-restaurante-ipe.webp';
}
const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);

export function RestaurantControls({id,name,onChange}:{id:string;name:string;onChange:()=>void}){
 const [details,setDetails]=useState<Extras>({restrictions:[],plans:[]});
 const [sub,setSub]=useState<SubscriptionState>({plan_tier:'none',item_limit:10,active_services:[]});
 const [selectedOption,setSelectedOption]=useState('plan:none');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');

 async function load(){
  const db=adminClient();
  const [extra,subRes]=await Promise.all([
   db.rpc('fooddf_master_extras'),
   db.rpc('fooddf_restaurant_services_plans',{rid:id}),
  ]);
  if(extra.error||subRes.error){
   setError('Não foi possível carregar os controles.');
   return;
  }
  setDetails(extra.data as Extras);
  const s=(subRes.data||{}) as Partial<SubscriptionState>;
  const tier=typeof s.plan_tier==='string'&&s.plan_tier?s.plan_tier:'none';
  const services=Array.isArray(s.active_services)?s.active_services.map(String):[];
  const limit=s.item_limit===null?null:typeof s.item_limit==='number'?s.item_limit:10;
  setSub({plan_tier:tier,item_limit:limit,active_services:services});
  setSelectedOption(`plan:${tier}`);
 }

 useEffect(()=>{void load()},[id]);

 const restriction=details.restrictions.find(r=>r.restaurant_id===id);
 const currentPlanLabel=MASTER_PLAN_OPTIONS.find(p=>p.id===sub.plan_tier)?.label||MASTER_PLAN_OPTIONS[0].label;

 async function restrict(action:'block'|'unblock'|'delete'|'restore'){
  const labels={block:`Bloquear ${name}? O estabelecimento sairá do catálogo.`,unblock:`Desbloquear ${name}? Você poderá reativá-lo no cadastro.`,delete:`Excluir ${name}? Ele sairá do catálogo e do painel do dono. Os dados serão preservados para recuperação.`,restore:`Restaurar ${name}? O estabelecimento permanecerá inativo até ser reativado.`};
  if(!window.confirm(labels[action]))return;
  setBusy(true);setError('');setNotice('');
  const {error}=await adminClient().rpc('fooddf_master_restrict',{rid:id,action});
  if(error)setError(error.message);
  else{await load();onChange();setNotice('Situação atualizada.')}
  setBusy(false);
 }

 async function saveServicesPlans(){
  setBusy(true);setError('');setNotice('');
  const {data,error}=await adminClient().rpc('fooddf_master_set_services_plans',{
   rid:id,
   selected_option:selectedOption,
   remove_service:null,
  });
  if(error){
   setError(error.message);
  }else{
   if(data&&typeof data==='object'){
    const s=data as Partial<SubscriptionState>;
    setSub({
     plan_tier:typeof s.plan_tier==='string'?s.plan_tier:'none',
     item_limit:s.item_limit===null?null:typeof s.item_limit==='number'?s.item_limit:10,
     active_services:Array.isArray(s.active_services)?s.active_services.map(String):[],
    });
   }
   await load();
   onChange();
   const isService=selectedOption.startsWith('service:');
   setNotice(isService?'Serviço ativado e exibido no painel do restaurante.':'Plano atualizado e limite de itens sincronizado no painel do restaurante.');
  }
  setBusy(false);
 }

 async function removeActiveService(serviceId:string){
  setBusy(true);setError('');setNotice('');
  const {error}=await adminClient().rpc('fooddf_master_set_services_plans',{
   rid:id,
   selected_option:'',
   remove_service:serviceId,
  });
  if(error)setError(error.message);
  else{
   await load();
   onChange();
   setNotice('Serviço removido do restaurante.');
  }
  setBusy(false);
 }

 return <div className="master-controls">
  <h3>Serviços e Planos</h3>
  <label className="master-label">
   Selecionar Serviço ou Plano
   <select aria-label="Serviços e Planos" value={selectedOption} onChange={e=>setSelectedOption(e.target.value)}>
    <optgroup label="Planos mensais de cadastro de itens">
     {MASTER_PLAN_OPTIONS.map(opt=>(
      <option key={opt.id} value={`plan:${opt.id}`}>{opt.label}</option>
     ))}
    </optgroup>
    <optgroup label="Serviços para o restaurante">
     {MASTER_SERVICE_OPTIONS.map(svc=>(
      <option key={svc.id} value={`service:${svc.id}`}>
       {svc.label}{sub.active_services.includes(svc.id)?' (Ativo)':''}
      </option>
     ))}
    </optgroup>
   </select>
  </label>
  <button type="button" className="master-outline" disabled={busy} onClick={()=>void saveServicesPlans()}>
   {selectedOption.startsWith('service:')?'Ativar serviço no restaurante':'Salvar plano no restaurante'}
  </button>

  <div className="master-active-summary">
   <div className="master-active-row">
    <CheckCircle2 size={15}/>
    <span><strong>Plano ativo:</strong> {currentPlanLabel} ({sub.item_limit===null?'itens ilimitados':`limite de ${sub.item_limit} itens`})</span>
   </div>
   {sub.active_services.length>0&&(
    <div className="master-active-services">
     <small><Sparkles size={13}/> Serviços contratados/ativos:</small>
     <div className="master-service-chips">
      {sub.active_services.map(svcId=>{
       const label=MASTER_SERVICE_OPTIONS.find(x=>x.id===svcId)?.shortLabel||svcId;
       return (
        <span key={svcId} className="master-service-chip">
         {label}
         <button type="button" disabled={busy} aria-label={`Remover ${label}`} title="Remover serviço" onClick={()=>void removeActiveService(svcId)}>
          <X size={13}/>
         </button>
        </span>
       );
      })}
     </div>
    </div>
   )}
  </div>

  <p>As alterações feitas aqui são aplicadas imediatamente no painel administrativo do restaurante.</p>
  <p><strong>Situação: </strong>{restriction?.deleted_at?'Excluído':restriction?.blocked?'Bloqueado':'Sem bloqueio'}</p>
  <div className="master-control-buttons">{restriction?.deleted_at?<button type="button" className="master-outline" disabled={busy} onClick={()=>void restrict('restore')}>Restaurar restaurante</button>:<><button type="button" className="master-outline" disabled={busy} onClick={()=>void restrict(restriction?.blocked?'unblock':'block')}>{restriction?.blocked?'Desbloquear restaurante':'Bloquear restaurante'}</button><button type="button" className="master-danger" disabled={busy} onClick={()=>void restrict('delete')}>Excluir restaurante</button></>}</div>
  {error&&<p role="alert" className="master-error">{error}</p>}
  {notice&&<p role="status" className="master-notice" style={{marginTop:'10px'}}>{notice}</p>}
 </div>;
}

export function Ranking({from,to,state,city,category}:{from:string;to:string;state:string;city:string;category:string}){
 const [rows,setRows]=useState<Ranked[]>([]);const [error,setError]=useState('');const [loading,setLoading]=useState(true);
 useEffect(()=>{let current=true;setLoading(true);void adminClient().rpc('fooddf_master_top20',{date_from:from||null,date_to:to||null,uf:state,municipality:city,category}).then(({data,error})=>{if(!current)return;setLoading(false);if(error)setError('Não foi possível carregar o ranking.');else{setError('');setRows(data as Ranked[])}});return()=>{current=false}},[from,to,state,city,category]);
 return <section className="master-card master-fade"><span className="master-kicker">DESEMPENHO DOS RESTAURANTES</span><h2>Top 20 · Pedidos concluídos</h2><p>Ranking por quantidade de pedidos concluídos registrados no FOODDF. Pedidos enviados apenas pelo WhatsApp não são contabilizados.</p>{error?<p className="master-error" role="alert">{error}</p>:loading?<p className="master-empty">Carregando ranking…</p>:rows.length?<div className="master-table-wrap"><table><thead><tr><th>Posição</th><th>Restaurante</th><th>Região</th><th>Pedidos concluídos</th><th>Valor dos pedidos</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.id}><td>#{i+1}</td><td><strong>{r.name}</strong></td><td>{r.city} / {r.state}</td><td>{r.sales}</td><td>{money(r.total)}</td></tr>)}</tbody></table></div>:<p className="master-empty">Ainda não há pedidos concluídos registrados para os filtros selecionados.</p>}</section>;
}

/**
 * Gerenciador de Vitrine:
 * 1) Seção "Escolha pelo que deu vontade" (imagens 1:1, texto e link de redirecionamento)
 * 2) Seção "Restaurantes em Brasília" (busca + até 3 menus suspensos)
 */
export function SiteVitrineManager({restaurants}:{restaurants:MasterRestaurantItem[]}){
 const [cravings,setCravings]=useState<CravingCategoryItem[]>(DEFAULT_CRAVINGS_CATEGORIES);
 const [slots,setSlots]=useState<[string,string,string]>(['','','']);
 const [searchRest,setSearchRest]=useState('');
 const [busyCravings,setBusyCravings]=useState(false);
 const [busyFeatured,setBusyFeatured]=useState(false);
 const [uploadingId,setUploadingId]=useState<string|null>(null);
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');

 const availableRestaurants=useMemo(()=>{
  const list=[...restaurants];
  if(!list.some(r=>r.id===demoRestaurant.id)){
   list.push({
    id:demoRestaurant.id,
    name:demoRestaurant.name,
    slug:demoRestaurant.slug,
    city:demoRestaurant.city,
    state:demoRestaurant.state,
    cuisine:demoRestaurant.cuisine||'Hamburgueria',
    status:'published',
    active:true,
    is_demo:true,
   });
  }
  return list.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 },[restaurants]);

 const filteredOptions=useMemo(()=>{
  const q=searchRest.trim().toLocaleLowerCase('pt-BR');
  if(!q)return availableRestaurants;
  return availableRestaurants.filter(r=>
   `${r.name} ${r.city} ${r.state} ${r.cuisine}`.toLocaleLowerCase('pt-BR').includes(q)
  );
 },[availableRestaurants,searchRest]);

 useEffect(()=>{
  let alive=true;
  const db=adminClient();
  void db.from('site_vitrine_config').select('key,value').in('key',['cravings_categories','featured_brasilia_restaurants']).then(({data,error})=>{
   if(!alive||error||!Array.isArray(data))return;
   const cRow=data.find(x=>x.key==='cravings_categories');
   if(cRow&&Array.isArray(cRow.value)&&cRow.value.length>0){
    setCravings(cRow.value as CravingCategoryItem[]);
   }
   const fRow=data.find(x=>x.key==='featured_brasilia_restaurants');
   if(fRow&&Array.isArray(fRow.value)){
    const arr=fRow.value.map(String);
    setSlots([arr[0]||'',arr[1]||'',arr[2]||'']);
   }
  });
  return()=>{alive=false};
 },[]);

 function updateCraving(id:string,patch:Partial<CravingCategoryItem>){
  setCravings(old=>old.map(item=>item.id===id?{...item,...patch}:item));
 }

 async function handleUploadSquareImage(id:string,rawFile:File|null){
  if(!rawFile)return;
  if(!['image/jpeg','image/png','image/webp'].includes(rawFile.type)||rawFile.size>5*1024*1024){
   setError('Envie uma imagem WebP, PNG ou JPG de até 5 MB.');
   return;
  }
  setError('');setNotice('');setUploadingId(id);
  try{
   const webpFile=await convertFileToWebp(rawFile,{squareSize:800,quality:0.9});
   const db=adminClient();
   const path=`cravings/${id}-${crypto.randomUUID()}.webp`;
   const up=await db.storage.from('platform-banners').upload(path,webpFile,{contentType:'image/webp',upsert:true});
   if(up.error)throw up.error;
   const publicUrl=db.storage.from('platform-banners').getPublicUrl(path).data.publicUrl;
   updateCraving(id,{image:publicUrl});
   setNotice('Imagem convertida para formato 1:1 WebP HD! Clique em Salvar seção para publicar.');
  }catch(e){
   setError(e instanceof Error?e.message:'Não foi possível enviar a imagem 1:1.');
  }finally{
   setUploadingId(null);
  }
 }

 function addCravingCard(){
  const newId=`cat-${crypto.randomUUID().slice(0,6)}`;
  setCravings(old=>[
   ...old,
   {
    id:newId,
    label:'Nova categoria',
    category:'Lanchonete',
    link:'/buscas?categoria=Lanchonete',
    image:'/images/home/cat-hamburgueres.webp',
    alt:'Nova categoria no FOODDF',
   },
  ]);
 }

 function removeCravingCard(id:string){
  if(cravings.length<=1){
   setError('Mantenha pelo menos 1 card na seção.');
   return;
  }
  setCravings(old=>old.filter(c=>c.id!==id));
 }

 async function saveCravings(){
  setBusyCravings(true);setError('');setNotice('');
  const clean=cravings.map(c=>({
   ...c,
   label:c.label.trim()||'Categoria',
   link:c.link.trim()||`/buscas?categoria=${encodeURIComponent(c.category||c.label)}`,
   alt:c.alt?.trim()||c.label.trim(),
  }));
  const {error:rpcErr}=await adminClient().rpc('fooddf_master_save_vitrine',{
   p_key:'cravings_categories',
   p_value:clean,
  });
  if(rpcErr)setError(rpcErr.message);
  else{
   setCravings(clean);
   setNotice('Seção "Escolha pelo que deu vontade" salva e atualizada na Página Inicial e em Explorar Cardápios!');
  }
  setBusyCravings(false);
 }

 async function saveFeaturedRestaurants(){
  setBusyFeatured(true);setError('');setNotice('');
  const uniqueIds=[...new Set(slots.filter(Boolean))].slice(0,3);
  const {error:rpcErr}=await adminClient().rpc('fooddf_master_save_vitrine',{
   p_key:'featured_brasilia_restaurants',
   p_value:uniqueIds,
  });
  if(rpcErr)setError(rpcErr.message);
  else{
   setSlots([uniqueIds[0]||'',uniqueIds[1]||'',uniqueIds[2]||'']);
   setNotice('Destaques da seção "Restaurantes em Brasília" salvos com sucesso!');
  }
  setBusyFeatured(false);
 }

 return <div className="master-fade">
  {error&&<p role="alert" className="master-error" style={{marginBottom:'14px'}}>{error}</p>}
  {notice&&<p role="status" className="master-notice">{notice}</p>}

  {/* BLOCO 1: ESCOLHA PELO QUE DEU VONTADE (1:1) */}
  <section className="master-card">
   <span className="master-kicker">VITRINE DE CATEGORIAS (FORMATO 1:1)</span>
   <h2>Seção “Escolha pelo que deu vontade”</h2>
   <p>Edite as imagens quadradas (1:1), os textos e o link de redirecionamento de cada categoria na Página Inicial e em Explorar Cardápios.</p>

   <div className="master-specs-callout">
    <Info size={18}/>
    <div>
     <strong>Padrão das imagens desta seção:</strong> proporção <code>1:1</code> quadrada (recomendado <code>800 × 800 px</code> em qualidade HD, formato <code>.webp</code>). Qualquer PNG/JPG enviado aqui é recortado em <code>1:1</code> e convertido automaticamente para <code>.webp</code>.
    </div>
   </div>

   <div className="master-cravings-grid">
    {cravings.map((cat,index)=>(
     <article key={cat.id} className="master-craving-editor-card">
      <div className="master-craving-preview">
       <img src={cat.image} alt={cat.label}/>
       <span className="master-craving-shade"/>
       <strong>{cat.label}</strong>
       <small className="master-craving-pos">#{index+1} · 1:1</small>
      </div>

      <label className="master-upload-btn">
       <Upload size={14}/>
       <span>{uploadingId===cat.id?'Convertendo 1:1…':'Alterar imagem 1:1 (WebP)'}</span>
       <input
        type="file"
        accept="image/webp,image/png,image/jpeg"
        disabled={uploadingId===cat.id}
        onChange={e=>void handleUploadSquareImage(cat.id,e.target.files?.[0]||null)}
       />
      </label>

      <label className="master-label">
       Texto do card
       <input
        value={cat.label}
        maxLength={40}
        placeholder="Ex.: Hambúrgueres"
        onChange={e=>updateCraving(cat.id,{label:e.target.value,alt:e.target.value})}
       />
      </label>

      <label className="master-label">
       Categoria correspondente (preenche o link)
       <select
        value={cat.category||''}
        onChange={e=>{
         const chosen=e.target.value;
         updateCraving(cat.id,{
          category:chosen,
          link:chosen?`/buscas?categoria=${encodeURIComponent(chosen)}`:cat.link,
         });
        }}
       >
        <option value="">Link personalizado</option>
        {RESTAURANT_CATEGORIES.map(rc=>(
         <option key={rc} value={rc}>{rc}</option>
        ))}
       </select>
      </label>

      <label className="master-label">
       Link de redirecionamento
       <input
        value={cat.link}
        maxLength={300}
        placeholder="/buscas?categoria=Hamburgueria"
        onChange={e=>updateCraving(cat.id,{link:e.target.value})}
       />
      </label>

      <button type="button" className="master-danger" onClick={()=>removeCravingCard(cat.id)}>
       <Trash2 size={14}/> Remover card
      </button>
     </article>
    ))}
   </div>

   <div className="master-control-buttons" style={{marginTop:'18px'}}>
    <button type="button" className="master-primary" style={{marginTop:0}} disabled={busyCravings} onClick={()=>void saveCravings()}>
     {busyCravings?'Salvando…':'Salvar seção “Escolha pelo que deu vontade”'}
    </button>
    <button type="button" className="master-outline" onClick={addCravingCard}>
     <Plus size={15}/> Adicionar card 1:1
    </button>
    <button type="button" className="master-outline" onClick={()=>setCravings(DEFAULT_CRAVINGS_CATEGORIES)}>
     <RotateCcw size={14}/> Restaurar padrão
    </button>
   </div>
  </section>

  {/* BLOCO 2: RESTAURANTES EM BRASÍLIA (ATÉ 3 DESTAQUES COM BUSCA + MENU SUSPENSO) */}
  <section className="master-card">
   <span className="master-kicker">DESTAQUES DA REGIÃO (ATÉ 3 LOJAS)</span>
   <h2>Seção “Restaurantes em Brasília”</h2>
   <p>Pesquise e selecione até 3 restaurantes nos menus suspensos abaixo para exibir em destaque na seção “Restaurantes em Brasília”.</p>

   <label className="master-search" style={{maxWidth:'480px',marginTop:'14px'}}>
    <Search size={18}/>
    <input
     placeholder="Buscar restaurante por nome, cidade ou categoria…"
     value={searchRest}
     onChange={e=>setSearchRest(e.target.value)}
    />
    {searchRest&&(
     <button type="button" onClick={()=>setSearchRest('')} aria-label="Limpar busca">
      <X size={15}/>
     </button>
    )}
   </label>

   <div className="master-featured-slots">
    {([0,1,2] as const).map(idx=>{
     const currentId=slots[idx];
     const selectedObj=availableRestaurants.find(r=>r.id===currentId);
     const optionsForSlot=selectedObj&&!filteredOptions.some(r=>r.id===selectedObj.id)
      ?[selectedObj,...filteredOptions]
      :filteredOptions;

     return (
      <div key={idx} className="master-featured-slot-card">
       <label className="master-label" style={{marginTop:0}}>
        {idx+1}º Restaurante em destaque
        <select
         aria-label={`${idx+1}º Restaurante em destaque`}
         value={currentId}
         onChange={e=>{
          const val=e.target.value;
          setSlots(prev=>{
           const next:[string,string,string]=[...prev] as [string,string,string];
           next[idx]=val;
           return next;
          });
         }}
        >
         <option value="">— Nenhum selecionado —</option>
         {optionsForSlot.map(r=>(
          <option
           key={r.id}
           value={r.id}
           disabled={Boolean(r.id!==currentId&&slots.includes(r.id))}
          >
           {r.name} ({r.city}/{r.state} · {r.cuisine||'Restaurante'}{r.is_demo?' · Demo':''})
          </option>
         ))}
        </select>
       </label>

       {selectedObj?(
        <div className="master-store-visual-preview">
         <div className="master-store-visual-photo">
          <img src={resolvePreviewCover(selectedObj)} alt={selectedObj.name}/>
          <span className="master-store-visual-pos">#{idx+1} no site</span>
          {selectedObj.is_demo&&<span className="master-store-visual-demo">Demo</span>}
         </div>
         <div className="master-store-visual-body">
          <div className="master-store-visual-head">
           <strong>{selectedObj.name}</strong>
           {selectedObj.avg_rating&&selectedObj.avg_rating>0?(
            <span className="master-store-visual-rating">
             <Star size={12} fill="#ffb800" color="#ffb800"/>
             {Number(selectedObj.avg_rating).toFixed(1).replace('.',',')}
            </span>
           ):null}
          </div>
          <small>
           {selectedObj.cuisine||'Cardápio digital'} · {selectedObj.city}/{selectedObj.state} · {(selectedObj.delivery_fee??500)>0?`Entrega ${money(selectedObj.delivery_fee??500)}`:'Frete Grátis'}
          </small>
          <div className="master-store-visual-actions">
           <a
            href={`/restaurantes/${encodeURIComponent(selectedObj.slug)}`}
            target="_blank"
            rel="noreferrer"
            className="master-store-visual-cta"
           >
            Ver cardápio <ArrowRight size={13}/>
           </a>
           <button
            type="button"
            className="master-outline"
            onClick={()=>setSlots(prev=>{const next:[string,string,string]=[...prev] as [string,string,string];next[idx]='';return next;})}
           >
            Limpar
           </button>
          </div>
         </div>
        </div>
       ):(
        <div className="master-slot-empty-card">
         <Store size={22}/>
         <span>Posição {idx+1} livre</span>
         <small>Selecione um restaurante acima para visualizar a prévia do card.</small>
        </div>
       )}
      </div>
     );
    })}
   </div>

   {/* PRÉVIA COMPLETA DA FAIXA "RESTAURANTES EM BRASÍLIA" COMO APARECE NO SITE */}
   <div className="master-brasilia-live-band">
    <div className="master-brasilia-live-head">
     <span className="master-kicker">PRÉVIA EM TEMPO REAL NO SITE (/buscas)</span>
     <h3>Restaurantes em Brasília</h3>
     <p>{slots.some(Boolean)?'Exibindo os restaurantes selecionados por você:':'Nenhum destaque fixado (exibindo vitrine ilustrativa padrão):'}</p>
    </div>
    <div className="master-brasilia-live-grid">
     {(slots.some(Boolean)
      ?slots.map(id=>availableRestaurants.find(r=>r.id===id)).filter((r):r is MasterRestaurantItem=>Boolean(r))
      :[
        {id:'ex-1',name:'Restaurante Ipê',slug:'brasa-burger',city:'Brasília',state:'DF',cuisine:'Comida brasileira',status:'published',active:true,is_demo:true,cover_url:'',delivery_fee:500,avg_rating:4.9},
        {id:'ex-2',name:'Pizzaria da Praça',slug:'brasa-burger',city:'Brasília',state:'DF',cuisine:'Pizzaria',status:'published',active:true,is_demo:true,cover_url:'',delivery_fee:600,avg_rating:4.8},
        {id:'ex-3',name:'Lanches da Vila',slug:'brasa-burger',city:'Brasília',state:'DF',cuisine:'Hamburgueria',status:'published',active:true,is_demo:true,cover_url:'',delivery_fee:500,avg_rating:4.9},
       ]
     ).map(item=>(
      <div key={item.id} className="master-brasilia-live-card">
       <div className="master-brasilia-live-img">
        <img src={resolvePreviewCover(item)} alt={item.name}/>
       </div>
       <div className="master-brasilia-live-info">
        <div>
         <strong>{item.name}</strong>
         {item.avg_rating&&item.avg_rating>0?<span><Star size={12} fill="#ffb800" color="#ffb800"/> {Number(item.avg_rating).toFixed(1).replace('.',',')}</span>:null}
        </div>
        <small>{item.cuisine||'Cardápio digital'} · {(item.delivery_fee??500)>0?`Entrega ${money(item.delivery_fee??500)}`:'Frete Grátis'}</small>
        <i>Ver cardápio <ArrowRight size={13}/></i>
       </div>
      </div>
     ))}
    </div>
   </div>

   <div className="master-control-buttons" style={{marginTop:'18px'}}>
    <button type="button" className="master-primary" style={{marginTop:0}} disabled={busyFeatured} onClick={()=>void saveFeaturedRestaurants()}>
     {busyFeatured?'Salvando…':'Salvar destaques de “Restaurantes em Brasília”'}
    </button>
    <button type="button" className="master-outline" onClick={()=>setSlots(['','',''])}>
     Limpar seleção (usar automático)
    </button>
   </div>
  </section>
 </div>;
}

const ALL_CATALOG_OFFERS=[
 {id:'plano-20-itens',kind:'plan' as const,title:'Até 20 itens',price:'R$ 19,90/mês'},
 {id:'plano-50-itens',kind:'plan' as const,title:'Até 50 itens',price:'R$ 49,90/mês'},
 {id:'plano-ilimitado',kind:'plan' as const,title:'Cadastro ilimitado',price:'R$ 119,90/mês'},
 {id:'criacao-imagens',kind:'service' as const,title:'Criação de imagens para restaurante',price:'R$ 74,90'},
 {id:'configuracao-restaurante',kind:'service' as const,title:'Configuração do restaurante',price:'R$ 149,90'},
 {id:'destaque-restaurante',kind:'service' as const,title:'Destaque do restaurante',price:'R$ 49,90'},
] as const;

function addDaysIso(baseIso:string,days:number):string{
 const base=baseIso?new Date(baseIso+'T12:00:00'):new Date();
 base.setDate(base.getDate()+days);
 return base.toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
}

function formatBrDate(iso?:string|null):string{
 if(!iso)return '—';
 const d=new Date(iso.slice(0,10)+'T12:00:00');
 return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('pt-BR');
}

function daysRemainingLabel(expiresOn?:string|null):{text:string;tone:'ok'|'warn'|'expired'}|null{
 if(!expiresOn)return null;
 const todayIso=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
 const t0=new Date(todayIso+'T00:00:00').getTime();
 const t1=new Date(expiresOn.slice(0,10)+'T00:00:00').getTime();
 const diff=Math.round((t1-t0)/86400000);
 if(diff<0)return {text:`Vencido há ${Math.abs(diff)} dia(s)`,tone:'expired'};
 if(diff===0)return {text:'Vence hoje',tone:'warn'};
 if(diff<=7)return {text:`Vence em ${diff} dia(s)`,tone:'warn'};
 return {text:`Restam ${diff} dias`,tone:'ok'};
}

/**
 * Listagem e gestão dos restaurantes que solicitaram ou possuem Serviços e Planos,
 * com edição de prazos/validade e exclusão do Serviço/Plano escolhido.
 */
export function ServicePlanOrdersManager({
 restaurants,
 onChanged,
}:{
 restaurants:MasterRestaurantItem[];
 onChanged:()=>void;
}){
 const [rows,setRows]=useState<ServicePlanOrderRow[]>([]);
 const [loading,setLoading]=useState(true);
 const [statusFilter,setStatusFilter]=useState<'all'|'requested'|'active'|'expired'|'completed'|'cancelled'>('all');
 const [confirmCancelId,setConfirmCancelId]=useState<string|null>(null);
 const [search,setSearch]=useState('');
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);

 const [modalOpen,setModalOpen]=useState(false);
 const [editingId,setEditingId]=useState<string|null>(null);
 const [formRestaurantId,setFormRestaurantId]=useState('');
 const [formOfferId,setFormOfferId]=useState<string>('plano-50-itens');
 const [formStatus,setFormStatus]=useState<'requested'|'active'|'expired'>('active');
 const [formStartsOn,setFormStartsOn]=useState(()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'}));
 const [formExpiresOn,setFormExpiresOn]=useState(()=>addDaysIso('',30));
 const [formNotes,setFormNotes]=useState('');

 async function loadOrders(){
  setLoading(true);
  const {data,error:err}=await adminClient().rpc('fooddf_master_list_service_plan_orders');
  setLoading(false);
  if(err){
   setError('Não foi possível carregar as solicitações de Serviços e Planos.');
   return;
  }
  setError('');
  setRows(Array.isArray(data)?(data as ServicePlanOrderRow[]):[]);
 }

 useEffect(()=>{void loadOrders()},[]);

 const filteredRows=useMemo(()=>{
  const q=search.trim().toLocaleLowerCase('pt-BR');
  return rows.filter(r=>{
   if(statusFilter!=='all'&&r.status!==statusFilter)return false;
   if(!q)return true;
   return `${r.restaurant_name} ${r.restaurant_city} ${r.restaurant_state} ${r.offer_title}`.toLocaleLowerCase('pt-BR').includes(q);
  });
 },[rows,statusFilter,search]);

 function openNewModal(){
  const todayIso=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
  setEditingId(null);
  setFormRestaurantId(restaurants[0]?.id||'');
  setFormOfferId('plano-50-itens');
  setFormStatus('active');
  setFormStartsOn(todayIso);
  setFormExpiresOn(addDaysIso(todayIso,30));
  setFormNotes('');
  setModalOpen(true);
 }

 function openEditModal(row:ServicePlanOrderRow){
  const todayIso=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
  setEditingId(row.id);
  setFormRestaurantId(row.restaurant_id);
  setFormOfferId(row.offer_id);
  setFormStatus(row.status==='expired'?'expired':'active');
  setFormStartsOn(row.starts_on||todayIso);
  setFormExpiresOn(row.expires_on||(row.offer_kind==='plan'?addDaysIso(row.starts_on||todayIso,30):''));
  setFormNotes(row.notes||'');
  setModalOpen(true);
 }

 async function handleSaveOrder(e:React.FormEvent){
  e.preventDefault();
  const offerMeta=ALL_CATALOG_OFFERS.find(o=>o.id===formOfferId)||ALL_CATALOG_OFFERS[0];
  setBusy(true);setError('');setNotice('');
  const {error:rpcErr}=await adminClient().rpc('fooddf_master_save_service_plan_order',{
   p_id:editingId,
   p_restaurant_id:formRestaurantId,
   p_offer_id:offerMeta.id,
   p_offer_kind:offerMeta.kind,
   p_offer_title:offerMeta.title,
   p_price_label:offerMeta.price,
   p_status:formStatus,
   p_starts_on:formStartsOn||null,
   p_expires_on:formExpiresOn||null,
   p_notes:formNotes.trim(),
  });
  setBusy(false);
  if(rpcErr){
   setError(rpcErr.message);
   return;
  }
  setModalOpen(false);
  setNotice(editingId?'Prazo e situação do Serviço/Plano atualizados e sincronizados no painel do restaurante!':'Serviço/Plano vinculado com sucesso!');
  await loadOrders();
  onChanged();
 }

 async function handleDeleteOrder(row:ServicePlanOrderRow){
  if(!window.confirm(`Excluir “${row.offer_title}” do restaurante ${row.restaurant_name}? Ele será desativado imediatamente no painel do restaurante.`))return;
  setBusy(true);setError('');setNotice('');
  const {error:rpcErr}=await adminClient().rpc('fooddf_master_remove_service_plan_order',{p_id:row.id});
  setBusy(false);
  if(rpcErr){
   setError(rpcErr.message);
   return;
  }
  setNotice(`“${row.offer_title}” removido de ${row.restaurant_name}.`);
  await loadOrders();
  onChanged();
 }

 // Serviço pago: CONCLUÍDO devolve o botão "ADQUIRIR" ao restaurante.
 async function handleCompleteService(row:ServicePlanOrderRow){
  setBusy(true);setError('');setNotice('');
  const {error:rpcErr}=await adminClient().rpc('fooddf_master_service_order_complete',{p_id:row.id});
  setBusy(false);
  if(rpcErr){setError(rpcErr.message);return;}
  setNotice(`“${row.offer_title}” de ${row.restaurant_name} marcado como concluído. O restaurante já pode contratar de novo.`);
  await loadOrders();
  onChanged();
 }

 // Serviço pago: CANCELADO estorna o pagamento no Mercado Pago (pelo servidor) e cancela o pedido.
 async function handleCancelService(row:ServicePlanOrderRow){
  setBusy(true);setError('');setNotice('');
  try{
   const {data:{session}}=await adminClient().auth.getSession();
   const response=await fetch('/api/billing/service-orders/cancel',{
    method:'POST',
    headers:{'Content-Type':'application/json',Authorization:`Bearer ${session?.access_token||''}`},
    body:JSON.stringify({orderId:row.id}),
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok){setError(result.error||'Não foi possível cancelar agora.');return;}
   setNotice(result.refunded
    ?`Pedido cancelado e ${brl(row.payment?.amount||0)} estornados para ${row.restaurant_name} pelo Mercado Pago.`
    :`Pedido de ${row.restaurant_name} cancelado (não havia pagamento online para estornar).`);
   setConfirmCancelId(null);
   await loadOrders();
   onChanged();
  }finally{
   setBusy(false);
  }
 }

 const pendingServices=rows.filter(r=>r.offer_kind==='service'&&r.status==='requested');
 const countCompleted=rows.filter(r=>r.status==='completed').length;
 const countCancelled=rows.filter(r=>r.status==='cancelled').length;
 const countRequested=rows.filter(r=>r.status==='requested').length;
 const countActive=rows.filter(r=>r.status==='active').length;
 const countExpired=rows.filter(r=>r.status==='expired').length;

 return (
  <section className="master-card" style={{marginBottom:'18px'}}>
   <div className="master-card-title" style={{flexWrap:'wrap',gap:'12px'}}>
    <div>
     <span className="master-kicker">SOLICITAÇÕES E VIGÊNCIAS</span>
     <h2>Restaurantes que solicitaram Serviços e Planos</h2>
     <p>Acompanhe pedidos vindos do botão “ADQUIRIR”, ative, edite os prazos de validade ou exclua o serviço/plano escolhido.</p>
    </div>
    <button type="button" className="master-primary" style={{marginTop:0}} onClick={openNewModal}>
     <Plus size={16}/> Vincular Serviço ou Plano
    </button>
   </div>

   {error&&<p role="alert" className="master-error" style={{marginBottom:'12px'}}>{error}</p>}
   {notice&&<p role="status" className="master-notice">{notice}</p>}
   {pendingServices.length>0&&(
    <div className="master-request-alert" role="status">
     <Clock3 size={18}/>
     <span>
      <strong>{pendingServices.length===1?'1 pedido de serviço aguardando':`${pendingServices.length} pedidos de serviço aguardando`}</strong>
      {' '}Entregue o serviço e marque <b>Concluído</b>, ou use <b>Cancelado</b> para estornar o valor ao restaurante.
     </span>
    </div>
   )}

   <div className="master-quick-sorts" role="group" aria-label="Filtrar solicitações de Serviços e Planos">
    <button type="button" className={statusFilter==='all'?'active':''} onClick={()=>setStatusFilter('all')}>
     Todos ({rows.length})
    </button>
    <button type="button" className={statusFilter==='requested'?'active':''} onClick={()=>setStatusFilter('requested')}>
     <Clock3 size={14}/> Solicitados ({countRequested})
    </button>
    <button type="button" className={statusFilter==='active'?'active':''} onClick={()=>setStatusFilter('active')}>
     <CheckCircle2 size={14}/> Ativos ({countActive})
    </button>
    <button type="button" className={statusFilter==='expired'?'active':''} onClick={()=>setStatusFilter('expired')}>
     <CalendarClock size={14}/> Vencidos ({countExpired})
    </button>
    <button type="button" className={statusFilter==='completed'?'active':''} onClick={()=>setStatusFilter('completed')}>
     <CheckCircle2 size={14}/> Concluídos ({countCompleted})
    </button>
    <button type="button" className={statusFilter==='cancelled'?'active':''} onClick={()=>setStatusFilter('cancelled')}>
     <RotateCcw size={14}/> Cancelados ({countCancelled})
    </button>
   </div>

   <label className="master-search" style={{maxWidth:'440px'}}>
    <Search size={18}/>
    <input
     placeholder="Buscar restaurante ou serviço/plano…"
     value={search}
     onChange={e=>setSearch(e.target.value)}
    />
    {search&&(
     <button type="button" onClick={()=>setSearch('')} aria-label="Limpar busca">
      <X size={15}/>
     </button>
    )}
   </label>

   {loading?(
    <p className="master-empty">Carregando solicitações e prazos…</p>
   ):filteredRows.length?(
    <div className="master-table-wrap">
     <table>
      <thead>
       <tr>
        <th>Restaurante</th>
        <th>Serviço / Plano escolhido</th>
        <th>Situação</th>
        <th>Início</th>
        <th>Prazo / Vencimento</th>
        <th>Ações</th>
       </tr>
      </thead>
      <tbody>
       {filteredRows.map(r=>{
        const rem=daysRemainingLabel(r.expires_on);
        return (
         <tr key={r.id}>
          <td>
           <div className="master-store">
            <span><Store size={17}/></span>
            <div>
             <strong>{r.restaurant_name}</strong>
             <small>{r.restaurant_city}/{r.restaurant_state} · {r.restaurant_cuisine||'Restaurante'}</small>
            </div>
           </div>
          </td>
          <td>
           <div>
            <strong style={{display:'block'}}>{r.offer_title}</strong>
            <small style={{color:'#9d859f'}}>
             {r.offer_kind==='plan'?'Plano mensal':'Serviço'} {r.price_label?`· ${r.price_label}`:''}
            </small>
           </div>
          </td>
          <td>
           <span className={`master-status ${r.status==='active'||r.status==='completed'?'good':r.status==='requested'?'pending':'expired'}`}>
            {r.status==='active'?'Ativo':r.status==='requested'?(r.offer_kind==='service'?'Pedido solicitado':'Solicitado'):r.status==='completed'?'Concluído':r.status==='cancelled'?(r.payment?.status==='refunded'&&r.payment.paid_online?'Cancelado · estornado':'Cancelado'):'Vencido'}
           </span>
           {r.payment&&(
            <small style={{display:'block',marginTop:'5px',color:'#9d859f'}}>
             {r.payment.amount>0?`${r.payment.paid_online?'Pago':'Valor'} ${brl(r.payment.amount)}`:'Cupom de 100%'}{r.payment.coupon_code?` · ${r.payment.coupon_code}`:''}
            </small>
           )}
          </td>
          <td>{formatBrDate(r.starts_on||r.requested_at)}</td>
          <td>
           {r.expires_on?(
            <div className="master-deadline-cell">
             <strong>{formatBrDate(r.expires_on)}</strong>
             {rem&&<small className={`tone-${rem.tone}`}>{rem.text}</small>}
            </div>
           ):(
            <span className="master-muted-dash">{r.status==='requested'?'Aguardando ativação':'Sem vencimento'}</span>
           )}
          </td>
          <td>
           {r.offer_kind==='service'&&(r.status==='requested'||r.status==='active')?(
            <div className="master-control-buttons" style={{marginTop:0}}>
             {confirmCancelId===r.id?(
              <>
               <button type="button" className="master-danger" disabled={busy} onClick={()=>void handleCancelService(r)}>
                <RotateCcw size={13}/> {r.payment?.paid_online&&r.payment.amount>0?`Confirmar estorno de ${brl(r.payment.amount)}`:'Confirmar cancelamento'}
               </button>
               <button type="button" className="master-outline" disabled={busy} onClick={()=>setConfirmCancelId(null)}>Voltar</button>
              </>
             ):(
              <>
               <button type="button" className="master-success" disabled={busy} onClick={()=>void handleCompleteService(r)}>
                <CheckCircle2 size={13}/> CONCLUÍDO
               </button>
               <button type="button" className="master-danger" disabled={busy} onClick={()=>setConfirmCancelId(r.id)}>
                <X size={13}/> CANCELADO
               </button>
              </>
             )}
            </div>
           ):r.offer_kind==='service'&&(r.status==='completed'||r.status==='cancelled')?(
            <small style={{color:'#9d859f'}}>
             {r.status==='completed'?`Concluído em ${formatBrDate(r.completed_at)}`:`Cancelado em ${formatBrDate(r.cancelled_at)}`}
            </small>
           ):(
            <div className="master-control-buttons" style={{marginTop:0}}>
             <button type="button" className="master-outline" disabled={busy} onClick={()=>openEditModal(r)}>
              <Pencil size={13}/> {r.status==='requested'?'Ativar / Prazo':'Editar prazo'}
             </button>
             <button type="button" className="master-danger" disabled={busy} onClick={()=>void handleDeleteOrder(r)}>
              <Trash2 size={13}/> Excluir
             </button>
            </div>
           )}
          </td>
         </tr>
        );
       })}
      </tbody>
     </table>
    </div>
   ):(
    <p className="master-empty">
     Nenhum restaurante com Serviço ou Plano solicitado/ativo neste filtro. Quando um restaurante clicar em “ADQUIRIR” no painel dele (ou você vincular acima), ele aparecerá aqui automaticamente.
    </p>
   )}

   {modalOpen&&(
    <div className="master-modal-shade" onClick={()=>setModalOpen(false)}>
     <section
      className="master-modal"
      role="dialog"
      aria-modal="true"
      aria-label={editingId?'Editar prazo de Serviço ou Plano':'Vincular Serviço ou Plano'}
      onClick={e=>e.stopPropagation()}
     >
      <button type="button" className="master-close" onClick={()=>setModalOpen(false)} aria-label="Fechar">
       <X/>
      </button>
      <h2>{editingId?'Editar Serviço/Plano e Prazo':'Vincular Serviço ou Plano'}</h2>
      <p>Defina o serviço ou plano escolhido, a situação e o prazo de validade. O painel do restaurante é atualizado automaticamente.</p>

      <form onSubmit={handleSaveOrder}>
       <label className="master-label">
        Restaurante
        <select
         aria-label="Restaurante do Serviço ou Plano"
         required
         disabled={Boolean(editingId)}
         value={formRestaurantId}
         onChange={e=>setFormRestaurantId(e.target.value)}
        >
         <option value="">Selecione o restaurante</option>
         {restaurants.map(rest=>(
          <option key={rest.id} value={rest.id}>
           {rest.name} ({rest.city}/{rest.state})
          </option>
         ))}
        </select>
       </label>

       <label className="master-label">
        Serviço ou Plano escolhido
        <select
         aria-label="Serviço ou Plano escolhido"
         value={formOfferId}
         onChange={e=>setFormOfferId(e.target.value)}
        >
         <optgroup label="Planos mensais de cadastro de itens">
          {ALL_CATALOG_OFFERS.filter(o=>o.kind==='plan').map(o=>(
           <option key={o.id} value={o.id}>{o.title} — {o.price}</option>
          ))}
         </optgroup>
         <optgroup label="Serviços para o restaurante">
          {ALL_CATALOG_OFFERS.filter(o=>o.kind==='service').map(o=>(
           <option key={o.id} value={o.id}>{o.title} — {o.price}</option>
          ))}
         </optgroup>
        </select>
       </label>

       <label className="master-label">
        Situação
        <select
         aria-label="Situação do Serviço ou Plano"
         value={formStatus}
         onChange={e=>setFormStatus(e.target.value as 'requested'|'active'|'expired')}
        >
         <option value="active">Ativo (liberado no painel do restaurante)</option>
         <option value="requested">Solicitado (aguardando confirmação)</option>
         <option value="expired">Vencido / Expirado</option>
        </select>
       </label>

       <div className="master-two">
        <label className="master-label">
         Data de início
         <input
          type="date"
          value={formStartsOn}
          onChange={e=>setFormStartsOn(e.target.value)}
         />
        </label>
        <label className="master-label">
         Prazo / Data de vencimento
         <input
          type="date"
          min={formStartsOn||undefined}
          value={formExpiresOn}
          onChange={e=>setFormExpiresOn(e.target.value)}
         />
        </label>
       </div>

       <div className="master-deadline-presets">
        <small>Atalhos de prazo:</small>
        <button type="button" className="master-outline" onClick={()=>setFormExpiresOn(addDaysIso(formStartsOn,15))}>+15 dias</button>
        <button type="button" className="master-outline" onClick={()=>setFormExpiresOn(addDaysIso(formStartsOn,30))}>+30 dias</button>
        <button type="button" className="master-outline" onClick={()=>setFormExpiresOn(addDaysIso(formStartsOn,90))}>+90 dias</button>
        <button type="button" className="master-outline" onClick={()=>setFormExpiresOn(addDaysIso(formStartsOn,365))}>+1 ano</button>
        <button type="button" className="master-outline" onClick={()=>setFormExpiresOn('')}>Sem vencimento</button>
       </div>

       <label className="master-label">
        Observações internas (opcional)
        <input
         maxLength={250}
         placeholder="Ex.: Renovação mensal confirmada via Pix"
         value={formNotes}
         onChange={e=>setFormNotes(e.target.value)}
        />
       </label>

       <button type="submit" className="master-primary wide" disabled={busy}>
        {busy?'Salvando…':'Salvar prazo e atualizar restaurante'}
       </button>
      </form>
     </section>
    </div>
   )}
  </section>
 );
}

function BannerCurvedPreview({
 badge,
 title,
 description1,
 description2,
 ctaLabel,
 imageUrl,
 compact=false,
 selected=false,
 onSelect,
}:{
 badge?:string;
 title:string;
 description1?:string;
 description2?:string;
 ctaLabel:string;
 imageUrl:string;
 compact?:boolean;
 selected?:boolean;
 onSelect?:()=>void;
}){
 const inner=(
  <div className={`master-banner-live-preview ${compact?'is-compact':''} ${selected?'is-selected':''}`}>
   {badge&&(
    <span className="master-banner-preview-badge">
     {badge}{selected?' · SELECIONADO':''}
    </span>
   )}
   <div className="master-banner-live-photo">
    <img src={imageUrl} alt={title||'Prévia do banner'}/>
   </div>
   <svg className="master-banner-live-curve" viewBox="0 0 520 280" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 0 L418 0 Q512 140 398 280 L0 280 Z" fill="#4f0b27"/>
   </svg>
   <div className="master-banner-live-copy">
    <strong>
     {title}
     {description1?<span>{description1}</span>:null}
    </strong>
    {description2?<p>{description2}</p>:null}
    <i>{ctaLabel} <ArrowRight size={compact?12:14}/></i>
   </div>
  </div>
 );
 if(onSelect){
  return (
   <button type="button" className="master-banner-selector-card" onClick={onSelect}>
    {inner}
   </button>
  );
 }
 return inner;
}

export function Banners(){
 const [items,setItems]=useState<SiteBannerItem[]>([]);
 const [placement,setPlacement]=useState<'home_hero'|'buscas_hero'|'home_extra'>('home_extra');
 const [title,setTitle]=useState('');
 const [description1,setDescription1]=useState('');
 const [description2,setDescription2]=useState('');
 const [buttonText,setButtonText]=useState('');
 const [link,setLink]=useState('');
 const [file,setFile]=useState<File|null>(null);
 const [previewUrl,setPreviewUrl]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [inputKey,setInputKey]=useState(0);
 const [editing,setEditing]=useState<SiteBannerItem|null>(null);
 const [position,setPosition]=useState(0);

 async function load(){
  const dbClient=adminClient();
  const direct=await dbClient.from('platform_banners').select('*').order('sort_order').order('created_at');
  if(!direct.error){
   setError('');
   setItems((direct.data||[]) as SiteBannerItem[]);
   return;
  }
  const rpcRes=await dbClient.rpc('fooddf_master_list_banners');
  if(!rpcRes.error&&Array.isArray(rpcRes.data)){
   setError('');
   setItems(rpcRes.data as SiteBannerItem[]);
  }else{
   setError('Não foi possível carregar os banners.');
  }
 }

 useEffect(()=>{void load()},[]);

 useEffect(()=>{
  if(!file){setPreviewUrl('');return;}
  const obj=URL.createObjectURL(file);
  setPreviewUrl(obj);
  return()=>URL.revokeObjectURL(obj);
 },[file]);

 function applyPlacementSelection(nextPlacement:'home_hero'|'buscas_hero'|'home_extra',sourceItems:SiteBannerItem[]=items){
  setError('');
  setNotice('');
  if(nextPlacement==='home_hero'||nextPlacement==='buscas_hero'){
   const existing=sourceItems.find(b=>b.placement===nextPlacement);
   const preset=nextPlacement==='home_hero'?DEFAULT_HOME_HERO_BANNER:DEFAULT_BUSCAS_HERO_BANNER;
   if(existing){
    setEditing(existing);
    setPlacement(nextPlacement);
    setTitle(existing.title);
    setDescription1(existing.description_1||'');
    setDescription2(existing.description_2||'');
    setButtonText(existing.button_text||preset.button_text);
    setLink(existing.link_url||'');
    setPosition(existing.sort_order||0);
    setFile(null);
    setInputKey(x=>x+1);
    return;
   }
   setEditing(null);
   setPlacement(nextPlacement);
   setTitle(preset.title);
   setDescription1(preset.description_1);
   setDescription2(preset.description_2);
   setButtonText(preset.button_text);
   setLink(preset.link_url);
   setPosition(0);
   setFile(null);
   setInputKey(x=>x+1);
   return;
  }
  setEditing(null);
  setPlacement('home_extra');
  setTitle('');
  setDescription1('');
  setDescription2('');
  setButtonText('');
  setLink('');
  setPosition(0);
  setFile(null);
  setInputKey(x=>x+1);
 }

 function resetForm(){
  applyPlacementSelection('home_extra');
 }

 async function create(e:React.FormEvent){
  e.preventDefault();
  const fallbackPresetImg=placement==='home_hero'?DEFAULT_HOME_HERO_BANNER.image_url:placement==='buscas_hero'?DEFAULT_BUSCAS_HERO_BANNER.image_url:'';
  if(!file&&!editing&&!fallbackPresetImg){
   setError('Selecione uma imagem para o banner.');
   return;
  }
  setError('');setNotice('');
  if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)){
   setError('Use WebP, PNG ou JPG de até 5 MB.');
   return;
  }
  if(link&&!/^(https?:\/\/|\/(?!\/)|#)/.test(link)){
   setError('O link deve começar com https://, http://, / ou #');
   return;
  }
  setBusy(true);
  const db=adminClient();
  let path='';
  let imageUrl=editing?.image_url||fallbackPresetImg;
  if(file){
   const webp=await convertFileToWebp(file,{maxWidth:1920,maxHeight:900,quality:0.9});
   path=`banners/${crypto.randomUUID()}.webp`;
   const upload=await db.storage.from('platform-banners').upload(path,webp,{contentType:'image/webp'});
   if(upload.error){
    setError('Não foi possível enviar a imagem.');
    setBusy(false);
    return;
   }
   imageUrl=db.storage.from('platform-banners').getPublicUrl(path).data.publicUrl;
  }
  const fields={
   title:title.trim(),
   description_1:description1.trim(),
   description_2:description2.trim(),
   button_text:buttonText.trim(),
   link_url:link.trim(),
   image_url:imageUrl,
   placement,
   sort_order:position,
  };
  const existingSameHero=!editing&&(placement==='home_hero'||placement==='buscas_hero')
   ?items.find(b=>b.placement===placement)
   :null;
  const targetId=editing?.id||existingSameHero?.id;

  const result=targetId
   ?await db.from('platform_banners').update(fields).eq('id',targetId)
   :await db.from('platform_banners').insert(fields);

  if(result.error){
   if(path)await db.storage.from('platform-banners').remove([path]);
   setError('Não foi possível salvar o banner.');
  }else{
   resetForm();
   setNotice('Banner salvo e publicado com sucesso!');
   await load();
  }
  setBusy(false);
 }

 const db=adminClient();

 async function toggle(b:SiteBannerItem){
  setError('');
  const {error}=await db.from('platform_banners').update({active:!b.active}).eq('id',b.id);
  if(error)setError('Não foi possível alterar o banner.');
  else await load();
 }

 async function remove(b:SiteBannerItem){
  if(!window.confirm(`Excluir o banner “${b.title}”?`))return;
  setError('');
  const {error}=await db.from('platform_banners').delete().eq('id',b.id);
  if(error){setError('Não foi possível excluir o banner.');return;}
  try{
   if(b.image_url.startsWith('http')){
    const path=new URL(b.image_url).pathname.split('/platform-banners/')[1];
    if(path)await db.storage.from('platform-banners').remove([decodeURIComponent(path)]);
   }
  }catch{}
  await load();
  setNotice('Banner excluído.');
 }

 const savedHomeHero=items.find(b=>b.placement==='home_hero');
 const savedBuscasHero=items.find(b=>b.placement==='buscas_hero');
 const savedFirstExtra=items.find(b=>b.placement!=='home_hero'&&b.placement!=='buscas_hero');

 const defaultForSelected=
  placement==='home_hero'
   ?{
     badge:'BANNER PRINCIPAL — PÁGINA INICIAL',
     title:DEFAULT_HOME_HERO_BANNER.title,
     desc1:DEFAULT_HOME_HERO_BANNER.description_1,
     desc2:DEFAULT_HOME_HERO_BANNER.description_2,
     cta:DEFAULT_HOME_HERO_BANNER.button_text,
     img:DEFAULT_HOME_HERO_BANNER.image_url,
    }
   :placement==='buscas_hero'
    ?{
      badge:'BANNER PRINCIPAL — EXPLORAR CARDÁPIOS (/buscas)',
      title:DEFAULT_BUSCAS_HERO_BANNER.title,
      desc1:DEFAULT_BUSCAS_HERO_BANNER.description_1,
      desc2:DEFAULT_BUSCAS_HERO_BANNER.description_2,
      cta:'Explorar restaurantes agora',
      img:DEFAULT_BUSCAS_HERO_BANNER.image_url,
     }
    :{
      badge:'BANNER EXTRA — PÁGINA INICIAL (DESTAQUES)',
      title:'Novidades da semana',
      desc1:'no FOODDF',
      desc2:'Descubra promoções especiais dos restaurantes da sua região e peça pelo WhatsApp.',
      cta:'Conferir agora',
      img:savedFirstExtra?.image_url||'/images/admin/servicos-planos-hero.webp',
     };

 const activePreviewImg=previewUrl||editing?.image_url||defaultForSelected.img;

 return <div className="master-fade">
  <section className="master-card">
   <span className="master-kicker">BANNERS OFICIAIS DO SITE</span>
   <h2>Gestão de banners do FOODDF</h2>
   <p>Selecione qualquer um dos banners abaixo ou no menu suspenso para visualizar sua prévia exata e personalizar Título, Descrição 1, Descrição 2, Link e Imagem.</p>

   <div className="master-specs-callout">
    <Info size={18}/>
    <div>
     <strong>Especificações recomendadas para melhor visualização:</strong>
     <ul className="master-specs-list">
      <li><strong>Tamanho recomendado:</strong> <code>1920 × 640 px</code> em Full HD (ou <code>1600 × 540 px</code>)</li>
      <li><strong>Escala / Proporção:</strong> <code>3:1</code> ou <code>16:5</code> panorâmica horizontal (posicione pessoas/pratos à direita da foto para harmonizar com a curva de texto à esquerda)</li>
      <li><strong>Formato permitido e recomendado:</strong> <strong>WebP (<code>.webp</code>)</strong> em qualidade HD até 5 MB (arquivos PNG/JPG enviados aqui são convertidos automaticamente para WebP HD)</li>
     </ul>
    </div>
   </div>

   {/* GALERIA DE PRÉVIAS DE CADA BANNER DISPONÍVEL NO SITE */}
   <div className="master-banners-selector-heading">
    <span className="master-kicker">CLIQUE EM UM BANNER PARA CARREGAR OU SELECIONE NO MENU SUSPENSO</span>
    <h3>Prévia dos locais de banner no site</h3>
   </div>
   <div className="master-banner-slots-grid">
    <BannerCurvedPreview
     compact
     selected={placement==='home_hero'}
     onSelect={()=>applyPlacementSelection('home_hero')}
     badge="1 · Página Inicial (Hero)"
     title={savedHomeHero?.title||DEFAULT_HOME_HERO_BANNER.title}
     description1={savedHomeHero?.description_1??DEFAULT_HOME_HERO_BANNER.description_1}
     description2={savedHomeHero?.description_2||DEFAULT_HOME_HERO_BANNER.description_2}
     ctaLabel={savedHomeHero?.button_text||DEFAULT_HOME_HERO_BANNER.button_text}
     imageUrl={savedHomeHero?.image_url||DEFAULT_HOME_HERO_BANNER.image_url}
    />
    <BannerCurvedPreview
     compact
     selected={placement==='buscas_hero'}
     onSelect={()=>applyPlacementSelection('buscas_hero')}
     badge="2 · Explorar Cardápios (/buscas)"
     title={savedBuscasHero?.title||DEFAULT_BUSCAS_HERO_BANNER.title}
     description1={savedBuscasHero?.description_1??DEFAULT_BUSCAS_HERO_BANNER.description_1}
     description2={savedBuscasHero?.description_2||DEFAULT_BUSCAS_HERO_BANNER.description_2}
     ctaLabel={savedBuscasHero?.button_text||DEFAULT_BUSCAS_HERO_BANNER.button_text}
     imageUrl={savedBuscasHero?.image_url||DEFAULT_BUSCAS_HERO_BANNER.image_url}
    />
    <BannerCurvedPreview
     compact
     selected={placement==='home_extra'}
     onSelect={()=>applyPlacementSelection('home_extra')}
     badge="3 · Banner Extra (Destaques)"
     title={savedFirstExtra?.title||'Novidades da semana'}
     description1={savedFirstExtra?.description_1||'no FOODDF'}
     description2={savedFirstExtra?.description_2||'Adicione banners extras promocionais na Página Inicial.'}
     ctaLabel={savedFirstExtra?.button_text||'Conferir agora'}
     imageUrl={savedFirstExtra?.image_url||'/images/admin/servicos-planos-hero.webp'}
    />
   </div>

   <form onSubmit={create} className="master-banner-form">
    <h3>{editing?'Editar banner selecionado':'Configurar banner selecionado'}</h3>

    <div className="master-two">
     <label className="master-label">
      Local do banner no site
      <select
       aria-label="Local do banner no site"
       value={placement}
       onChange={e=>applyPlacementSelection(e.target.value as 'home_hero'|'buscas_hero'|'home_extra')}
      >
       <option value="home_extra">Banner Extra — Página Inicial (Destaques)</option>
       <option value="home_hero">Banner Principal (Hero) — Página Inicial</option>
       <option value="buscas_hero">Banner Principal (Hero) — Explorar Cardápios (/buscas)</option>
      </select>
     </label>
     <label className="master-label">
      Ordem de exibição
      <input type="number" min="0" max="9999" value={position} onChange={e=>setPosition(Number(e.target.value))}/>
     </label>
    </div>

    <div className="master-two">
     <label className="master-label">
      Título
      <input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder={`Ex.: ${defaultForSelected.title}`}/>
     </label>
     <label className="master-label">
      Descrição 1 (destaque em laranja)
      <input maxLength={120} value={description1} onChange={e=>setDescription1(e.target.value)} placeholder={`Ex.: ${defaultForSelected.desc1}`}/>
     </label>
    </div>

    <label className="master-label">
     Descrição 2 (texto complementar)
     <input maxLength={220} value={description2} onChange={e=>setDescription2(e.target.value)} placeholder={`Ex.: ${defaultForSelected.desc2}`}/>
    </label>

    <div className="master-two">
     <label className="master-label">
      Texto do botão
      <input maxLength={60} value={buttonText} onChange={e=>setButtonText(e.target.value)} placeholder={`Ex.: ${defaultForSelected.cta}`}/>
     </label>
     <label className="master-label">
      Link
      <input value={link} maxLength={500} onChange={e=>setLink(e.target.value)} placeholder="/buscas ou https://..."/>
     </label>
    </div>

    <label className="master-label">
     Imagem do banner (WebP recomendado)
     <input
      key={inputKey}
      required={!editing&&placement==='home_extra'}
      type="file"
      accept="image/webp,image/png,image/jpeg"
      onChange={e=>setFile(e.target.files?.[0]||null)}
     />
    </label>

    {/* PRÉVIA EM TEMPO REAL DO BANNER ATUALMENTE SELECIONADO */}
    <div className="master-selected-preview-block">
     <div className="master-selected-preview-head">
      <span className="master-kicker">PRÉVIA EM TEMPO REAL DO BANNER SELECIONADO</span>
      <small>{file?`Nova imagem selecionada: ${file.name}`:'Exibindo como ficará publicado no site'}</small>
     </div>
     <BannerCurvedPreview
      badge={defaultForSelected.badge}
      title={title||defaultForSelected.title}
      description1={title?description1:(description1||defaultForSelected.desc1)}
      description2={title?description2:(description2||defaultForSelected.desc2)}
      ctaLabel={buttonText.trim()||defaultForSelected.cta}
      imageUrl={activePreviewImg}
     />
    </div>

    <div className="master-control-buttons">
     <button className="master-primary" style={{marginTop:0}} disabled={busy}>
      {busy?'Salvando em WebP…':editing||(placement!=='home_extra'&&items.some(b=>b.placement===placement))?'Salvar banner':'Adicionar banner'}
     </button>
     {editing&&(
      <button type="button" className="master-outline" onClick={resetForm}>
       Cancelar edição
      </button>
     )}
    </div>
   </form>

   {error&&<p role="alert" className="master-error">{error}</p>}
   {notice&&<p role="status" className="master-notice" style={{marginTop:'12px'}}>{notice}</p>}
  </section>

  <section className="master-card">
   <h2>Banners cadastrados ({items.length})</h2>
   {items.length?(
    <div className="master-banner-list is-preview-cards">
     {items.map(b=>{
      const bBadge=b.placement==='home_hero'?'HERO PÁGINA INICIAL':b.placement==='buscas_hero'?'HERO EXPLORAR CARDÁPIOS':'BANNER EXTRA HOME';
      const defaultCta=b.placement==='home_hero'?DEFAULT_HOME_HERO_BANNER.button_text:b.placement==='buscas_hero'?'Explorar restaurantes agora':'Conferir agora';
      const bCta=b.button_text||defaultCta;
      return (
       <article key={b.id} className="master-saved-banner-card">
        <BannerCurvedPreview
         compact
         selected={editing?.id===b.id}
         badge={`${bBadge} · ${b.active?'PUBLICADO':'PAUSADO'}`}
         title={b.title}
         description1={b.description_1}
         description2={b.description_2}
         ctaLabel={bCta}
         imageUrl={b.image_url}
        />
        <div className="master-saved-banner-meta">
         <div>
          <strong style={{display:'block',fontSize:'15px'}}>{b.title}</strong>
          <p style={{margin:'2px 0'}}>{b.active?'Publicado':'Pausado'} · Botão: “{bCta}”{b.link_url?` · Link: ${b.link_url}`:''}</p>
         </div>
         <div className="master-control-buttons" style={{marginTop:0}}>
          <button
           className="master-outline"
           onClick={()=>{
            setEditing(b);
            setPlacement(b.placement||'home_extra');
            setTitle(b.title);
            setDescription1(b.description_1||'');
            setDescription2(b.description_2||'');
            setButtonText(b.button_text||defaultCta);
            setLink(b.link_url||'');
            setPosition(b.sort_order||0);
            setFile(null);
            setInputKey(x=>x+1);
            window.scrollTo({top:0,behavior:'smooth'});
           }}
          >
           Editar
          </button>
          <button className="master-outline" onClick={()=>void toggle(b)}>{b.active?'Pausar':'Publicar'}</button>
          <button className="master-danger" onClick={()=>void remove(b)}>Excluir</button>
         </div>
        </div>
       </article>
      );
     })}
    </div>
   ):(
    <p className="master-empty">Nenhum banner personalizado salvo (o site usa os banners padrão exibidos nas prévias acima até você personalizar ou adicionar).</p>
   )}
  </section>
 </div>;
}
