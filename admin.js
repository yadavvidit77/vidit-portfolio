(() => {
  'use strict';
  const API=window.PortfolioAPI,$=id=>document.getElementById(id);
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=String(text);return node};
  const field=(key,label,type='text',extra={})=>({key,label,type,...extra});
  const schemas={
    profile:{title:'Profile & contact',note:'Your introduction, public links and resume.',fields:[
      field('name','Display name','text',{required:true}),field('title','Professional title','text',{required:true}),field('intro','Hero introduction','textarea',{full:true}),field('about','About section','textarea',{full:true,rows:6}),field('availability','Availability message'),field('focus','Professional focus'),field('contactHeadline','Contact headline','text',{full:true}),field('contactIntro','Contact introduction','textarea',{full:true}),field('email','Public email','email'),field('github','GitHub URL','url'),field('linkedin','LinkedIn URL','url'),field('resumeUrl','Resume PDF URL','upload',{kind:'resume',full:true,help:'Upload a public PDF (up to 5 MB) or paste a public HTTPS URL. Leave blank to show Resume coming soon.'})]},
    projects:{title:'Projects',singular:'project',note:'Add screenshots, links, your role, and project status. Hidden projects remain private in the editor.',defaults:{name:'',category:'AI / ML',status:'Coming Soon',description:'',role:'',stack:[],liveUrl:'',githubUrl:'',imageUrl:'',accent:'blue',featured:false},fields:[
      field('name','Project name','text',{required:true}),field('category','Category','text',{required:true}),field('status','Status','select',{options:['Live','Coming Soon','Hidden']}),field('accent','Card accent','select',{options:['blue','green','purple']}),field('description','Description','textarea',{full:true,required:true}),field('role','Your role / contribution','text',{full:true}),field('stack','Technology stack','list',{full:true,help:'Separate technologies with commas.'}),field('liveUrl','Live demo URL','url'),field('githubUrl','GitHub URL','url'),field('imageUrl','Project screenshot','upload',{kind:'image',full:true,help:'Optional JPG, PNG or WebP (up to 5 MB).'}),field('featured','Prioritize this project','checkbox',{full:true})]},
    skills:{title:'Skills',singular:'skill',note:'Keep your toolkit accurate. Use Learning for skills you have not yet mastered.',defaults:{name:'',category:'Programming',status:'Current'},fields:[field('name','Skill name','text',{required:true}),field('category','Category','text',{required:true}),field('status','Status','select',{options:['Current','Learning']})]},
    learning:{title:'Learning roadmap',singular:'roadmap topic',note:'Track your AI engineering learning journey without overstating proficiency.',defaults:{name:'',description:'',status:'Planned'},fields:[field('name','Topic','text',{required:true}),field('status','Status','select',{options:['Planned','In Progress','Completed']}),field('description','Topic description','textarea',{full:true})]},
    certifications:{title:'Certifications',singular:'certification',note:'Add accurate credentials, issuers and optional verification URLs.',defaults:{name:'',issuer:'',date:'',url:'',imageUrl:''},fields:[field('name','Certificate name','text',{required:true,full:true}),field('issuer','Issuer'),field('date','Issue month','month'),field('url','Credential verification URL','url',{full:true}),field('imageUrl','Credential image','upload',{kind:'image',full:true,help:'Optional certificate image or logo. Uploaded media is public.'})]},
    education:{title:'Education',singular:'education entry',note:'Manage school, degree, dates and grades.',defaults:{school:'',degree:'',period:'',grade:'',description:''},fields:[field('school','School or university'),field('degree','Degree / qualification','text',{required:true}),field('period','Dates or period'),field('grade','Grade / CGPA'),field('description','Description','textarea',{full:true})]},
    experience:{title:'Experience',singular:'experience entry',note:'Nothing appears publicly until you add an entry.',defaults:{organization:'',role:'',period:'',description:''},fields:[field('organization','Organization','text',{required:true}),field('role','Role','text',{required:true}),field('period','Dates','text',{full:true}),field('description','Description','textarea',{full:true})]}
  };
  let data=null,revision=0,active='profile',selected={},dirty=false,busy=false;
  function setTheme(t){document.documentElement.dataset.theme=t;$('admin-theme').textContent=t==='dark'?'☀':'☾';$('admin-theme').setAttribute('aria-label',t==='dark'?'Switch to light theme':'Switch to dark theme');try{localStorage.setItem('vidit-theme',t)}catch(_){}}
  function notice(message,kind='info',id='dashboard-notice'){const node=$(id);node.className='admin-notice '+kind;node.textContent=message}
  function clearNotice(id='dashboard-notice'){$(id).classList.add('hidden')}
  function screen(id){for(const key of ['setup-panel','login-panel','dashboard','auth-loading'])$(key).classList.toggle('hidden',key!==id);$('logout-btn').classList.toggle('hidden',id!=='dashboard')}
  function updateSave(){if(!data)return;$('save-indicator').textContent=busy?'Working…':dirty?'Unpublished changes':'Published · revision '+revision;$('save-indicator').classList.toggle('dirty',dirty);$('publish-btn').disabled=busy||!dirty}
  function setDirty(){dirty=true;updateSave()}
  function setBusy(flag){busy=flag;updateSave();for(const button of [$('add-btn'),$('reload-btn'),$('export-btn'),$('logout-btn'),$('import-file')])button.disabled=flag;for(const e of $('editor-content').querySelectorAll('input,textarea,select,button'))e.disabled=flag;for(const e of $('admin-nav').querySelectorAll('button'))e.disabled=flag}
  function labelOf(record,section){return section==='education'?(record.school||record.degree||'New education entry'):section==='experience'?(record.role||record.organization||'New experience'):record.name||'New '+schemas[section].singular}
  function setupData(result){data=API.clone(result.content);revision=result.revision;selected={};dirty=false;screen('dashboard');renderNav();renderEditor();updateSave()}
  async function authorize(){try{if(!await API.isAdmin())throw Error('This account is not authorized.');setupData(await API.privateContent());clearNotice();return true}catch(e){await API.signOut();screen('login-panel');notice(API.escapeError(e),'error','login-status');return false}}
  function renderNav(){
    const nav=$('admin-nav');nav.replaceChildren();
    for(const [key,schema] of Object.entries(schemas)){
      const btn=el('button','admin-nav-btn',schema.title);btn.type='button';btn.setAttribute('aria-pressed',String(active===key));if(key!=='profile')btn.append(el('span','',data[key].length));btn.addEventListener('click',()=>{if(busy)return;active=key;renderNav();renderEditor()});nav.append(btn)
    }
  }
  function renderEditor(){
    const schema=schemas[active],holder=$('editor-content');holder.replaceChildren();
    $('section-title').textContent=schema.title;$('section-note').textContent=schema.note;$('add-btn').classList.toggle('hidden',active==='profile');
    $('add-btn').textContent='+ Add '+(schema.singular||'');
    if(active==='profile'){holder.append(buildForm(data.profile,schema));return}
    const records=data[active];if(!records.length){holder.append(el('div','editor-empty','No '+schema.title.toLowerCase()+' yet. Select Add to create an entry.'));return}
    let selectedId=selected[active];if(!records.some(x=>x.id===selectedId))selected[active]=selectedId=records[0].id;
    const selectedIndex=records.findIndex(x=>x.id===selectedId);const record=records[selectedIndex];
    const layout=el('div','editor-layout'),list=el('div','record-list'),detail=el('div','record-detail');
    records.forEach((r,i)=>{const button=el('button','record-button'+(i===selectedIndex?' active':''),labelOf(r,active));button.type='button';button.setAttribute('aria-pressed',String(i===selectedIndex));button.append(el('small','',r.status||r.issuer||r.period||r.category||''));button.addEventListener('click',()=>{if(busy)return;selected[active]=r.id;renderEditor()});list.append(button)});
    const title=el('div','record-title');title.append(el('h3','',labelOf(record,active)));
    const toolbar=el('div','header-actions');
    const up=el('button','button secondary','↑');up.type='button';up.title='Move up';up.setAttribute('aria-label','Move entry up');up.disabled=selectedIndex===0;up.addEventListener('click',()=>moveRecord(-1));
    const down=el('button','button secondary','↓');down.type='button';down.title='Move down';down.setAttribute('aria-label','Move entry down');down.disabled=selectedIndex===records.length-1;down.addEventListener('click',()=>moveRecord(1));
    const remove=el('button','button secondary delete','Delete');remove.type='button';remove.addEventListener('click',()=>{if(busy)return;if(confirm('Remove '+labelOf(record,active)+'? This is not public until you publish.')){records.splice(selectedIndex,1);delete selected[active];setDirty();renderNav();renderEditor()}});
    toolbar.append(up,down,remove);title.append(toolbar);detail.append(title,buildForm(record,schema));layout.append(list,detail);holder.append(layout);
  }
  function moveRecord(direction){if(busy)return;const rows=data[active],i=rows.findIndex(x=>x.id===selected[active]),j=i+direction;if(i<0||j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];setDirty();renderEditor()}
  function buildForm(record,schema){
    const form=el('div','form-grid');
    for(const f of schema.fields){
      const wrapper=el('div','editor-field'+(f.full?' full':''));
      const id='field-'+f.key;const label=el('label','',f.label+(f.required?' *':''));label.htmlFor=id;
      if(f.type==='checkbox'){const row=el('label','check-row'),input=el('input');input.type='checkbox';input.id=id;input.checked=!!record[f.key];input.addEventListener('change',()=>{record[f.key]=input.checked;setDirty()});row.append(input,document.createTextNode(f.label));wrapper.append(row);form.append(wrapper);continue}
      wrapper.append(label);
      let input;
      if(f.type==='textarea'){input=el('textarea');input.rows=f.rows||4;input.maxLength=6500}
      else if(f.type==='select'){input=el('select');for(const choice of f.options){const option=el('option','',choice);option.value=choice;input.append(option)}}
      else{input=el('input');input.type=['url','upload'].includes(f.type)?'url':f.type==='list'?'text':f.type;input.maxLength=f.type==='upload'||f.type==='url'?1800:500}
      input.id=id;input.required=!!f.required;input.value=f.type==='list'?(record[f.key]||[]).join(', '):String(record[f.key]??'');
      input.addEventListener('input',()=>{if(busy)return;record[f.key]=f.type==='list'?input.value.split(',').map(s=>s.trim()).filter(Boolean):input.value;setDirty()});wrapper.append(input);
      if(f.type==='upload'){
        const row=el('div','upload-row'),choose=el('input','visually-hidden');choose.type='file';choose.id=id+'-upload';choose.accept=f.kind==='resume'?'application/pdf,.pdf':'image/png,image/jpeg,image/webp';
        const uploadLabel=el('label','button secondary',f.kind==='resume'?'Upload PDF ↑':'Upload image ↑');uploadLabel.htmlFor=choose.id;
        const clear=el('button','button secondary','Remove link');clear.type='button';clear.addEventListener('click',()=>{if(busy)return;record[f.key]='';setDirty();renderEditor()});
        row.append(uploadLabel,choose,clear);wrapper.append(row);
        choose.addEventListener('change',async()=>{const file=choose.files?.[0];if(!file||busy)return;setBusy(true);notice('Uploading '+file.name+'…');
          try{const location=await API.upload(file,f.kind);record[f.key]=location;setDirty();notice('Upload complete. Publish to make the new link visible.','success')}
          catch(e){notice(API.escapeError(e),'error')}finally{setBusy(false);renderEditor()}
        });
        if(f.kind==='image'&&API.safeUrl(record[f.key],'image')){const image=el('img','upload-preview');image.src=API.safeUrl(record[f.key],'image');image.alt='Current uploaded image';image.addEventListener('error',()=>image.remove());wrapper.append(image)}
      }
      if(f.help)wrapper.append(el('small','',f.help));form.append(wrapper);
    }
    return form;
  }
  function validateContent(content){
    API.checkContent(content);
    for(const [section,schema] of Object.entries(schemas)){
      const rows=section==='profile'?[content.profile]:content[section];const ids=new Set();
      if(rows.length>200)throw Error(schema.title+': a maximum of 200 entries is supported.');
      for(const record of rows){
        if(section!=='profile'){if(!record.id||ids.has(record.id))throw Error(schema.title+': missing or duplicate IDs.');ids.add(record.id)}
        for(const f of schema.fields){
          const value=record[f.key];
          if(f.required&&(!value||!String(value).trim()))throw Error(schema.title+': '+f.label+' is required.');
          if(f.type==='checkbox'&&typeof value!=='boolean')throw Error(schema.title+': invalid checkbox value.');
          if(f.type==='list'&&(!Array.isArray(value)||value.some(t=>typeof t!=='string')))throw Error(schema.title+': invalid technology list.');
          if(!['list','checkbox'].includes(f.type)&&typeof value!=='string')throw Error(schema.title+': invalid '+f.label+'.');
          if(f.type==='select'&&!f.options.includes(value))throw Error(schema.title+': invalid '+f.label+'.');
          if(['url','upload'].includes(f.type)&&value&&!API.safeUrl(value,f.type==='upload'?'image':'link'))throw Error(schema.title+': '+f.label+' must be a valid web URL (HTTPS for media).');
          if(f.type==='email'&&value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))throw Error('Profile: invalid email address.');
          if(f.type==='month'&&value&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))throw Error('Invalid issue month.');
        }
        if(section==='projects'&&record.status==='Live'&&!API.safeUrl(record.liveUrl))throw Error('Add a live demo URL for '+record.name+', or change its status.');
      }
    }
    if(JSON.stringify(content).length>450000)throw Error('Portfolio is too large. Store images and PDFs as file links, not embedded data.');
  }
  function canonicalize(imported){
    API.checkContent(imported);
    const result={};
    for(const [section,schema] of Object.entries(schemas)){
      const convert=row=>{const out={};if(section!=='profile')out.id=typeof row.id==='string'&&row.id?row.id:API.uuid();for(const f of schema.fields){const value=row[f.key];out[f.key]=f.type==='list'?(Array.isArray(value)?value.map(String):[]):f.type==='checkbox'?value===true:typeof value==='string'?value:(f.type==='select'?f.options[0]:'')}return out};
      result[section]=section==='profile'?convert(imported.profile):imported[section].map(convert);
    }
    return result;
  }
  async function publish(){
    if(busy||!dirty)return;
    try{validateContent(data)}catch(e){notice(e.message,'error');return}
    if(!confirm('Publish these changes to your live portfolio?'))return;
    setBusy(true);notice('Publishing changes…');
    try{revision=await API.publish(data,revision);dirty=false;notice('Published successfully. Refresh your public portfolio to see the changes.','success')}
    catch(e){notice(API.escapeError(e)+' If another tab published first, export your backup and reload the latest content.','error')}
    finally{setBusy(false);renderEditor()}
  }
  function backup(){
    if(!data||busy)return;const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='vidit-portfolio-backup.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notice('Backup downloaded. It can include hidden entries; keep it private.','success')
  }
  async function start(){
    let theme;try{theme=localStorage.getItem('vidit-theme')}catch(_){}setTheme(theme==='dark'||theme==='light'?theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');$('admin-theme').addEventListener('click',()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
    if(!API.configured){screen('setup-panel');return}
    $('login-form').addEventListener('submit',async e=>{
      e.preventDefault();clearNotice('login-status');const button=$('login-btn');button.disabled=true;button.textContent='Signing in…';
      try{await API.signIn($('login-email').value.trim(),$('login-password').value);$('login-password').value='';await authorize()}
      catch(err){$('login-password').value='';notice(API.escapeError(err),'error','login-status')}
      finally{button.disabled=false;button.textContent='Sign in securely ↗'}
    });
    $('logout-btn').addEventListener('click',async()=>{if(busy||dirty&&!confirm('Discard unpublished changes and sign out?'))return;await API.signOut();data=null;dirty=false;screen('login-panel');$('login-password').value='';clearNotice('login-status')});
    $('publish-btn').addEventListener('click',publish);
    $('add-btn').addEventListener('click',()=>{if(busy||active==='profile')return;const schema=schemas[active];const record={id:API.uuid(),...API.clone(schema.defaults)};data[active].push(record);selected[active]=record.id;setDirty();renderNav();renderEditor()});
    $('reload-btn').addEventListener('click',async()=>{if(busy||dirty&&!confirm('Discard unpublished changes and reload published data?'))return;setBusy(true);try{setupData(await API.privateContent());notice('Latest published content loaded.','success')}catch(e){notice(API.escapeError(e),'error')}finally{setBusy(false);renderEditor()}});
    $('export-btn').addEventListener('click',backup);
    $('import-file').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file||busy)return;try{if(file.size>500000)throw Error('Backup must be smaller than 500 KB.');const candidate=canonicalize(JSON.parse(await file.text()));validateContent(candidate);if(!confirm('Replace your current editor content with this backup? It will not be public until you publish.'))return;data=candidate;selected={};setDirty();renderNav();renderEditor();notice('Backup imported. Review and publish when ready.','success')}catch(err){notice(API.escapeError(err),'error')}});
    window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
    if(API.hasSession())await authorize();else screen('login-panel');
  }
  start();
})();
