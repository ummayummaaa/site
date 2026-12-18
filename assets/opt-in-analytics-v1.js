/* Optional analytics for public pages. Do not use actual URLs or link text in events. */
(()=>{
'use strict';
const {host,ga,ym}={"host":"ioanniskotidis.com","ga":"G-QWN0RS8QHG","ym":115192268};
if(location.hostname!==host||location.protocol!=='https:')return;
const map=host==='ondutymap.gr', origin=location.origin;
const validLang=s=>['en','ru','el'].includes(s);
const fields=['hospitals','pharmacies','home','directory','article','map'];
const actions=map?['doctor_link']:['call_click','whatsapp_click'];
const channel='site_statistics_v1';
const framePage=/^\/analytics-frame(?:\.html)?\/?$/.test(location.pathname);
if(framePage){
 // No identifying page address, search, coordinates, article title or form fields enter the SDK document.
 if(window===parent||location.search||location.hash||document.referrer)return;
 let send;
 const load=url=>{
   const s=document.createElement('script');
   s.async=true;s.referrerPolicy='no-referrer';s.src=url;
   document.head.append(s);
 };
 window.addEventListener('message',e=>{
   if(e.source!==parent||e.origin!==origin||e.data?.channel!==channel)return;
   const {vendor,area,lang,action,source}=e.data;
   if(send){if(actions.includes(action))send(action);return}
   if(!validLang(lang)||!fields.includes(area)||action!=='init')return;
   const page=origin+'/'+lang+'/'+area+'/';
   // Automatic service and goal requests also read location.href.
   try{history.replaceState(null,'',page)}catch{return}
   document.title=area;
   const ref=({google:'https://www.google.com/',bing:'https://www.bing.com/',yandex:'https://ya.ru/',map:'https://ondutymap.gr/',local:origin+'/'})[source]||'';
   if(vendor==='ga'&&ga){
     window.dataLayer=[];
     function gtag(){window.dataLayer.push(arguments)}
     window.gtag=gtag;
     gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
     gtag('js',new Date());
     const safe={page_location:page,page_title:area,page_referrer:ref,language:lang};
     gtag('config',ga,{...safe,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
       cookie_update:false,cookie_expires:15552000,cookie_flags:'SameSite=Lax;Secure',cookie_domain:host,ignore_referrer:!ref});
     send=event=>gtag('event',event,{...safe,send_to:ga});
     send('page_view');
     load('https://www.googletagmanager.com/gtag/js?id='+ga);
   }else if(vendor==='ym'&&ym){
     const fn=window.ym=function(){(fn.a=fn.a||[]).push(arguments)};
     fn.l=Date.now();
     fn(ym,'init',{defer:true,sendTitle:false,webvisor:false,clickmap:false,trackLinks:false,trackHash:false,accurateTrackBounce:false,disableYtm:true,ecommerce:false});
     fn(ym,'hit',page,{title:area,referer:ref});
     send=event=>fn(ym,'reachGoal',event);
     load('https://mc.yandex.ru/metrika/tag.js?id='+ym);
   }
 });
 return;
}
if(top!==window||!document.getElementById('analytics-options'))return;
const options=document.getElementById('analytics-options');
const path=location.pathname;
const lang=()=>[document.documentElement.dataset.seoLang,document.documentElement.lang,path.split('/')[1],'en'].find(validLang);
const area=()=>map?(location.hash==='#pharmacies'||document.documentElement.dataset.seoSection==='pharmacies'||path.endsWith('/pharmacies/')?'pharmacies':'hospitals')
 :path.startsWith('/hospitals/')?'map':path.includes('/articles/')?(path.endsWith('/articles/')?'directory':'article'):'home';
function source(){
 try{
  const h=new URL(document.referrer).hostname.replace(/^www\./,'');
  if(h===host)return 'local';
  if(h==='ondutymap.gr')return 'map';
  if(/^google\.(com|gr|co\.uk|ru|de|fr)$/.test(h))return 'google';
  if(['ya.ru','yandex.ru','yandex.com'].includes(h))return 'yandex';
  if(h==='bing.com')return 'bing';
 }catch{}
 return '';
}
const services=[ga&&'ga',ym&&'ym'].filter(Boolean);
const key='statistics-v1-'+services.join('-');
const ttl=180*86400000;
let expiry;
const frames=new Map();
// Only store allowlisted event names for the lifetime of a consented, loading frame.
const pending=new WeakMap();
function read(){
 try{
  const x=JSON.parse(localStorage.getItem(key));
  if(x&&x.until>Date.now()&&x.until<=Date.now()+ttl&&services.every(v=>typeof x[v]==='boolean'))return x;
 }catch{}
 return null;
}
function clear(v){
 const matches=v==='ga'?/^_ga($|_)|^_gid$|^_gat($|_)/:/^_ym_/;
 for(const cookie of document.cookie.split(';')){
  const name=cookie.split('=')[0].trim();
  if(matches.test(name))for(const domain of ['', '; Domain='+host])document.cookie=name+'=; Max-Age=0; path=/; Secure; SameSite=Lax'+domain;
 }
 if(v==='ym')for(const store of ['localStorage','sessionStorage']){
   try{for(const k of Object.keys(window[store]))if(/^_?ym(_|:)/.test(k))window[store].removeItem(k)}catch{}
 }
}
function apply(x){
 clearTimeout(expiry);
 for(const vendor of services){
   const existing=frames.get(vendor);
   if(!x?.[vendor]){
     if(existing){pending.delete(existing);frames.delete(vendor);existing.remove()}
     if(existing||x)clear(vendor);
     continue;
   }
   if(existing)continue;
   const frame=document.createElement('iframe');
   frame.hidden=true;frame.style.display='none';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
   frame.referrerPolicy='no-referrer';frame.src='/analytics-frame.html';
   pending.set(frame,[]);
   frame.addEventListener('load',()=>{
     if(frames.get(vendor)!==frame||!frame.isConnected||!frame.contentWindow)return;
     frame.contentWindow.postMessage({channel,vendor,area:area(),lang:lang(),source:source(),action:'init'},origin);
     for(const action of pending.get(frame))frame.contentWindow.postMessage({channel,action},origin);
     pending.delete(frame);
   },{once:true});
   frames.set(vendor,frame);document.body.append(frame);
 }
 if(x)expiry=setTimeout(()=>sync(),Math.max(1000,Math.min(2147400000,x.until-Date.now()+10)));
}
document.addEventListener('click',e=>{
 if(!e.isTrusted||!frames.size)return;
 const link=e.target.closest?.('a');if(!link)return;
 let action;
 if(map&&link.id==='odm-count')action='doctor_link';
 if(!map&&link.getAttribute('href')==='tel:+306974521498')action='call_click';
 if(!map&&link.getAttribute('href')==='https://wa.me/306974521498')action='whatsapp_click';
 if(action)for(const f of frames.values()){
   if(!f.isConnected)continue;
   const queue=pending.get(f);
   if(queue)queue.push(action);
   else f.contentWindow?.postMessage({channel,action},origin);
 }
},true);
const dict={"ru":{"title":"Статистика сайта","intro":"Можно использовать cookies для подсчёта посещений и нажатий? Сервисы — %. Сайт работает и без них.","yes":"Разрешить","no":"Отклонить","more":"Выбрать сервисы и узнать больше","save":"Сохранить выбор","close":"Закрыть без изменений","settings":"Настройки cookies","ym":"Яндекс Метрика","owner":"За обработку отвечает Иоаннис Котидис. Контакт для обращений —","info":"Только с вашего согласия выбранные сервисы получают технические данные браузера и устройства, IP-адрес, идентификаторы cookies, язык, общий источник перехода и раздел сайта. Мы используем отчёты для улучшения сайта. Запись сеансов выключена.","doc":"Измеряем нажатия на кнопки звонка врачу и WhatsApp. Содержание сообщений и разговоров в отчёты не входит. Медицинские статьи объединены в одну категорию.","map":"Различаем разделы больниц и аптек. Нажатие на ссылку врача учитывается в аналитике только при дополнительном выборе «Учесть нажатие». У этой ссылки есть отдельный счётчик с собственным запросом согласия.","period":"Выбор сохраняется в этом браузере на 180 дней. Изменить или отозвать согласие можно в любое время через «Настройки cookies» внизу страницы. Отзыв прекращает дальнейший сбор на этом сайте.","google":"Google Analytics (Google Ireland). Срок cookies _ga — до 180 дней. Данные могут обрабатываться за пределами ЕЭЗ, в том числе в США. Подробнее —","yandex":"Яндекс Метрика (ООО «Яндекс», Россия). Идентификатор _ym_uid хранится до года. Включено маскирование IP. Возможна обработка данных в России. Другие cookies и сроки —","rights":"По вопросам доступа, исправления и удаления данных обратитесь к владельцу сайта. Жалобу можно подать в греческий орган защиты данных (dpa.gr). Для удаления cookies сторонних сервисов используйте настройки браузера."},"el":{"title":"Στατιστικά ιστοτόπου","intro":"Επιτρέπετε τη χρήση cookies για τη μέτρηση επισκέψεων και κλικ μέσω %; Ο ιστότοπος λειτουργεί και χωρίς αυτά.","yes":"Αποδοχή","no":"Απόρριψη","more":"Επιλογή υπηρεσιών και πληροφορίες","save":"Αποθήκευση επιλογών","close":"Κλείσιμο χωρίς αλλαγές","settings":"Ρυθμίσεις cookies","ym":"Yandex Metrica","owner":"Υπεύθυνος επεξεργασίας είναι ο Ιωάννης Κοτίδης. Επικοινωνία με email στη διεύθυνση","info":"Μόνο με τη συγκατάθεσή σας οι επιλεγμένες υπηρεσίες λαμβάνουν τεχνικά στοιχεία του προγράμματος περιήγησης και της συσκευής, διεύθυνση IP, αναγνωριστικά cookies, γλώσσα, γενική πηγή επίσκεψης και ενότητα του ιστοτόπου. Χρησιμοποιούμε τις αναφορές για να βελτιώνουμε τον ιστότοπο. Η καταγραφή συνεδριών είναι απενεργοποιημένη.","doc":"Μετράμε τα κλικ στα κουμπιά κλήσης του γιατρού και WhatsApp. Οι αναφορές δεν περιέχουν το περιεχόμενο μηνυμάτων ή κλήσεων. Όλα τα ιατρικά άρθρα εντάσσονται στην ίδια κατηγορία.","map":"Διακρίνουμε τις ενότητες νοσοκομείων και φαρμακείων. Το κλικ στον σύνδεσμο του γιατρού καταγράφεται στα στατιστικά μόνο εάν επιλέξετε επίσης «Με καταμέτρηση». Ο σύνδεσμος έχει ξεχωριστό μετρητή που ζητά τη συγκατάθεσή σας.","period":"Η επιλογή αποθηκεύεται στο πρόγραμμα περιήγησης για 180 ημέρες. Μπορείτε να αλλάξετε ή να ανακαλέσετε τη συγκατάθεσή σας ανά πάσα στιγμή από τις «Ρυθμίσεις cookies» στο κάτω μέρος της σελίδας. Η ανάκληση σταματά τη μελλοντική συλλογή στον ιστότοπο.","google":"Google Analytics (Google Ireland). Τα cookies _ga διαρκούν έως 180 ημέρες. Ενδέχεται να γίνει επεξεργασία εκτός ΕΟΧ, μεταξύ άλλων στις ΗΠΑ. Πληροφορίες από την","yandex":"Yandex Metrica (Yandex LLC, Ρωσία). Το αναγνωριστικό _ym_uid διαρκεί έως ένα έτος. Εφαρμόζεται απόκρυψη μέρους της IP. Ενδέχεται να γίνει επεξεργασία στη Ρωσία. Άλλα cookies και διάρκεια στην πολιτική της","rights":"Για πρόσβαση, διόρθωση ή διαγραφή δεδομένων επικοινωνήστε με τον υπεύθυνο επεξεργασίας. Μπορείτε να υποβάλετε καταγγελία στην Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα (dpa.gr). Διαγράψτε τα cookies τρίτων μέσω του προγράμματος περιήγησης."},"en":{"title":"Site statistics","intro":"Allow % to use cookies to count visits and clicks? The site works without them.","yes":"Accept","no":"Reject","more":"Choose services and see details","save":"Save choices","close":"Close without changes","settings":"Cookie settings","ym":"Yandex Metrica","owner":"Ioannis Kotidis is the data controller. You can reach him at","info":"With your consent, the services you choose receive technical browser and device data, your IP address, cookie identifiers, language, general referral source and site section. We use reports to improve this site. Session recording is off.","doc":"We count clicks on the doctor’s call and WhatsApp buttons. Reports exclude message and call content. All medical articles are grouped into a single category.","map":"Reports distinguish hospitals from pharmacies. We include clicks on the doctor’s link in analytics only if you also select “Continue and count”. This link has its own counter and consent choice.","period":"This browser remembers your choice for 180 days. Use Cookie settings at the bottom of the page to change or withdraw consent at any time. Withdrawal stops future collection on this site.","google":"Google Analytics (Google Ireland). The _ga cookies last up to 180 days. Processing may take place outside the EEA, including in the US. See the privacy policy from","yandex":"Yandex Metrica (Yandex LLC, Russia). The _ym_uid identifier lasts up to one year. IP masking is enabled. Processing may take place in Russia. Other cookies and durations are described by","rights":"For access, correction or deletion requests, contact the data controller. You can complain to the Hellenic Data Protection Authority (dpa.gr). Use browser settings to remove third-party cookies."}};
const ui=document.createElement('div');
document.body.append(ui);
const root=ui.attachShadow({mode:'closed'});
const style=document.createElement('style');
style.textContent=`
:host{all:initial}*{box-sizing:border-box}
section{position:fixed;bottom:max(env(safe-area-inset-bottom),14px);left:16px;z-index:2147483000;width:min(412px,calc(100vw - 32px));max-height:78vh;max-height:78dvh;overflow:auto;overscroll-behavior:contain;padding:18px 20px 14px;border:1px solid #c0d4d1;border-radius:16px;box-shadow:0 5px 28px #0d393933;background:white;color:#183c3d;font:15px/1.43 system-ui,sans-serif;text-align:left;color-scheme:light}
h2{font-size:17px;line-height:1.2;margin:0 32px 8px 0}p{margin:7px 0 12px}a{color:#075c60}button,summary{cursor:pointer}button{font:600 14px/1.3 system-ui;border:0;padding:10px;background:#0d5959;color:white;border-radius:9px;min-height:42px}
.row{display:grid;grid-template-columns:1fr 1fr;gap:8px}button.close{position:absolute;right:8px;top:5px;font-size:24px;font-weight:400;color:#305557;background:none;min-width:42px;padding:0}
button:hover{background:#083f42}button.close:hover{background:#edf4f4}summary{padding:10px 0 3px;font-weight:600;color:#08595a}details{font-size:14px}
label{display:flex;align-items:center;gap:9px;padding:8px 0;font-weight:600}input{accent-color:#0d5959;width:19px;height:19px;margin:0}button.save{width:100%;margin:6px 0 10px}
:focus-visible{outline:3px solid #c45720;outline-offset:2px}
@media(max-width:600px){section{padding:14px;left:8px;width:calc(100vw - 16px);font-size:14px;bottom:max(env(safe-area-inset-bottom),8px)}}
`;
if(document.querySelector('.mobile-bar'))style.textContent+='@media(max-width:620px){section{bottom:84px;max-height:calc(100dvh - 100px)}}';
root.append(style);
const openBtn=document.createElement('button');
openBtn.type='button';
openBtn.style.cssText='display:block;margin:4px auto;padding:9px 13px;font:500 14px/1.35 system-ui,sans-serif;background:white;color:#154e51;border:1px solid #bcd3d2;border-radius:8px;cursor:pointer;text-decoration:underline;text-underline-offset:3px;position:relative;z-index:2';
options.append(openBtn);
let panel;
function close(){
 panel?.remove();panel=null;
 openBtn.setAttribute('aria-expanded','false');
}
function show(expand=false){
 close();
 const w=dict[lang()];
 const names={ga:'Google Analytics',ym:w.ym};
 const labels=services.map(v=>names[v]).join(({en:' and ',ru:' и ',el:' και '})[lang()]);
 panel=document.createElement('section');panel.lang=lang();panel.setAttribute('aria-labelledby','title');
 panel.innerHTML='<h2 id="title">'+w.title+'</h2><button class="close" aria-label="'+w.close+'">×</button><p>'+w.intro.replace('%',labels)+'</p>'+
 '<div class="row"><button class="no">'+w.no+'</button><button class="yes">'+w.yes+'</button></div>'+
 '<details><summary>'+w.more+'</summary>'+services.map(v=>'<label><input type="checkbox" name="'+v+'">'+names[v]+'</label>').join('')+
 '<button class="save">'+w.save+'</button><p>'+w.owner+' <a href="mailto:ioanniskotidism@gmail.com">ioanniskotidism@gmail.com</a></p><p>'+w.info+'</p><p>'+(map?w.map:w.doc)+'</p><p>'+w.period+'</p>'+
 (ga?'<p>'+w.google+' <a target="_blank" rel="noopener noreferrer" href="https://policies.google.com/privacy">Google</a></p>':'')+
 (ym?'<p>'+w.yandex+' <a target="_blank" rel="noopener noreferrer" href="https://yandex.com/legal/confidential/">Yandex</a></p>':'')+
 '<p>'+w.rights+'</p></details>';
 const q=s=>panel.querySelector(s);
 const prior=read();
 for(const v of services)q('input[name='+v+']').checked=!!prior?.[v];
 q('.close').onclick=()=>{close();if(expand)openBtn.focus({preventScroll:true})};
 q('.no').onclick=()=>save(false);
 q('.yes').onclick=()=>save(true);
 q('.save').onclick=()=>save(null);
 panel.addEventListener('keydown',e=>{if(e.key==='Escape')q('.close').click()});
 function save(all){
   const data={until:Date.now()+ttl};
   for(const v of services)data[v]=all===null?q('input[name='+v+']').checked:all;
   try{localStorage.setItem(key,JSON.stringify(data))}catch{
    try{localStorage.removeItem(key)}catch{}
   }
   apply(data);close();if(expand)openBtn.focus({preventScroll:true});
 }
 q('details').open=expand;root.append(panel);
 openBtn.setAttribute('aria-expanded','true');
 if(expand)q('summary').focus({preventScroll:true});
}
openBtn.onclick=()=>show(true);
function sync(){
 const x=read();
 openBtn.textContent=dict[lang()].settings;
 apply(x);if(x)close();else show();
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)sync()});
window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
new MutationObserver(()=>{openBtn.textContent=dict[lang()].settings;if(panel&&panel.lang!==lang())show()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-seo-lang']});
sync();
})();
