'use client';
import { useEffect, useState } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { adminClient } from '@/lib/admin';
import { MASTER_PLAN_OPTIONS, MASTER_SERVICE_OPTIONS } from '@/lib/domain';

type Restriction={restaurant_id:string;blocked:boolean;deleted_at:string|null};
type Assignment={restaurant_id:string;plan:string;plan_tier?:string;item_limit?:number|null;active_services?:string[]};
type Extras={restrictions:Restriction[];plans:Assignment[]};
type SubscriptionState={plan_tier:string;item_limit:number|null;active_services:string[]};
type Ranked={id:string;name:string;city:string;state:string;cuisine:string;sales:number;total:number};
type Banner={id:string;title:string;image_url:string;link_url:string;active:boolean;sort_order:number};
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

export function Banners(){
 const [items,setItems]=useState<Banner[]>([]);const [title,setTitle]=useState('');const [link,setLink]=useState('');const [file,setFile]=useState<File|null>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [inputKey,setInputKey]=useState(0);const [editing,setEditing]=useState<Banner|null>(null);const [position,setPosition]=useState(0);
 async function load(){const {data,error}=await adminClient().from('platform_banners').select('*').order('sort_order').order('created_at');if(error)setError('Não foi possível carregar os banners.');else setItems(data||[])}
 useEffect(()=>{void load()},[]);
 async function create(e:React.FormEvent){e.preventDefault();if(!file&&!editing)return;setError('');setNotice('');if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)){setError('Use JPG, PNG ou WebP de até 5 MB.');return;}if(link&&!/^(https?:\/\/|\/(?!\/))/.test(link)){setError('O link deve começar com https://, http:// ou /');return;}setBusy(true);const db=adminClient();let path='';let imageUrl=editing?.image_url||'';if(file){path=`${crypto.randomUUID()}.${file.type.split('/')[1]}`;const upload=await db.storage.from('platform-banners').upload(path,file,{contentType:file.type});if(upload.error){setError('Não foi possível enviar a imagem.');setBusy(false);return;}imageUrl=db.storage.from('platform-banners').getPublicUrl(path).data.publicUrl;}const fields={title:title.trim(),link_url:link.trim(),image_url:imageUrl,sort_order:position};const result=editing?await db.from('platform_banners').update(fields).eq('id',editing.id):await db.from('platform_banners').insert(fields);if(result.error){if(path)await db.storage.from('platform-banners').remove([path]);setError('Não foi possível salvar o banner.');}else{if(editing&&path){const oldPath=new URL(editing.image_url).pathname.split('/platform-banners/')[1];if(oldPath)await db.storage.from('platform-banners').remove([decodeURIComponent(oldPath)]);}setTitle('');setLink('');setFile(null);setEditing(null);setPosition(0);setInputKey(x=>x+1);setNotice('Banner salvo.');await load()}setBusy(false)}
 async function toggle(b:Banner){setError('');const {error}=await adminClient().from('platform_banners').update({active:!b.active}).eq('id',b.id);if(error)setError('Não foi possível alterar o banner.');else await load()}
 async function remove(b:Banner){if(!window.confirm(`Excluir o banner “${b.title}”?`))return;setError('');const db=adminClient();const {error}=await db.from('platform_banners').delete().eq('id',b.id);if(error){setError('Não foi possível excluir o banner.');return;}const path=new URL(b.image_url).pathname.split('/platform-banners/')[1];if(path)await db.storage.from('platform-banners').remove([decodeURIComponent(path)]);await load();setNotice('Banner excluído.')}
 return <div className="master-fade"><section className="master-card"><span className="master-kicker">PÁGINA INICIAL</span><h2>Gestão de banners</h2><p>Os banners ativos aparecem na página inicial do FOODDF.</p><form onSubmit={create} className="master-banner-form"><h3>{editing?'Editar banner':'Novo banner'}</h3><label className="master-label">Título e descrição da imagem<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ex.: Novidades da semana"/></label><label className="master-label">Link de destino (opcional)<input value={link} maxLength={500} onChange={e=>setLink(e.target.value)} placeholder="https://... ou /restaurantes/..."/></label><label className="master-label">Imagem do banner<input key={inputKey} required={!editing} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><label className="master-label">Ordem de exibição<input type="number" min="0" max="9999" value={position} onChange={e=>setPosition(Number(e.target.value))}/></label><p><strong>Recomendado: 1600 × 500 px · proporção 16:5.</strong> JPG, PNG ou WebP, até 5 MB. Centralize textos e elementos; as bordas podem ser cortadas no celular.</p><button className="master-primary" disabled={busy}>{busy?'Enviando…':editing?'Salvar banner':'Adicionar banner'}</button>{editing&&<button type="button" className="master-outline" onClick={()=>{setEditing(null);setTitle('');setLink('');setPosition(0);setFile(null);setInputKey(x=>x+1)}}>Cancelar edição</button>}</form>{error&&<p role="alert" className="master-error">{error}</p>}{notice&&<p role="status" className="master-notice">{notice}</p>}</section><section className="master-card"><h2>Banners cadastrados</h2>{items.length?<div className="master-banner-list">{items.map(b=><article key={b.id}><img src={b.image_url} alt=""/><div><strong>{b.title}</strong><p>{b.active?'Publicado':'Pausado'}</p><div className="master-control-buttons"><button className="master-outline" onClick={()=>{setEditing(b);setTitle(b.title);setLink(b.link_url);setPosition(b.sort_order);setFile(null);setInputKey(x=>x+1);window.scrollTo({top:0,behavior:'smooth'})}}>Editar</button><button className="master-outline" onClick={()=>void toggle(b)}>{b.active?'Pausar':'Publicar'}</button><button className="master-danger" onClick={()=>void remove(b)}>Excluir</button></div></div></article>)}</div>:<p className="master-empty">Nenhum banner cadastrado.</p>}</section></div>;
}
