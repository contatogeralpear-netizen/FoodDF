import type {Product} from './domain';
import { priceIngredients, splitCartKey } from './ingredients';
export function cartItems(products:Product[], cart:Record<string,number>){
 return Object.entries(cart).flatMap(([key,quantity])=>{
  const [id,...parts]=key.split('::');const product=products.find(p=>p.id===id);const split=splitCartKey(parts);
  if(!product||!split||!Number.isInteger(quantity)||quantity<1||quantity>20||new Set(split.extraIds).size!==split.extraIds.length)return [];
  const extras=split.extraIds.map(id=>product.extras?.find(e=>e.id===id));if(extras.some(e=>!e))return [];
  const chosen=extras.filter(e=>!!e);
  let ingredients;try{ingredients=priceIngredients(product.ingredients||[],split.choices);}catch{return [];}
  return [{...product,id:key,baseId:id,selectedExtras:chosen,ingredientChoices:split.choices,ingredientLines:ingredients.lines,price:product.price+chosen.reduce((s,e)=>s+e.price,0)+ingredients.extra}];
 });
}
export function trackCatalog(slug:string,kind:'visit'|'whatsapp'){
 try{let visitor=sessionStorage.getItem('fooddf-visitor');if(!visitor){visitor=crypto.randomUUID();sessionStorage.setItem('fooddf-visitor',visitor);}void fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({restaurant_slug:slug,visitor,kind}),keepalive:true}).catch(()=>{});}catch{/* Statistics never interrupt an order. */}
}
