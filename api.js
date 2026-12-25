/* Supabase REST integration; no npm package or paid API required.
 * All security decisions happen in database RLS policies, not the UI. */
(() => {
  'use strict';
  const cfg=window.PORTFOLIO_CONFIG||{};
  const url=String(cfg.supabaseUrl||'').trim().replace(/\/+$/,'');
  const key=String(cfg.supabasePublishableKey||'').trim();
  const sessionKey='vidit-portfolio-admin-v1';
  let session=null, refreshing=null;
  function parseAnon(k){try{return JSON.parse(atob(k.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch(_){return false}}
  const configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)&&(key.startsWith('sb_publishable_')||parseAnon(key));
  try{session=JSON.parse(sessionStorage.getItem(sessionKey)||'null')}catch(_){}
  if(session?.project!==url)session=null;
  const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
  const clone=x=>JSON.parse(JSON.stringify(x));
  const uuid=()=>globalThis.crypto?.randomUUID?.()||'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
  function safeUrl(value,kind='link'){
    if(typeof value!=='string'||!value.trim())return '';
    try{
      const v=new URL(value.trim());
      if(v.protocol!=='https:' && !(kind==='link'&&v.protocol==='http:'))return '';
      if(v.username||v.password)return '';
      return v.href;
    }catch(_){return ''}
  }
  function escapeError(error){return String(error?.message||'Request failed.').slice(0,360)}
  function storeSession(data){
    if(!data?.access_token||!data?.refresh_token)throw Error('Authentication response did not contain a session.');
    session={project:url,access_token:data.access_token,refresh_token:data.refresh_token,expires_at:Math.floor(Date.now()/1000)+(Number(data.expires_in)||3600),user:data.user||session?.user||null};
    try{sessionStorage.setItem(sessionKey,JSON.stringify(session))}catch(_){}
    return session;
  }
  function clearSession(){session=null;try{sessionStorage.removeItem(sessionKey)}catch(_){}}
  async function request(path,{method='GET',body,token,headers={},timeout=18000}={}){
    if(!configured)throw Error('Connect your Supabase project in config.js first.');
    const hdr={apikey:key,...headers};
    if(token)hdr.Authorization='Bearer '+token;
    else if(parseAnon(key))hdr.Authorization='Bearer '+key;
    let requestBody=body;
    if(body!==undefined&&!(body instanceof Blob)&&!(body instanceof FormData)&&typeof body!=='string'){
      hdr['Content-Type']='application/json';requestBody=JSON.stringify(body);
    }
    const abort=new AbortController();const timer=setTimeout(()=>abort.abort(),timeout);
    try{
      const res=await fetch(url+path,{method,headers:hdr,body:requestBody,signal:abort.signal,cache:'no-store',credentials:'omit',redirect:'error'});
      const raw=await res.text();
      let parsed=null;if(raw){try{parsed=JSON.parse(raw)}catch(_){parsed=raw}}
      if(!res.ok){
        const error=new Error(typeof parsed==='object'&&parsed?String(parsed.message||parsed.error_description||parsed.msg||parsed.error||'Request failed'):'Request failed (HTTP '+res.status+').');
        error.status=res.status;error.code=parsed?.code||'';throw error;
      }
      return parsed;
    }catch(e){if(e.name==='AbortError')throw Error('Request timed out. Check the connection and retry.');throw e}
    finally{clearTimeout(timer)}
  }
  async function signIn(email,password){
    const data=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
    storeSession(data);
    try{if(!await isAdmin())throw Error('This account is not authorized to manage the portfolio.')}
    catch(e){clearSession();throw e}
    return session.user;
  }
  async function token(){
    if(!session)throw Error('Sign in to continue.');
    if(session.expires_at>Date.now()/1000+75)return session.access_token;
    if(!refreshing)refreshing=(async()=>{
      try{const data=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}});return storeSession(data).access_token}
      catch(e){clearSession();throw Error('Session expired. Sign in again.')}
      finally{refreshing=null}
    })();
    return refreshing;
  }
  async function authRequest(path,opts={}){
    return request(path,{...opts,token:await token()});
  }
  async function signOut(){
    try{if(session)await authRequest('/auth/v1/logout',{method:'POST'})}catch(_){}finally{clearSession()}
  }
  async function isAdmin(){
    if(!session)return false;
    const data=await authRequest('/rest/v1/rpc/is_portfolio_admin',{method:'POST',body:{}});
    return data===true;
  }
  function checkContent(data){
    if(!data||typeof data!=='object'||!data.profile||typeof data.profile!=='object'||Array.isArray(data.profile))throw Error('Invalid portfolio data.');
    for(const section of ['projects','skills','learning','certifications','education','experience'])if(!Array.isArray(data[section])||data[section].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Invalid '+section+' list.');
    return data;
  }
  async function publicContent(){
    if(!configured)return {content:clone(window.PORTFOLIO_SEED),revision:0,preview:true};
    const rows=await request('/rest/v1/portfolio_public?id=eq.1&select=content,revision,updated_at');
    if(!Array.isArray(rows)||rows.length!==1)throw Error('Published portfolio not found. Finish the database setup.');
    return {...rows[0],content:checkContent(rows[0].content),preview:false};
  }
  async function privateContent(){
    const rows=await authRequest('/rest/v1/portfolio_private?id=eq.1&select=content,revision,updated_at');
    if(!Array.isArray(rows)||rows.length!==1)throw Error('No editable content is available for this account.');
    return {...rows[0],content:checkContent(rows[0].content)};
  }
  async function publish(content,revision){
    checkContent(content);
    const result=await authRequest('/rest/v1/rpc/publish_portfolio',{method:'POST',body:{p_content:content,p_expected_revision:revision}});
    if(!Number.isInteger(result))throw Error('Unexpected publish response. Reload the latest content before retrying.');
    return result;
  }
  const MIME_MAP={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','application/pdf':'pdf'};
  async function upload(file,kind){
    if(!(file instanceof Blob))throw Error('Choose a file first.');
    if(!file.size||file.size>5*1024*1024)throw Error('Choose a non-empty file up to 5 MB.');
    if(!MIME_MAP[file.type]||(kind==='resume'?file.type!=='application/pdf':file.type==='application/pdf'))throw Error(kind==='resume'?'Choose a PDF file.':'Choose JPG, PNG or WebP.');
    const path=(kind==='resume'?'resume/':'images/')+uuid()+'.'+MIME_MAP[file.type];
    await authRequest('/storage/v1/object/portfolio-media/'+path,{method:'POST',body:file,headers:{'Content-Type':file.type,'x-upsert':'false'},timeout:45000});
    return url+'/storage/v1/object/public/portfolio-media/'+path;
  }
  window.PortfolioAPI={configured,safeUrl,clone,uuid,checkContent,escapeError,publicContent,privateContent,signIn,signOut,isAdmin,publish,upload,hasSession:()=>!!session,getUser:()=>session?.user||null};
})();
