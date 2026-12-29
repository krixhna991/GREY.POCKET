const ROOT=self.registration.scope;
const PREFIX='grey-pocket-scope-'+encodeURIComponent(new URL(ROOT).pathname)+'-';
const CACHE=PREFIX+'v96-aero-original-typography-web';
const SHELL=new URL('__pocket_shell_v96__',ROOT).href;
const ASSETS=['manifest.webmanifest','icon-192.png','icon-512.png','pocket-pdf-v68.js'].map(p=>new URL(p,ROOT).pathname);
async function validShell(response){
 if(!response||!response.ok||!(response.headers.get('content-type')||'').includes('text/html'))throw Error('Pocket HTML unavailable');
 const html=await response.text();
 if(!html.includes('pocket-shell-version')||!html.includes('v96-aero-original-typography-web')||!html.includes('class="pocket-icon"'))throw Error('Unexpected server page');
 // Use a fresh response without redirect flags, stale compression, or caching headers.
 return new Response(html,{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}});
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 const html=await validShell(await fetch(ROOT,{credentials:'same-origin',cache:'reload',redirect:'follow'}));
 // Cache required lazy PDF resources before marking the shell ready.
 await Promise.all(ASSETS.map(async path=>{try{
  const r=await fetch(new URL(path,self.location.origin).href,{credentials:'same-origin',cache:'reload'});
  if(!r.ok){if(path.endsWith("pocket-pdf-v68.js"))throw Error("PDF offline asset missing")}else await cache.put(new URL(path,self.location.origin).href,r);
 }catch(e){if(path.endsWith("pocket-pdf-v68.js"))throw e}}));
 await cache.put(SHELL,html.clone());await cache.put(ROOT,html);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;const url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.searchParams.has('pocket-ping'))return;
 if(req.mode==='navigate'&&(url.href===ROOT||url.pathname===new URL('index.html',ROOT).pathname||url.pathname===new URL(ROOT).pathname)){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   // Locally available shell first; the service-worker update replaces it.
   const shell=await cache.match(SHELL);if(shell)return shell;
   try{return await validShell(await fetch(ROOT,{credentials:'same-origin',cache:'reload',redirect:'follow'}));}
   catch(e){return new Response('GREY.POCKET needs one online load to prepare offline mode.',{status:503,headers:{'Content-Type':'text/plain'}});}
  })());return;
 }
 if(ASSETS.includes(url.pathname))event.respondWith((async()=>{
  const cache=await caches.open(CACHE);const r=await cache.match(new URL(url.pathname,self.location.origin).href);if(r)return r;
  return fetch(req);
 })());
});
