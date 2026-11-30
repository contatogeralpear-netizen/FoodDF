import { test, expect, type Page } from '@playwright/test';
import { newRestaurant, newProduct } from '../src/lib/admin';

// Browser interaction tests use an isolated API fixture. Real RLS/CRUD are tested
// separately by admin-security.sql, inside a rolled-back database transaction.
async function fixture(page:Page, allowed=true,empty=false){
 const store={...newRestaurant(),id:'brasa-burger',owner_id:'550e8400-e29b-41d4-a716-446655440001',slug:'brasa-burger',name:'Brasa Burger',address:'CLS 308, Loja 12',whatsapp:'5561982429847',status:'published',payment_methods:['pix','cash','card'],description:'Hambúrgueres artesanais feitos na hora.',opening_hours:newRestaurant().opening_hours.map(h=>({...h,open:'00:00',close:'23:59'}))};
 const order={id:'550e8400-e29b-41d4-a716-446655440002',reference:1042,status:'awaiting_confirmation',fulfillment:'delivery',customer_name:'Cliente Exemplo',customer_phone:'61999990000',address:'Rua Exemplo, 10',notes:'',items:[{name:'Brasa Bacon',quantity:1}],total:3990,payment_method:'cash',payment_status:'pending',created_at:new Date().toISOString(),history:[{status:'awaiting_confirmation',at:new Date().toISOString()}]};
 const tables:Record<string,Record<string,unknown>[]>={restaurants:[store],products:[{...newProduct(store.id),id:'brasa-bacon',name:'Brasa Bacon',description:'Burger com cheddar e bacon',price:3490,featured:true}],categories:[{id:crypto.randomUUID(),restaurant_id:store.id,name:'Lanches',sort_order:1}],restaurant_plans:[],order_reviews:[]};
 const user={id:'550e8400-e29b-41d4-a716-446655440001',email:'admin@fooddf.invalid',aud:'authenticated',role:'authenticated',email_confirmed_at:allowed?new Date().toISOString():null,app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
 if(empty){tables.restaurants=[];tables.products=[];tables.categories=[];}
 await page.addInitScript(({user})=>localStorage.setItem('sb-qegwmsvwmanppoksqsgp-auth-token',JSON.stringify({access_token:'eyJhbGciOiJIUzI1NiJ9.eyJleHAiOjQxMDAwMDAwMDB9.fixture',refresh_token:'fixture',expires_at:4100000000,expires_in:3600,token_type:'bearer',user})),{user});
 await page.route('https://qegwmsvwmanppoksqsgp.supabase.co/**',async route=>{
  const req=route.request();const url=new URL(req.url());let data:unknown=null;
  if(url.pathname==='/auth/v1/user')data=user;
  else if(url.pathname.endsWith('/rpc/fooddf_is_admin'))data=false;
  else if(url.pathname.endsWith('/rpc/fooddf_has_panel_access'))data=allowed;
  else if(url.pathname.endsWith('/rpc/fooddf_create_restaurant')){data={...store,...req.postDataJSON().payload,id:crypto.randomUUID()};tables.restaurants.push(data as Record<string,unknown>);}
  else if(url.pathname.endsWith('/rpc/fooddf_delete_restaurant')){const {rid}=req.postDataJSON();tables.restaurants=tables.restaurants.filter(r=>r.id!==rid);tables.products=tables.products.filter(p=>p.restaurant_id!==rid);tables.categories=tables.categories.filter(c=>c.restaurant_id!==rid);data=true;}
  else if(url.pathname.endsWith('/rpc/fooddf_admin_metrics'))data=[];
  else if(url.pathname.endsWith('/rpc/fooddf_current_plan'))data='none';
  else if(url.pathname.endsWith('/rpc/fooddf_restaurant_orders'))data=[order];
  else if(url.pathname.endsWith('/rpc/fooddf_advance_order')){const next:Record<string,string>={awaiting_confirmation:'preparing',preparing:'ready',ready:'delivering',delivering:'completed'};order.status=next[order.status];order.history.push({status:order.status,at:new Date().toISOString()});data=order.status;}
  else if(url.pathname.endsWith('/rpc/fooddf_set_order_status')){const body=req.postDataJSON();order.status=body.p_status;if(body.p_payment_status)order.payment_status=body.p_payment_status;order.history.push({status:order.status,at:new Date().toISOString()});data={id:order.id,status:order.status,payment_status:order.payment_status};}
  else if(url.pathname.endsWith('/rpc/fooddf_update_order')){const body=req.postDataJSON();Object.assign(order,{customer_name:body.p_customer_name,customer_phone:body.p_customer_phone,fulfillment:body.p_fulfillment,address:body.p_address,notes:body.p_notes,payment_method:body.p_payment_method,payment_status:body.p_payment_status,status:body.p_status,items:body.p_items,total:body.p_total});data={id:order.id,total:order.total,status:order.status};}
  else if(url.pathname.endsWith('/rpc/fooddf_remove_order')){data=true;}
  else if(url.pathname.endsWith('/rpc/fooddf_product_limit')){data=10;}
  else if(url.pathname.endsWith('/rpc/fooddf_restaurant_services_plans')){data={plan_tier:'none',item_limit:10,active_services:[],orders:[]};}
  else if(url.pathname.endsWith('/rpc/fooddf_request_service_plan')){data={id:crypto.randomUUID(),status:'requested'};}
  else if(url.pathname.endsWith('/rpc/fooddf_rename_category')){const body=req.postDataJSON();const c=tables.categories.find(c=>c.id===body.category_id)!;tables.products.forEach(p=>{if(p.category===c.name)p.category=body.new_name});c.name=body.new_name;}
  else if(url.pathname.startsWith('/storage/v1/object/list/')){data=[];}
  else if(url.pathname.startsWith('/storage/v1/object/')){if(req.method()==='POST')data={Key:url.pathname};else return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBzQAAAAASUVORK5CYII=','base64')});}
  else if(url.pathname.startsWith('/rest/v1/')){
   const table=url.pathname.split('/').pop()!;const matches=(row:Record<string,unknown>)=>[...url.searchParams].every(([key,v])=>!v.startsWith('eq.')||String(row[key])===v.slice(3));
   if(!tables[table])throw Error(`Unhandled fixture table ${table}`);
   if(req.method()==='PATCH'){tables[table].filter(matches).forEach(row=>Object.assign(row,req.postDataJSON()));}
   if(req.method()==='POST'){const body=req.postDataJSON();const existing=table==='restaurant_plans'?tables[table].find(r=>r.restaurant_id===body.restaurant_id):undefined;if(existing)Object.assign(existing,body);else tables[table].push({id:crypto.randomUUID(),...body});data=existing||tables[table].at(-1);}
   else if(req.method()==='DELETE'){tables[table]=tables[table].filter(r=>!matches(r));data=null;}
   else data=tables[table].filter(matches);
   if(req.headers()['accept']?.includes('vnd.pgrst.object'))data=Array.isArray(data)?data[0]||null:data;
  }else throw Error(`Unhandled fixture request ${url.pathname}`);
  await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
 });
 return tables;
}
async function nav(page:Page,name:string){if(await page.getByRole('button',{name:'Abrir navegação'}).isVisible())await page.getByRole('button',{name:'Abrir navegação'}).click();await page.getByRole('navigation',{name:'Navegação administrativa'}).getByRole('button',{name,exact:true}).click();}
const save=(page:Page,name:string)=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first().click();

test('painel: produto, foto, adicionais, categorias, configurações e persistência',async({page},info)=>{
 const tables=await fixture(page);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/paineladministativo');await expect(page.getByRole('heading',{name:'Olá, Brasa Burger!'})).toBeVisible();
 await expect(page.getByRole('switch',{name:'Restaurante aberto'})).toBeChecked();await expect(page.getByLabel('Selecionar restaurante')).toHaveCount(0);await expect(page.getByRole('button',{name:'Cadastrar restaurante',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Cadastrar meu restaurante',exact:true})).toHaveCount(0);await expect(page.getByText(/31\/12/)).toHaveCount(0);
 await page.screenshot({path:`artifacts/admin-overview-${info.project.name}.png`,fullPage:true});
 await nav(page,'Cardápio');await page.getByRole('button',{name:'Editar Brasa Bacon',exact:true}).click();
 await expect(page.getByText('1200 × 900 px · horizontal (4:3)')).toBeVisible();
 await page.getByLabel('Preço promocional (R$)',{exact:true}).fill('2990');
 await page.getByRole('button',{name:'Adicionar opção'}).click();await page.getByLabel('Nome adicional 1').fill('Bacon extra');await page.getByLabel('Valor adicional 1').fill('500');
 await page.locator('input[type=file]').setInputFiles({name:'burger.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBzQAAAAASUVORK5CYII=','base64')});
 await expect(page.getByRole('button',{name:'Remover imagem'})).toBeVisible();
 await page.screenshot({path:`artifacts/admin-product-${info.project.name}.png`,fullPage:true});
 await save(page,'Salvar produto');await expect(page.getByRole('heading',{name:'Meu cardápio'})).toBeVisible();
 expect(tables.products[0].promo_price).toBe(2990);expect(tables.products[0].image_url).toContain('/restaurant-images/');expect(tables.products[0].extras).toHaveLength(1);
 await page.getByRole('switch',{name:'Disponibilidade Brasa Bacon'}).click();await expect(page.getByText('Pausado',{exact:true})).toBeVisible();expect(tables.products[0].active).toBe(false);
 await page.getByRole('button',{name:'Gerenciar categorias'}).click();await page.getByRole('button',{name:'Renomear Lanches'}).click();await page.getByLabel('Novo nome da categoria').fill('Artesanais');await page.getByRole('button',{name:'Salvar nome'}).click();await expect(page.getByRole('button',{name:'Renomear Artesanais'})).toBeVisible();expect(tables.products[0].category).toBe('Artesanais');await page.getByRole('button',{name:'Fechar janela'}).click();
 await nav(page,'Pagamentos e entrega');
 await expect(page.getByRole('heading',{name:'Cidades atendidas'})).toBeVisible();
 const pixInput=page.getByLabel('Chave Pix',{exact:true});
 await expect(pixInput).toHaveAttribute('type','password');
 await pixInput.fill('contato@brasaburger.test');
 await page.getByRole('button',{name:'Exibir chave Pix'}).click();
 await expect(pixInput).toHaveAttribute('type','text');
 await page.getByRole('button',{name:'Ocultar chave Pix'}).click();
 await expect(pixInput).toHaveAttribute('type','password');
 await page.getByLabel('Taxa de entrega (R$)').fill('750');
 await page.getByRole('switch',{name:'Aceitar Pix'}).click();
 await page.getByLabel('Selecionar cidade atendida').selectOption('Asa Norte');
 await page.getByRole('button',{name:'Adicionar',exact:true}).click();
 await expect(page.locator('.admin-area-tags')).toContainText('Asa Norte');
 await save(page,'Salvar configurações');await expect(page.getByRole('status')).toContainText('Restaurante salvo');expect(tables.restaurants[0].delivery_fee).toBe(750);expect(tables.restaurants[0].payment_methods).not.toContain('pix');expect(tables.restaurants[0].neighborhoods).toContain('Asa Norte');
 await page.reload();await expect(page.getByRole('heading',{name:'Olá, Brasa Burger!'})).toBeVisible();await nav(page,'Cardápio');await expect(page.getByText('Pausado',{exact:true})).toBeVisible();await expect(page.locator('tbody')).toContainText('29,90');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);expect(errors).toEqual([]);
});

test('painel: cadastro inicial individual e planos sem cobrança',async({page},info)=>{
 const tables=await fixture(page,true,true);await page.goto('/paineladministativo');await expect(page.getByRole('heading',{name:'Você ainda não cadastrou o seu restaurante!'})).toBeVisible();await expect(page.getByRole('button',{name:'Cadastrar meu restaurante',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Criar meu restaurante grátis'}).click();await expect(page.getByRole('heading',{name:'Cadastro do restaurante'})).toBeVisible();
 await expect(page.getByText('512 × 512 px · quadrada (1:1)')).toBeVisible();await expect(page.getByText('1600 × 600 px · horizontal (8:3)')).toBeVisible();
 await page.getByLabel('Nome do restaurante',{exact:true}).fill('Restaurante Modelo 2');await page.getByLabel('WhatsApp para pedidos').fill('5561982429847');await expect(page.getByLabel('WhatsApp para pedidos')).toHaveValue('(61) 98242-9847');await page.getByLabel('Telefone de contato').fill('6133330000');await expect(page.getByLabel('Telefone de contato')).toHaveValue('(61) 3333-0000');await page.locator('.admin-slug input').fill('modelo-dois');await save(page,'Salvar alterações');await expect(page.getByRole('status')).toContainText('Restaurante salvo');expect(tables.restaurants).toHaveLength(1);expect(tables.restaurants[0].status).toBe('draft');expect(tables.restaurants[0].whatsapp).toBe('5561982429847');
 await page.getByRole('button',{name:'Endereço',exact:true}).click();await page.getByLabel('Endereço completo').fill('Rua fictícia, 10');await page.getByLabel('Estado',{exact:true}).selectOption('SP');await page.getByLabel('Cidade',{exact:true}).selectOption('São Paulo');await save(page,'Salvar alterações');await expect(page.getByRole('status')).toContainText('Restaurante salvo');
 await nav(page,'Serviços e Planos');await expect(page.getByRole('heading',{name:'Serviços para o restaurante'})).toBeVisible();await expect(page.getByRole('heading',{name:'Planos mensais de cadastro de itens'})).toBeVisible();await page.getByRole('button',{name:'ADQUIRIR'}).first().click();await expect(page.getByText('Calma que em breve esta função irá funcionar, trazendo uma nova experiência para você.')).toBeVisible();await page.getByRole('button',{name:'Entendi, quero ser avisado'}).click();
 await page.screenshot({path:`artifacts/admin-plans-${info.project.name}.png`,fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('conta não autorizada não recebe o painel',async({page})=>{await fixture(page,false);await page.goto('/paineladministativo');await expect(page.getByRole('heading',{name:'Acesso restrito'})).toBeVisible();await expect(page.getByRole('navigation',{name:'Navegação administrativa'})).toHaveCount(0);});

test('restaurante acompanha e avança etapas do pedido',async({page})=>{await fixture(page);await page.goto('/paineladministativo');await expect(page.getByRole('heading',{name:'Olá, Brasa Burger!'})).toBeVisible();await nav(page,'Pedidos');await expect(page.getByRole('heading',{name:'Pedido FD1042'})).toBeVisible();await page.getByRole('button',{name:'Confirmar e iniciar preparo'}).click();await expect(page.getByText('Pedido sendo preparado').first()).toBeVisible();await page.getByRole('button',{name:'Marcar como embalado'}).click();await expect(page.getByText('Pedido sendo embalado').first()).toBeVisible();await page.getByRole('button',{name:'Marcar como enviado'}).click();await expect(page.getByText('Pedido enviado').first()).toBeVisible();await page.getByRole('button',{name:'Marcar como entregue'}).click();await expect(page.getByText('Pedido entregue').first()).toBeVisible();});

test('painel: prévia 9:16 e exclusão permanente com confirmação',async({page})=>{
 const tables=await fixture(page);
 await page.goto('/paineladministativo');
 await expect(page.getByRole('heading',{name:'Olá, Brasa Burger!'})).toBeVisible();
 await nav(page,'Restaurante');
 await expect(page.getByText('9:16',{exact:true})).toBeVisible();
 await expect(page.locator('.admin-phone-store-top')).toContainText('Brasa Burger');
 await expect(page.locator('.admin-phone')).toContainText('Favoritar Brasa Burger');
 const phoneBox=await page.locator('.admin-phone').boundingBox();
 expect(phoneBox).toBeTruthy();
 expect(Math.abs((phoneBox!.width/phoneBox!.height)-(9/16))).toBeLessThan(0.03);
 await page.getByRole('button',{name:'Excluir restaurante permanentemente'}).click();
 await expect(page.getByRole('dialog')).toBeVisible();
 await expect(page.getByText('Atenção: tudo será apagado permanentemente e será impossível recuperar.')).toBeVisible();
 const confirmBtn=page.getByRole('button',{name:'Sim, excluir permanentemente'});
 await expect(confirmBtn).toBeDisabled();
 await page.getByRole('checkbox').check();
 await expect(confirmBtn).toBeEnabled();
 await confirmBtn.click();
 await expect(page.getByRole('heading',{name:'Você ainda não cadastrou o seu restaurante!'})).toBeVisible();
 expect(tables.restaurants).toHaveLength(0);
});
