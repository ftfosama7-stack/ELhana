import { CONTACT_DIRECTORY, SOCIAL_FOLLOWERS_DEFAULTS } from './contact-directory.js';
(()=>{"use strict";
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],root=document.documentElement;root.classList.add('js');
const WA="201505945894",RM=matchMedia("(prefers-reduced-motion:reduce)").matches;
// ===== السيارات الحقيقية: أضفها هنا. أسماء الحقول = أعمدة قاعدة البيانات (database/schema.sql) لسهولة النقل لمشروع React =====
// {slug,brand,model,year,status:"available|reserved|sold|unpublished",price,mileage_km,transmission,fuel,color_ar,color_en,body_condition_ar,body_condition_en,
//  description_ar,description_en,cash_available,installment_available,down_payment,remaining_amount,installment_months,installment_amount,
//  installment_notes_ar,installment_notes_en,images:[],created_at}
const CARS=[];
let BACKEND_CARS=null;
// طبقة البيانات الحالية: مصدر محلي فارغ فقط. لاحقًا يمكن استبدال read() بمصدر قاعدة بيانات
// دون تغيير وظائف البحث والفلاتر والعرض. لا تُخزّن مفاتيح أو بيانات سرية هنا.
const CAR_SCHEMA=Object.freeze({
 identity:["slug","brand","brand_ar","brand_en","model","model_ar","model_en","year"],
 commerce:["status","price","cash_available","installment_available","down_payment","remaining_amount","installment_months","installment_amount","installment_notes_ar","installment_notes_en"],
 specifications:["mileage_km","transmission","fuel","color_ar","color_en","body_condition_ar","body_condition_en","description_ar","description_en"],
 media:["images"],
 audit:["created_at","updated_at"]
});
const normalizeCar=c=>({...c,price:Number(c.price)>0?Number(c.price):null,installment_months:Number.isFinite(Number(c.installment_months))?Number(c.installment_months):null,images:(Array.isArray(c.images)?c.images:[]).map(safe).filter(Boolean)});
const carRepository=Object.freeze({
 read:()=>Array.isArray(BACKEND_CARS)?BACKEND_CARS:CARS,
 list:()=>carRepository.read().filter((c,k,a)=>c&&c.slug&&c.brand&&c.model&&ST[c.status]&&a.findIndex(x=>x.slug===c.slug)===k).map(normalizeCar),
 findBySlug:slug=>carRepository.list().find(c=>c.slug===slug)||null
});
const TX={automatic:["أوتوماتيك","Automatic"],manual:["يدوي","Manual"],cvt:["CVT","CVT"],dct:["DCT","DCT"],other:["أخرى","Other"],petrol:["بنزين","Petrol"],diesel:["سولار","Diesel"],hybrid:["هجين","Hybrid"],electric:["كهرباء","Electric"],gas:["غاز","Gas"]};
let L="ar",cur=null,gi=0,curCar=null;try{L=localStorage.getItem("alhana-static-lang")==="en"?"en":"ar"}catch{}
const t=(a,e)=>L==="ar"?a:e,lab=k=>TX[k]?TX[k][L==="ar"?0:1]:"",esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nf=n=>Number(n).toLocaleString("en-US"),pick=(c,k)=>c[k+"_"+L]||c[k+"_ar"]||c[k+"_en"]||"",wa=x=>`https://wa.me/${WA}?text=${encodeURIComponent(x)}`;
const TEL="+201505945847",ST={available:["متاحة","Available"],reserved:["محجوزة","Reserved"],sold:["مباعة","Sold"]},stl=k=>ST[k][L==="ar"?0:1],safe=u=>/^(https?:\/\/|\/|\.\/|data:image\/)/i.test(String(u))?String(u):"",
CARSVG='<svg viewBox="0 0 64 40" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 28v-6l5-9h28l8 9h9v6"/><path d="M6 28h52M16 22h26"/><circle cx="18" cy="30" r="4" fill="#101615"/><circle cx="46" cy="30" r="4" fill="#101615"/></svg>';
let LIST=carRepository.list();
const data=()=>LIST,title=c=>`${c["brand_"+L]||c.brand} ${c["model_"+L]||c.model} ${c.year||""}`.trim(),link=c=>{const u=new URL(location.href);u.hash="";u.searchParams.set("car",c.slug);return u.href},V=id=>$("#"+id).value;
const norm=x=>String(x??"").toLocaleLowerCase("ar").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[ً-ٰٟ]/g,"").replace(/ـ/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
addEventListener("error",e=>{const i=e.target;if(i&&i.tagName==="IMG"&&i.closest(".ph,.gal"))i.outerHTML=CARSVG},true);
addEventListener("load",e=>{const i=e.target;if(i&&i.tagName==="IMG"&&i.closest(".ph"))i.classList.add("img-ready")},true);

// Reveal is opt-in only after this module loads, so a failed/disabled JS load never hides content.
const io="IntersectionObserver" in window?new IntersectionObserver(es=>es.forEach(({target,isIntersecting})=>{
 // Toggle in both directions: elements reveal again when re-entering the viewport.
 target.classList.toggle("in",isIntersecting);
}),{threshold:.12,rootMargin:"0px 0px -8% 0px"}):null;
const watch=e=>{
 if(!e||e.dataset.scrollRevealObserved==="true")return;
 e.dataset.scrollRevealObserved="true";
 if(!io){e.classList.add("in");return}
 e.classList.add("rv");io.observe(e);
};

const videoBlock=c=>{if(c.video_file)return `<video class="car-video" controls playsinline preload="metadata" src="${esc(c.video_file)}"></video>`;if(c.video_url&&/^https:\/\//.test(c.video_url))return `<a class="video-link" href="${esc(c.video_url)}" target="_blank" rel="noopener noreferrer">▶ ${t("شاهد فيديو السيارة","Watch the car video")}</a>`;return ""};
const newTag=c=>c.new_until&&Date.parse(c.new_until)>Date.now()?'<span class="tag-new">NEW</span>':"";
const priceHtml=c=>{if(!c.price)return t("اتصل لمعرفة السعر","Call for price");const d=Number(c.discount_egp)||0;return d>0&&d<c.price?`${nf(c.price-d)} ${t("ج.م","EGP")} <s class="was">${nf(c.price)}</s>`:`${nf(c.price)} ${t("ج.م","EGP")}`};
function filtered(){const q=norm(V("fq")).trim(),b=V("fb"),mn=Math.max(0,Number(V("fmin"))||0),mx=Math.max(0,Number(V("fmax"))||0),y=Math.max(0,Number(V("fy"))||0),tr=V("ft"),fu=V("ff"),p=V("fp"),st=V("fst"),s=V("fs"),rk=c=>c.status==="sold"?1:0;
 return data().filter(c=>(!q||norm(`${c.brand} ${c.model} ${c.brand_ar||""} ${c.model_ar||""} ${c.year}`).includes(q))&&(!b||c.brand===b)&&(!mn||c.price!=null&&c.price>=mn)&&(!mx||c.price!=null&&c.price<=mx)&&(!y||Number(c.year)>=y)&&(!tr||c.transmission===tr)&&(!fu||c.fuel===fu)&&(p!=="cash"||c.cash_available===true)&&(p!=="installment"||c.installment_available===true)&&(!st||c.status===st))
 .sort((a,b)=>(s==="manual"?Number(!!b.is_pinned)-Number(!!a.is_pinned):0)||rk(a)-rk(b)||(s==="manual"?(Number(a.display_order)||0)-(Number(b.display_order)||0)||String(b.created_at||"").localeCompare(String(a.created_at||"")):s==="new"?String(b.created_at||"").localeCompare(String(a.created_at||""))||(Number(b.year)||0)-(Number(a.year)||0):s==="yhi"?(Number(b.year)||0)-(Number(a.year)||0):s==="ylo"?(Number(a.year)||0)-(Number(b.year)||0):(a.price==null)-(b.price==null)||(s==="lo"?(a.price??Infinity)-(b.price??Infinity):(b.price??-Infinity)-(a.price??-Infinity))))}
function facets(){const f=(id,vals,fmt)=>{const e=$("#"+id),k=e.value;e.innerHTML=`<option value="">${t("الكل","Any")}</option>`+vals.map(v=>`<option value="${esc(v)}">${esc(fmt?fmt(v):v)}</option>`).join("");e.value=[...e.options].some(o=>o.value===k)?k:""};
 const brands=[...new Set(data().map(c=>c.brand).filter(Boolean))].sort((a,b)=>norm(a).localeCompare(norm(b)));f("fb",brands,v=>{const c=data().find(x=>x.brand===v);return c?.["brand_"+L]||v});f("fy",[...new Set(data().map(c=>Number(c.year)).filter(Number.isFinite))].sort((a,b)=>b-a),v=>t(`من ${v}`,`${v} and newer`))}
function render(){const l=filtered(),all=data().length;
 const featured=data().filter(c=>c.status==="available").slice(0,3),featureBox=$("#featuredCars");
 featureBox.innerHTML=featured.length?featured.map(c=>`<article class="car" data-slug="${esc(c.slug)}"><div class="ph">${c.images[0]?`<img src="${esc(c.images[0])}" alt="${esc(title(c))}" loading="lazy" decoding="async" width="640" height="480">`:CARSVG}<span class="tag ok">${stl(c.status)}</span>${newTag(c)}</div><div class="cb"><h3><button class="car-link" type="button">${esc(title(c))}</button></h3><p class="meta">${c.mileage_km!=null?nf(c.mileage_km)+" "+t("كم","km"):""}</p><p class="price">${priceHtml(c)}</p><div class="car-quick-actions"><button type="button" data-car-action="favorite" aria-label="إضافة للمفضلة" data-aria-ar="إضافة للمفضلة" data-aria-en="Add to favorites">♡</button><button type="button" data-car-action="compare" aria-label="إضافة للمقارنة" data-aria-ar="إضافة للمقارنة" data-aria-en="Add to compare">⇄</button></div></div></article>`).join(""):`<div class="featured-empty" style="grid-column:1/-1" data-ar="سيتم عرض السيارات المميزة عند نشر سيارات فعلية من المعرض. للاستفسار عن المتاح، تواصل معنا مباشرة." data-en="Featured vehicles will appear when real showroom listings are published. Contact us directly to ask what is available.">${t("سيتم عرض السيارات المميزة عند نشر سيارات فعلية من المعرض. للاستفسار عن المتاح، تواصل معنا مباشرة.","Featured vehicles will appear when real showroom listings are published. Contact us directly to ask what is available.")}</div>`;
 featureBox.querySelectorAll(".car").forEach(e=>{e.addEventListener("click",ev=>{if(!ev.target.closest("[data-car-action]"))openCar(e.dataset.slug)});watch(e)});
 $("#cars").innerHTML=l.map(c=>`<article class="car${c.status==="sold"?" sold":""}" data-slug="${esc(c.slug)}"><div class="ph">${c.images[0]?`<img src="${esc(c.images[0])}" alt="${esc(title(c))}" loading="lazy" decoding="async" width="640" height="480">`:CARSVG}<span class="tag ${c.status==="sold"?"sold":c.status==="available"?"ok":""}">${stl(c.status)}</span>${newTag(c)}</div><div class="cb"><h3><button class="car-link" type="button">${esc(title(c))}</button></h3><p class="meta">${c.mileage_km!=null?nf(c.mileage_km)+" "+t("كم","km"):""}</p><p class="price">${priceHtml(c)}</p><div class="chips">${c.cash_available?`<span class="chip">${t("كاش","Cash")}</span>`:""}${c.installment_available?`<span class="chip i">${t("تقسيط","Installment")}</span>`:""}${c.instant_delivery?`<span class="chip">${t("استلام فوري","Instant delivery")}</span>`:""}${c.trade_in_available?`<span class="chip">${t("استبدال","Trade-in")}</span>`:""}</div><div class="car-quick-actions"><button type="button" data-car-action="favorite" aria-label="إضافة للمفضلة" data-aria-ar="إضافة للمفضلة" data-aria-en="Add to favorites">♡</button><button type="button" data-car-action="compare" aria-label="إضافة للمقارنة" data-aria-ar="إضافة للمقارنة" data-aria-en="Add to compare">⇄</button></div></div></article>`).join("");
 $$("#cars .car").forEach((e,i)=>{e.addEventListener("click",ev=>{if(!ev.target.closest("[data-car-action]"))openCar(e.dataset.slug)});e.style.setProperty("--d",(i%3)*.08+"s");watch(e)});
 $("#filters").hidden=false;$("#reset").hidden=!all;$("#count").textContent=all?t(`${l.length} من ${all} سيارة`,`${l.length} of ${all} cars`):"";
 $("#emptyT").textContent=all?t("لا توجد سيارات مطابقة","No matching cars"):t("لا توجد سيارات معروضة حاليًا","No cars on display right now");
 $("#emptyP").textContent=all?t("جرّب تغيير البحث أو الفلاتر أو أعد ضبطها.","Try changing the search or filters, or reset them."):t("تواصل معنا على واتساب أو بالاتصال لمعرفة السيارات المتاحة والأسعار المحدّثة.","Message us on WhatsApp or call to hear about available cars and current prices.");
 $("#empty").hidden=l.length>0;$("#goInst").hidden=!all;$("#askInst").hidden=!!all;$("#askInst").href=wa(t("أرغب في الاستفسار عن السيارات المتاحة بالتقسيط.","I’d like to ask about available cars on installment."))}

const dlg=$("#dlg");
function gal(c){const n=c.images.length;if(!n)return`<div class="ph">${CARSVG}</div>`;
 return`<div class="gal"><img id="gi" src="${esc(c.images[gi])}" alt="${esc(title(c))} — ${gi+1}/${n}" decoding="async">${n>1?`<button class="gal-btn p" type="button" data-g="-1" aria-label="${t("الصورة السابقة","Previous photo")}">${L==="ar"?"›":"‹"}</button><button class="gal-btn n" type="button" data-g="1" aria-label="${t("الصورة التالية","Next photo")}">${L==="ar"?"‹":"›"}</button><span class="gal-count">${gi+1} / ${n}</span>`:""}</div>${n>1?`<div class="thumbs">${c.images.map((u,k)=>`<button type="button" data-i="${k}" aria-label="${t("صورة","Photo")} ${k+1}" aria-current="${k===gi}"><img src="${esc(u)}" alt="" loading="lazy" width="64" height="48"></button>`).join("")}</div>`:""}`}
function go(i){const n=curCar.images.length;gi=(i+n)%n;const im=$("#gi");im.src=curCar.images[gi];im.alt=`${title(curCar)} — ${gi+1}/${n}`;$(".gal-count").textContent=`${gi+1} / ${n}`;$$(".thumbs button").forEach((b,k)=>b.setAttribute("aria-current",String(k===gi)))}
function updatePageMeta(c=null){const baseTitle=t("الهنا لتجارة السيارات | ALHANA MOTORS","ALHANA MOTORS | Used cars in 10th of Ramadan"),baseDesc=t("الهنا لتجارة السيارات في العاشر من رمضان — سيارات مستعملة بنظام الكاش والتقسيط. تصفّح السيارات وتواصل مع المعرض مباشرة.","ALHANA MOTORS in 10th of Ramadan, Egypt: used cars for cash or installments. Browse the cars and contact the showroom directly.");const titleText=c?`${title(c)} | ${L==="ar"?"الهنا لتجارة السيارات":"ALHANA MOTORS"}`:baseTitle;const desc=c?t(`استفسر عن ${title(c)} لدى الهنا لتجارة السيارات في العاشر من رمضان.`,`Ask ALHANA MOTORS about ${title(c)} in 10th of Ramadan, Egypt.`):baseDesc;document.title=titleText;$("meta[name=description]").content=desc;$("meta[property='og:title']").content=titleText;$("meta[property='og:description']").content=desc}
function openCar(slug,updateUrl=true){const c=carRepository.findBySlug(slug);if(!c)return;if(cur!==slug){gi=0;window.dispatchEvent(new CustomEvent("alhana:vehicle-view",{detail:{slug}}))}cur=slug;curCar=c;updatePageMeta(c);const sold=c.status==="sold",m=n=>n!=null?`${nf(n)} ${t("ج.م","EGP")}`:null,row=(k,v)=>v?`<div><b>${k}</b>${esc(v)}</div>`:"";const customRows=Object.entries(c.specifications||{}).filter(([k,v])=>String(k).trim()&&["string","number","boolean"].includes(typeof v)).map(([k,v])=>`<div><b>${esc(k)}</b>${esc(String(v))}</div>`).join(""),features=[...((L==="ar"?c.features_ar:c.features_en)||[]),...((L==="ar"?c.extra_features_ar:c.extra_features_en)||[])],featureLine=features.length?`<div class="rows car-features"><div><b>${t("التجهيزات","Features")}</b>${features.map(x=>esc(x)).join(" · ")}</div></div>`:"";
 const months=Number(c.installment_months),validMonths=Number.isFinite(months)&&months>0,inst=c.installment_available?[c.down_payment!=null?`${t("المقدم","Down payment")}: <b>${m(c.down_payment)}</b>`:"",c.remaining_amount!=null?`${t("المتبقي","Remaining")}: <b>${m(c.remaining_amount)}</b>`:"",validMonths?`${months} ${t("شهر","months")}`:"",c.installment_amount!=null?`${t("القسط الشهري","Monthly")}: <b>${m(c.installment_amount)}</b>`:"",pick(c,"installment_notes")?`${t("ملاحظات","Notes")}: ${esc(pick(c,"installment_notes"))}`:""].filter(Boolean):[];
 const msg=`${sold?t("أرغب في الاستفسار عن سيارات مشابهة لـ","I’d like to ask about cars similar to"):t("أرغب في الاستفسار عن السيارة:","I’d like to inquire about this car:")} ${title(c)}\n${link(c)}`;
 dlg.innerHTML=`<button class="x" type="button" aria-label="${t("إغلاق","Close")}" id="xb">×</button><button class="x ml" type="button" id="ml" aria-label="${L==="ar"?"English":"العربية"}">${L==="ar"?"EN":"ع"}</button><div class="mg"><div class="gp">${gal(c)}${videoBlock(c)}</div><div><span class="tag st ${sold?"sold":c.status==="available"?"ok":""}">${stl(c.status)}</span>${newTag(c)}<h2 id="dt">${esc(title(c))}</h2><p class="price" style="margin:0 0 6px">${priceHtml(c)}</p>${pick(c,"offer")?`<p class="offer-line">🏷 ${esc(pick(c,"offer"))}</p>`:""}
 <div class="rows">${row(t("الماركة","Brand"),pick(c,"brand"))}${row(t("الموديل","Model"),pick(c,"model"))}${row(t("الفئة","Trim"),pick(c,"trim"))}${row(t("سنة الصنع","Year"),c.year?String(c.year):"")}${row(t("الكيلومترات","Mileage"),c.mileage_km!=null?nf(c.mileage_km)+" "+t("كم","km"):"")}${row(t("المحرك","Engine"),pick(c,"engine"))}${row(t("ناقل الحركة","Transmission"),lab(c.transmission))}${row(t("الوقود","Fuel"),lab(c.fuel))}${row(t("اللون الخارجي","Exterior color"),pick(c,"color"))}${row(t("اللون الداخلي","Interior color"),pick(c,"interior_color"))}${row(t("حالة الهيكل","Body condition"),pick(c,"body_condition"))}${row(t("الحالة","Condition"),c.condition==="new"?t("جديدة","New"):c.condition==="used"?t("مستعملة","Used"):"")}${row(t("عدد السلندرات","Cylinders"),c.cylinders?String(c.cylinders):"")}${row(t("نظام الدفع","Drivetrain"),({fwd:t("دفع أمامي","FWD"),rwd:t("دفع خلفي","RWD"),awd:"AWD","4wd":"4WD",other:t("أخرى","Other")})[c.drivetrain]||"")}${row(t("حالة الطلاء","Paint"),pick(c,"paint_condition"))}${row(t("حالة الصالون","Interior"),pick(c,"interior_condition"))}${row(t("سعر الاستلام الفوري","Instant-delivery price"),c.instant_price_egp?m(c.instant_price_egp):"")}</div>${customRows?`<div class="rows car-extra-specs">${customRows}</div>`:""}${featureLine}${pick(c,"terms")?`<div class="rows car-features"><div><b>${t("ملاحظات وشروط","Notes & terms")}</b>${esc(pick(c,"terms"))}</div></div>`:""}
 ${sold?"":`<div class="pay"><div class="c"><b>${t("الشراء النقدي","Cash purchase")}</b><br>${c.cash_available?(m(c.price)||t("اتصل لمعرفة السعر","Call for price")):t("الكاش غير متاح لهذه السيارة","Cash not available for this car")}</div><div class="t"><b>${t("الشراء بالتقسيط","Installment purchase")}</b><br>${c.installment_available?(inst.length?inst.join("<br>"):t("تفاصيل التقسيط عند التواصل","Installment details on request")):t("التقسيط غير متاح لهذه السيارة","Installments not available for this car")}</div></div>`}
 <p style="font-size:14px;color:var(--muted);margin:0 0 14px">${esc(pick(c,"description"))}</p>
 <div class="mact"><a class="button button-dark sm" href="${wa(msg)}" target="_blank" rel="noopener noreferrer">${sold?t("اسأل عن سيارات مشابهة","Ask about similar cars"):t("استفسر عبر واتساب","Inquire on WhatsApp")}</a>${!sold&&c.installment_available?`<a class="button button-gold sm" href="${wa(msg+` (${t("تقسيط","Installment")})`)}" target="_blank" rel="noopener noreferrer">${t("استفسر عن التقسيط","Ask about installments")}</a>`:""}<a class="button button-line sm" href="tel:${TEL}">${t("اتصل","Call")}</a><button class="button button-line sm" id="cp" type="button">${t("مشاركة / نسخ الرابط","Share / copy link")}</button></div></div></div>`;
 $("#xb").onclick=()=>dlg.close();$("#ml").onclick=()=>toggle.click();$("#cp").onclick=async e=>{const u=link(c),b=e.currentTarget;try{if(navigator.share){await navigator.share({title:title(c),url:u});return}await navigator.clipboard.writeText(u);b.textContent=t("تم النسخ","Copied")}catch(x){if(x&&x.name==="AbortError")return;prompt(u,u)}};
 if(!dlg.open){dlg.showModal();document.body.classList.add("lock")}if(updateUrl){try{const u=new URL(location.href);if(u.searchParams.get("car")!==slug||u.hash){u.searchParams.set("car",slug);u.hash="";history.pushState({alhanaCar:slug},"",u)}}catch{}}}
function fromHash(){let h="";try{h=new URL(location.href).searchParams.get("car")||"";if(!h&&location.hash.slice(1).startsWith("car-"))h=decodeURIComponent(location.hash.slice(1).replace(/^car-/,""))}catch{return}if(h&&carRepository.findBySlug(h)){openCar(h,false);return}if(!h&&dlg.open)dlg.close()}
dlg.addEventListener("close",()=>{cur=null;curCar=null;updatePageMeta();document.body.classList.remove("lock");try{const u=new URL(location.href);u.searchParams.delete("car");if(u.hash.startsWith("#car-"))u.hash="";history.replaceState(null,"",u)}catch{}});
dlg.addEventListener("click",e=>{if(e.target===dlg)return dlg.close();const g=e.target.closest("[data-g]"),i=e.target.closest("[data-i]");if(g)go(gi+ +g.dataset.g);else if(i)go(+i.dataset.i)});
dlg.addEventListener("keydown",e=>{if(!curCar||curCar.images.length<2||!/^Arrow(Left|Right)$/.test(e.key))return;const r=L==="ar"?-1:1;go(gi+(e.key==="ArrowRight"?r:-r))});
let sx=null;dlg.addEventListener("pointerdown",e=>{sx=e.target.closest(".gal")?e.clientX:null});dlg.addEventListener("pointerup",e=>{if(sx==null||!curCar||curCar.images.length<2)return;const d=e.clientX-sx;sx=null;if(Math.abs(d)>45)go(gi+((d<0)===(L!=="ar")?1:-1))});
$("#cars").addEventListener("click",e=>{const b=e.target.closest(".car");if(b)openCar(b.dataset.slug)});
$("#filters").addEventListener("submit",e=>e.preventDefault());
$("#filters").addEventListener("input",render);
$("#reset").onclick=()=>{$("#filters").reset();render()};
$("#goInst").onclick=()=>{$("#fp").value="installment";render();$("#inventory").scrollIntoView({behavior:RM?"auto":"smooth"})};

// language (static text via data-ar/data-en as in manus; dynamic text via t())
const toggle=$("#langToggle"),nav=$("#mainNav"),menu=$("#menuToggle");
function setLang(n){L=n;root.lang=L;root.dir=L==="ar"?"rtl":"ltr";
 $$("[data-ar][data-en]").forEach(el=>{const v=el.dataset[L];if(el.hasAttribute("data-scrub"))el.innerHTML=v.split(" ").map(w=>`<span class="w">${esc(w)}</span>`).join(" ");else el.textContent=v});
 $$("[data-aria-ar][data-aria-en]").forEach(el=>el.setAttribute("aria-label",el.dataset[L==="ar"?"ariaAr":"ariaEn"]));
 $$("[data-placeholder-ar]").forEach(el=>el.placeholder=el.dataset["placeholder"+(L==="ar"?"Ar":"En")]);
 toggle.textContent=L==="ar"?"English":"العربية";toggle.lang=L==="ar"?"en":"ar";navState(nav.classList.contains("open"));$("#up").setAttribute("aria-label",t("العودة للأعلى","Back to top"));
 document.title=t("الهنا لتجارة السيارات | ALHANA MOTORS","ALHANA MOTORS | Used cars in 10th of Ramadan");const DS=t("%s","ALHANA MOTORS in 10th of Ramadan, Egypt: used cars for cash or installments. Browse the cars and contact the showroom directly.").replace("%s","الهنا لتجارة السيارات في العاشر من رمضان — سيارات مستعملة بنظام الكاش والتقسيط. تصفّح السيارات وتواصل مع المعرض مباشرة.");$("meta[name=description]").content=DS;$("meta[property='og:description']").content=DS;$("meta[property='og:title']").content=document.title;$("meta[property='og:locale']").content=L==="ar"?"ar_EG":"en_US";
 try{localStorage.setItem("alhana-static-lang",L)}catch{}
 facets();render();if(dlg.open&&cur){openCar(cur);$("#ml").focus()}scrub()}
toggle.addEventListener("click",()=>setLang(L==="ar"?"en":"ar"));

// navigation: menu, active link, progress bar, back to top, word-by-word reveal
const navState=o=>{nav.classList.toggle("open",o);menu.setAttribute("aria-expanded",String(o));menu.textContent=o?"✕":"☰";menu.setAttribute("aria-label",o?t("إغلاق القائمة","Close menu"):t("فتح القائمة","Open menu"))},closeNav=()=>navState(false);
menu.addEventListener("click",()=>navState(!nav.classList.contains("open")));
nav.addEventListener("click",e=>{if(e.target.closest("a"))closeNav()});addEventListener("keydown",e=>{if(e.key==="Escape"&&nav.classList.contains("open")){closeNav();menu.focus()}});document.addEventListener("click",e=>{if(!e.target.closest(".site-header"))closeNav()});
const links=$$("#mainNav a"),spy=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting)links.forEach(a=>{const on=a.getAttribute("href")==="#"+x.target.id;a.classList.toggle("on",on);on?a.setAttribute("aria-current","true"):a.removeAttribute("aria-current")})}),{rootMargin:"-45% 0px -50% 0px"});
["home","featured","inventory","why-alhana","experience","finance","about","contact"].forEach(id=>{const e=document.getElementById(id);if(e)spy.observe(e)});
function scrub(){const p=$("[data-scrub]"),ws=p?p.querySelectorAll(".w"):[];if(!ws.length)return;const r=p.getBoundingClientRect(),vh=innerHeight,k=Math.min(1,Math.max(0,(vh*.9-r.top)/(r.height+vh*.4))),n=RM?ws.length:Math.round(k*ws.length);ws.forEach((w,i)=>w.classList.toggle("lit",i<n))}
let tk=false;function onScroll(){if(tk)return;tk=true;requestAnimationFrame(()=>{tk=false;const mx=root.scrollHeight-innerHeight;$("#bar").style.width=(mx>0?scrollY/mx*100:0)+"%";$("#up").classList.toggle("show",scrollY>700);scrub()})}
addEventListener("scroll",onScroll,{passive:true});addEventListener("resize",onScroll);$("#up").onclick=()=>scrollTo({top:0,behavior:RM?"auto":"smooth"});
$$(".hero-content>*,.hero-search,.trust-item,.section-head,.premium-card,.experience-item,.trade-in-card,.featured-cta-inner,.info-card,.finance-card,.finance-note,.about-grid>*,.contact-card,.legal-box,.footer-grid>*").forEach(e=>{
 e.style.setProperty("--d",Math.min([...e.parentNode.children].indexOf(e),4)*.1+"s");watch(e);
});

{const mt=$("#moreToggle"),mp=$("#morePanel");if(mt&&mp)mt.addEventListener("click",()=>{const o=mp.hidden;mp.hidden=!o;mt.setAttribute("aria-expanded",String(o))})}

// contact form -> prepared WhatsApp message (no data stored)
const fm=$("#contactForm"),cleanPh=v=>v.replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[\s\-()]/g,"");
function valid(el){const ok=el.id==="name"?el.value.trim().length>=2:/^\+?\d{8,15}$/.test(cleanPh(el.value)),e=$("#e-"+el.id);e.textContent=ok?"":el.id==="name"?t("يرجى كتابة اسمك.","Please enter your name."):t("يرجى إدخال رقم هاتف صحيح (8 إلى 15 رقمًا).","Please enter a valid phone number (8 to 15 digits).");e.hidden=ok;el.setAttribute("aria-invalid",String(!ok));return ok}
fm.addEventListener("focusout",e=>{if(e.target.matches("#name,#phone"))valid(e.target)});
fm.addEventListener("input",e=>{if(e.target.getAttribute("aria-invalid")==="true")valid(e.target)});
fm.addEventListener("submit",e=>{e.preventDefault();const a=$("#name"),b=$("#phone"),ok=[valid(a),valid(b)];if(ok.includes(false)){$("#formStatus").textContent="";(ok[0]?b:a).focus();return}
 const n=a.value.trim(),p=cleanPh(b.value),m=$("#message").value.trim(),x=t(`استفسار من الموقع\nالاسم: ${n}\nالهاتف: ${p}\nالرسالة: ${m||"أرغب في معرفة السيارات المتاحة."}`,`Website inquiry\nName: ${n}\nPhone: ${p}\nMessage: ${m||"I would like to ask about available vehicles."}`),u=wa(x);
 $("#formStatus").innerHTML=`${t("جهّزنا رسالتك على واتساب؛ راجعها ثم أرسلها.","Your WhatsApp message is ready; review it and send.")} <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t("إن لم تُفتح واتساب اضغط هنا","If WhatsApp did not open, tap here")}</a>`;window.open(u,"_blank","noopener,noreferrer")});

setLang(L);onScroll();
fromHash();addEventListener("hashchange",fromHash);addEventListener("popstate",fromHash);
window.AlhanaApp=Object.freeze({setInventory(items){BACKEND_CARS=Array.isArray(items)?items:[];LIST=carRepository.list();facets();render();fromHash()},getInventory(){return carRepository.list().map(c=>({...c,images:[...(c.images||[])]}))},findVehicleId(slug){return carRepository.findBySlug(slug)?.id||null},setBackendState(state){const box=$("#inventoryStatus");if(!box)return;const messages={loading:t("جارٍ تحميل المخزون من قاعدة البيانات…","Loading live inventory…"),"not-configured":t("المخزون الفعلي يظهر بعد ربط قاعدة البيانات وإضافة سيارات حقيقية.","Live inventory will appear after the database is connected and real vehicles are added."),"configuration-error":t("إعداد الاتصال غير صالح؛ لم يتم تحميل المخزون.","Database connection settings are invalid; inventory was not loaded."),"load-error":t("تعذّر الاتصال بالمخزون. حاول مجددًا لاحقًا أو تواصل معنا.","Could not load live inventory. Please try again later or contact us."),connected:""};box.textContent=messages[state]||"";box.hidden=!box.textContent;box.dataset.state=state}});

// Customer-facing enhancements: one accessible picker backed by the canonical directory.
function setupWhatsAppPicker(){
  const fab=document.querySelector('#waFab'), picker=document.querySelector('#waPicker'), close=document.querySelector('#waPickerClose'), list=document.querySelector('#waPickerList');
  if(!fab||!picker||!close||!list) return;
  const draw=directory=>{list.innerHTML=directory.map(person=>`<a class="wa-person" href="https://wa.me/${person.wa}?text=${encodeURIComponent(t('مرحبًا، أرغب في الاستفسار عن سيارة أو خدمة الاستبدال.','Hello, I would like to ask about an available car or trade-in.'))}" target="_blank" rel="noopener noreferrer"><span><strong>${esc(t(person.nameAr,person.nameEn))}</strong><small>${esc(person.phone)}</small></span><span aria-hidden="true">↗</span></a>`).join('');};
  draw(CONTACT_DIRECTORY);
  window.addEventListener('alhana:staff',e=>{if(Array.isArray(e.detail)&&e.detail.length)draw(e.detail)});
  const setOpen=open=>{picker.hidden=!open;fab.setAttribute('aria-expanded',String(open));if(open) close.focus();};
  fab.addEventListener('click',()=>setOpen(picker.hidden)); close.addEventListener('click',()=>setOpen(false));
  document.addEventListener('click',e=>{if(!picker.hidden&&!picker.contains(e.target)&&!fab.contains(e.target))setOpen(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden)setOpen(false);});
}
function setupFollowerDefaults(){
  const values={...SOCIAL_FOLLOWERS_DEFAULTS};
  const render=()=>Object.entries(values).forEach(([key,value])=>{const el=document.querySelector('#followers'+key[0].toUpperCase()+key.slice(1));if(el){el.dataset.followers=String(value);el.textContent=Number(value).toLocaleString('en-US');}});
  render(); window.addEventListener('alhana:social-followers',(event)=>{Object.assign(values,event.detail||{});render();});
}
setupWhatsAppPicker(); setupFollowerDefaults();
// Floating contact bubbles: "Contact us" hint beside the WhatsApp (left) and call (right) buttons, each dismissible with ×.
function setupFabBubbles(){
  const KEY='alhana.fab-bubbles.dismissed';
  let gone=[];try{gone=JSON.parse(sessionStorage.getItem(KEY)||'[]')}catch{}
  const save=()=>{try{sessionStorage.setItem(KEY,JSON.stringify(gone))}catch{}};
  const hide=b=>{b.classList.remove('show');setTimeout(()=>{b.hidden=true},300)};
  document.querySelectorAll('.fab-bubble').forEach((b,i)=>{
    if(gone.includes(b.id)) return;
    setTimeout(()=>{if(gone.includes(b.id))return;b.hidden=false;requestAnimationFrame(()=>b.classList.add('show'))},1500+i*500);
  });
  document.addEventListener('click',e=>{
    const x=e.target.closest('[data-fab-close]');
    if(x){const b=document.getElementById(x.dataset.fabClose);if(b){if(!gone.includes(b.id))gone.push(b.id);save();hide(b)}return}
    const o=e.target.closest('[data-fab-open]');
    if(o){e.preventDefault();document.getElementById(o.dataset.fabOpen)?.click()}
  });
  const fab=document.getElementById('waFab'),wb=document.getElementById('waBubble');
  fab?.addEventListener('click',()=>{if(wb&&!wb.hidden){if(!gone.includes(wb.id))gone.push(wb.id);save();hide(wb)}});
}
setupFabBubbles();

})();

  