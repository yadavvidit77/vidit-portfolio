(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const API=window.PortfolioAPI;
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
  const clear=node=>node.replaceChildren();
  const external=(text,url,cls='text-link',download=false)=>{
    const safe=API.safeUrl(url);if(!safe)return null;
    const a=el('a',cls,text);a.href=safe;a.target='_blank';a.rel='noopener noreferrer';if(download)a.download='';return a;
  };
  function safeEmail(v){return typeof v==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v:''}
  const publicText=(value,fallback='')=>typeof value==='string'&&value.trim()?value:fallback;
  let data=null,filter='All',query='',showAllCerts=false,noticeTimer;
  function notify(text){clearTimeout(noticeTimer);$('public-notice').textContent=text;$('public-notice').classList.remove('hidden');noticeTimer=setTimeout(()=>$('public-notice').classList.add('hidden'),4200)}
  function setTheme(theme){document.documentElement.dataset.theme=theme;$('theme-toggle').textContent=theme==='dark'?'☀':'☾';$('theme-toggle').setAttribute('aria-label',theme==='dark'?'Switch to light theme':'Switch to dark theme');try{localStorage.setItem('vidit-orbit-theme',theme)}catch(_){}}
  function initTheme(){let saved;try{saved=localStorage.getItem('vidit-orbit-theme')}catch(_){}setTheme(saved==='light'||saved==='dark'?saved:'dark');$('theme-toggle').addEventListener('click',()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'))}
  const projectStatus=status=>status==='Live'?['live','Live']:['soon','Coming Soon'];
  const badge=(kind,text)=>el('span','badge '+kind,text);
  function planetIndex(p){
    const fixed={'fraudguard':0,'smartbasket':1,'orbit':2,'talentiq':3,'civic waste monitoring':4};
    const name=publicText(p.name,'Project').toLowerCase();
    return Object.prototype.hasOwnProperty.call(fixed,name)?fixed[name]:Array.from(name).reduce((n,c)=>n+c.charCodeAt(0),0)%5;
  }
  function visual(p){
    const v=el('div','project-visual planet-tone-'+planetIndex(p));
    const art=el('div','planet-art');
    art.setAttribute('aria-hidden','true');art.append(el('div','planet-ring'),el('div','planet-sphere'),el('div','planet-moon'));v.append(art);
    const imgUrl=API.safeUrl(p.imageUrl,'image');
    if(imgUrl){const img=el('img');img.src=imgUrl;img.alt=publicText(p.name,'Project')+' project screenshot';img.loading='lazy';img.addEventListener('error',()=>img.remove());v.append(img)}
    v.append(el('span','project-type',publicText(p.category,'Project')));
    return v;
  }
  function renderUniverse(){
    const list=data.projects.filter(p=>p.status!=='Hidden').sort((a,b)=>Number(!!b.featured)-Number(!!a.featured));
    const controls=$('universe-controls'),panel=$('universe-project');clear(controls);clear(panel);
    if(!list.length){panel.append(el('p','','Projects will appear here.'));return}
    const buttons=[];
    function select(i){
      if(!list[i])return;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      clear(panel);const p=list[i],summary=el('div','universe-summary');
      summary.append(el('h3','',publicText(p.name,'Project')),el('p','',publicText(p.category,'Project')+' · '+projectStatus(p.status)[1]));
      const btn=el('button','button primary','Explore project ↗');btn.type='button';btn.addEventListener('click',()=>showProject(p));
      panel.append(summary,btn);
      if(window.PortfolioUniverse)window.PortfolioUniverse.select(i);
    }
    list.forEach((p,i)=>{const b=el('button','planet-tab planet-tone-'+planetIndex(p),publicText(p.name,'Project'));b.type='button';b.addEventListener('click',()=>select(i));buttons.push(b);controls.append(b)});
    if(window.PortfolioUniverse)window.PortfolioUniverse.setProjects(list.map(p=>({name:publicText(p.name,'Project'),tone:planetIndex(p)})),select);
    select(0);
  }
  function tags(values){
    const wrapper=el('div','tags');(Array.isArray(values)?values:[]).slice(0,24).forEach(t=>{if(typeof t==='string'&&t.trim())wrapper.append(el('span','tag',t))});return wrapper;
  }
  function actions(p,withDetails){
    const row=el('div','card-actions');
    if(p.status==='Live'){const a=external('Live demo ↗',p.liveUrl,'button primary');if(a)row.append(a)}
    const git=external('GitHub ↗',p.githubUrl,'button secondary');if(git)row.append(git);
    if(withDetails){const btn=el('button','button secondary','Details');btn.type='button';btn.addEventListener('click',()=>showProject(p));row.append(btn)}
    return row;
  }
  function showProject(p){
    $('dialog-title').textContent=publicText(p.name,'Project');
    const body=$('dialog-body');clear(body);body.append(visual(p),badge(...projectStatus(p.status)),el('p','project-role',publicText(p.role)),el('p','project-description',publicText(p.description)),tags(p.stack),actions(p,false));
    if(typeof $('project-dialog').showModal==='function')$('project-dialog').showModal();else $('project-dialog').setAttribute('open','');
  }
  function renderFilters(){
    const holder=$('project-filters');clear(holder);
    const cats=['All',...new Set(data.projects.filter(p=>p.status!=='Hidden').map(p=>publicText(p.category,'Project')))];
    if(!cats.includes(filter))filter='All';
    for(const c of cats){const b=el('button','filter-btn',c);b.type='button';b.setAttribute('aria-pressed',String(c===filter));b.addEventListener('click',()=>{filter=c;renderFilters();renderProjects()});holder.append(b)}
  }
  function renderProjects(){
    const grid=$('project-grid');clear(grid);
    const projects=data.projects.filter(p=>p.status!=='Hidden'&&(filter==='All'||publicText(p.category,'Project')===filter))
      .filter(p=>[p.name,p.description,p.category,p.role,...(Array.isArray(p.stack)?p.stack:[])].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a,b)=>Number(!!b.featured)-Number(!!a.featured));
    for(const p of projects){
      const article=el('article','project-card'),body=el('div','project-card-body'),header=el('div','card-title-row');
      header.append(el('h3','',publicText(p.name,'Untitled project')),badge(...projectStatus(p.status)));
      body.append(header);
      if(p.role)body.append(el('p','project-role',p.role));
      body.append(el('p','project-description',publicText(p.description)),tags(p.stack),actions(p,true));
      article.append(visual(p),body);grid.append(article);
    }
    $('project-empty').classList.toggle('hidden',projects.length>0);
  }
  function renderSkills(){
    const holder=$('skill-groups');clear(holder);
    const groups=new Map();
    for(const s of data.skills){const group=publicText(s.category,'Other');if(!groups.has(group))groups.set(group,[]);groups.get(group).push(s)}
    for(const [name,skills] of groups){
      const card=el('div','skill-group'),items=el('div','tags');
      for(const skill of skills){const item=el('span','tag'+(skill.status==='Learning'?' learning':''),publicText(skill.name)+(skill.status==='Learning'?' · Learning':''));items.append(item)}
      card.append(el('h3','',name),items);holder.append(card)
    }
    if(groups.size===0)holder.append(el('p','empty-message','Skills will be added here.'));
    const roadmap=$('roadmap-list');clear(roadmap);
    for(const item of data.learning){
      const css=item.status==='Completed'?'done':item.status==='In Progress'?'current':'';
      const row=el('div','roadmap-item '+css),marker=el('span','roadmap-marker'),copy=el('div','roadmap-text');
      marker.setAttribute('aria-hidden','true');const title=el('div');title.append(el('strong','',publicText(item.name)));
      if(css)title.append(badge(css==='done'?'live':'neutral',item.status));
      copy.append(title,el('p','',publicText(item.description)));row.append(marker,copy);roadmap.append(row);
    }
    $('roadmap-progress').textContent=data.learning.filter(x=>x.status==='Completed').length+' / '+data.learning.length+' completed';
    $('learning-panel').classList.toggle('hidden',data.learning.length===0);
  }
  function formatDate(v){if(!v)return '';const m=/^(\d{4})-(\d{2})$/.exec(v);if(!m)return v;return new Date(+m[1],+m[2]-1,1).toLocaleDateString('en-US',{month:'short',year:'numeric'})}
  function renderCerts(){
    const holder=$('cert-grid');clear(holder);
    const entries=showAllCerts?data.certifications:data.certifications.slice(0,6);
    for(const cert of entries){
      const card=el('article','cert-card'),icon=el('div','cert-icon','✓'),info=el('div','cert-info');
      const image=API.safeUrl(cert.imageUrl,'image');if(image){const img=el('img');img.src=image;img.alt='';img.loading='lazy';img.addEventListener('error',()=>{icon.replaceChildren(document.createTextNode('✓'))});icon.replaceChildren(img)}
      info.append(el('h3','',publicText(cert.name,'Certificate')));
      const metadata=[publicText(cert.issuer),formatDate(cert.date)].filter(Boolean).join(' · ');if(metadata)info.append(el('p','',metadata));
      const a=external('View credential ↗',cert.url);if(a)info.append(a);
      card.append(icon,info);holder.append(card);
    }
    if(!entries.length)holder.append(el('p','empty-message','Certifications will be added here.'));
    $('cert-more').classList.toggle('hidden',data.certifications.length<=6);
    $('cert-more').textContent=showAllCerts?'Show fewer certifications ↑':'Show all '+data.certifications.length+' certifications ↓';
  }
  function renderTimeline(holder,records,isEducation){
    clear(holder);
    for(const item of records){
      const row=el('article','education-item'),copy=el('div'),meta=el('div','education-meta');
      const first=isEducation?publicText(item.school,item.degree):publicText(item.organization,item.role);
      copy.append(el('h3','',first));
      const degree=isEducation?publicText(item.school)?item.degree:'':publicText(item.role);
      if(degree)copy.append(el('p','degree',degree));
      if(item.description)copy.append(el('p','',item.description));
      if(item.period)meta.append(el('span','',item.period));
      if(isEducation&&item.grade)meta.append(el('strong','',item.grade));
      row.append(copy,meta);holder.append(row);
    }
  }
  function renderContacts(){
    const profile=data.profile;
    const socials=$('hero-socials'),contacts=$('contact-links');clear(socials);clear(contacts);
    const email=safeEmail(profile.email);
    const entries=[['GitHub',API.safeUrl(profile.github),'Code & repositories'],['LinkedIn',API.safeUrl(profile.linkedin),'Connect professionally'],['Email',email?'mailto:'+email:'',email]];
    for(const [name,url,detail] of entries){if(!url)continue;const a=el('a','',name+' ↗');a.href=url;if(name!=='Email'){a.target='_blank';a.rel='noopener noreferrer'}socials.append(a);
      const row=el('a','contact-link');row.href=url;if(name!=='Email'){row.target='_blank';row.rel='noopener noreferrer'}const label=el('div');label.append(el('span','',name),el('small','',detail));row.append(label,el('span','','↗'));contacts.append(row)}
    if(!entries.some(x=>x[1]))contacts.append(el('p','','Contact details will be added later.'));
    const git=API.safeUrl(profile.github);$('all-github').classList.toggle('hidden',!git);if(git)$('all-github').href=git;
  }
  function render(){
    const p=data.profile;
    document.title=publicText(p.name,'Portfolio')+' — '+publicText(p.title,'Developer');
    $('hero-name').textContent=publicText(p.name,'Developer');$('brand-name').textContent=publicText(p.name,'Portfolio');$('footer-name').textContent=publicText(p.name,'Portfolio');
    $('hero-title').textContent=publicText(p.title);$('hero-intro').textContent=publicText(p.intro);$('about-text').textContent=publicText(p.about);$('focus-text').textContent=publicText(p.focus,'Artificial intelligence · Software development');$('contact-headline').textContent=publicText(p.contactHeadline,'Let’s connect.');$('contact-intro').textContent=publicText(p.contactIntro);
    $('availability-text').textContent=publicText(p.availability);$('availability').classList.toggle('hidden',!publicText(p.availability));
    const resume=API.safeUrl(p.resumeUrl,'image');$('resume-link').classList.toggle('hidden',!resume);$('resume-unavailable').classList.toggle('hidden',!!resume);
    if(resume){const link=new URL(resume);if(link.pathname.includes('/storage/v1/object/public/portfolio-media/'))link.searchParams.set('download','Vidit-Resume.pdf');$('resume-link').href=link.href;$('resume-link').target='_blank';$('resume-link').rel='noopener noreferrer'}
    const metrics=$('metrics');clear(metrics);
    const visible=data.projects.filter(p=>p.status!=='Hidden');
    for(const [number,label] of [[visible.length,'Projects'],[visible.filter(p=>p.status==='Live'&&API.safeUrl(p.liveUrl)).length,'Live demos'],[data.skills.filter(s=>s.status==='Current').length,'Current skills'],[data.certifications.length,'Credentials']]){
      const box=el('div','metric');box.append(el('strong','',number),el('small','',label));metrics.append(box)
    }
    renderUniverse();renderFilters();renderProjects();renderSkills();renderCerts();renderContacts();renderTimeline($('education-list'),data.education,true);renderTimeline($('experience-list'),data.experience,false);$('experience').classList.toggle('hidden',!data.experience.length)
  }
  function initNav(){
    const menu=$('menu-toggle');menu.addEventListener('click',()=>{const open=$('main-nav').classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation')});
    document.querySelectorAll('.nav-link').forEach(a=>a.addEventListener('click',()=>{$('main-nav').classList.remove('open');menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation')}));
    if(typeof IntersectionObserver!=='undefined'){
      const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){document.querySelectorAll('.nav-link').forEach(a=>{const active=a.getAttribute('href')==='#'+entry.target.id;a.classList.toggle('is-active',active);if(active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})}},{rootMargin:'-10% 0px -68% 0px'});
      ['home','about','projects','skills','education'].forEach(id=>observer.observe($(id)));
    }
  }
  async function load(){
    initTheme();initNav();$('year').textContent=new Date().getFullYear();
    $('project-search').addEventListener('input',e=>{query=e.target.value;if(data)renderProjects()});
    $('cert-more').addEventListener('click',()=>{if(!data)return;showAllCerts=!showAllCerts;renderCerts()});
    $('resume-unavailable').addEventListener('click',()=>notify('Resume will be available soon.'));
    $('dialog-close').addEventListener('click',()=>$('project-dialog').close());
    $('project-dialog').addEventListener('click',e=>{if(e.target===$('project-dialog'))$('project-dialog').close()});
    try{const latest=await API.publicContent();data=latest.content;render()}
    catch(e){notify('Could not load the published portfolio. Please try again later.');$('project-grid').append(el('p','empty-message','Published content is temporarily unavailable.'));console.warn('Portfolio could not load:',API.escapeError(e))}
  }
  load();
})();
