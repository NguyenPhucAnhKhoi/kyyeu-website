(() => {
  'use strict';
  const button=document.querySelector('.us-menu-toggle');
  const menu=document.querySelector('#us-menu');
  const closeMenu=()=>{menu?.classList.remove('is-open');button?.setAttribute('aria-expanded','false');button?.setAttribute('aria-label','Mở menu');};
  button?.addEventListener('click',()=>{const open=menu.classList.toggle('is-open');button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Đóng menu':'Mở menu');});
  menu?.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
  const closeOutsideMenu=e=>{if(!e.target.closest('.us-header'))closeMenu();};
  document.addEventListener('pointerdown',closeOutsideMenu,{passive:true});
  document.addEventListener('click',closeOutsideMenu);
  document.querySelector('.us-header')?.addEventListener('focusout',e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))closeMenu();});
  window.addEventListener('pageshow',closeMenu);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu?.classList.contains('is-open')){closeMenu();button.focus();}});
  matchMedia('(min-width: 1101px)').addEventListener('change',e=>{if(e.matches)closeMenu();});

  document.querySelectorAll('[data-us-filter]').forEach(filter=>filter.addEventListener('click',()=>{
    document.querySelectorAll('[data-us-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===filter)));
    let count=0;
    document.querySelectorAll('[data-us-category]').forEach(card=>{card.hidden=filter.dataset.usFilter!=='all'&&card.dataset.usCategory!==filter.dataset.usFilter;if(!card.hidden)count++;});
    const countEl=document.querySelector('#us-concept-count');
    if(countEl)countEl.textContent=`${count} concepts`;
  }));

  const gallery=[...document.querySelectorAll('.us-gallery img, .us-detail-image-grid img, .us-detail-video-frame img, .us-concept-media-grid img')];
  if(gallery.length){
    const dialog=document.createElement('dialog');dialog.className='us-zoom';dialog.tabIndex=-1;dialog.setAttribute('aria-label','Xem ảnh lớn');
    dialog.innerHTML=`<div class="us-zoom-shell"><header class="us-zoom-head"><div class="us-zoom-meta"><span class="us-zoom-count" hidden></span><strong class="us-zoom-title"></strong></div><button type="button" class="us-zoom-close" aria-label="Đóng ảnh"><svg class="us-close-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false"><path d="m6 6 12 12M6 18 18 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></header><div class="us-zoom-stage"><button type="button" class="us-zoom-nav us-zoom-prev" aria-label="Ảnh trước" hidden><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="us-zoom-frame"><img class="us-zoom-img" alt=""></div><button type="button" class="us-zoom-nav us-zoom-next" aria-label="Ảnh tiếp theo" hidden><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><div class="us-zoom-source" hidden></div><footer class="us-zoom-foot" hidden><button type="button" class="us-zoom-foot-btn" data-zoom-dir="-1" aria-label="Ảnh trước"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="us-zoom-dots" role="tablist" aria-label="Chọn ảnh"></div><button type="button" class="us-zoom-foot-btn" data-zoom-dir="1" aria-label="Ảnh tiếp theo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></footer></div>`;
    document.body.append(dialog);
    const zoomImg=dialog.querySelector('.us-zoom-img');
    zoomImg.draggable=false;
    const zoomTitle=dialog.querySelector('.us-zoom-title');
    const zoomCount=dialog.querySelector('.us-zoom-count');
    const zoomSource=dialog.querySelector('.us-zoom-source');
    const prevBtn=dialog.querySelector('.us-zoom-prev');
    const nextBtn=dialog.querySelector('.us-zoom-next');
    const foot=dialog.querySelector('.us-zoom-foot');
    const dotsWrap=dialog.querySelector('.us-zoom-dots');
    let trigger,items=[],index=0;
    const labelFor=image=>image.closest('.us-detail-image-card')?.querySelector('.us-detail-image-tag')?.textContent||image.closest('figure')?.querySelector('h3')?.textContent||image.alt||'US Studio';
    const sourceFor=image=>image.dataset.source||image.closest('.has-source')?.querySelector('.us-image-source')?.textContent?.replace(/^Nguồn(?:\s+tham khảo)?:\s*/i,'').trim()||'';
    const render=()=>{
      const current=items[index];if(!current)return;
      zoomImg.src=current.src;zoomImg.alt=current.alt;
      zoomTitle.textContent=labelFor(current);
      const src=sourceFor(current);
      if(src){
        zoomSource.hidden=false;
        zoomSource.replaceChildren();
        zoomSource.append('Nguồn tham khảo: ');
        if(/^https?:\/\//i.test(src)){
          const link=document.createElement('a');
          link.href=src;link.target='_blank';link.rel='noopener noreferrer';link.textContent=src;
          zoomSource.append(link);
        } else {
          zoomSource.append(src);
        }
      } else {
        zoomSource.hidden=true;
        zoomSource.replaceChildren();
      }
      const multi=items.length>1;
      zoomCount.hidden=!multi;zoomCount.textContent=`${index+1} / ${items.length}`;
      prevBtn.hidden=!multi;nextBtn.hidden=!multi;foot.hidden=!multi;
      dotsWrap.querySelectorAll('.us-zoom-dot').forEach((dot,i)=>dot.setAttribute('aria-selected',String(i===index)));
    };
    const step=delta=>{if(items.length<2)return;index=(index+delta+items.length)%items.length;render();};
    const show=image=>{
      trigger=image;
      const group=image.closest('.us-detail-image-grid, .us-gallery, .us-concept-media-grid');
      items=group?[...group.querySelectorAll('img')]:[image];
      index=Math.max(0,items.indexOf(image));
      dotsWrap.innerHTML=items.length>1?items.map((_,i)=>`<button type="button" class="us-zoom-dot" role="tab" aria-label="Xem ảnh ${i+1}" aria-selected="${i===index}"></button>`).join(''):'';
      dotsWrap.querySelectorAll('.us-zoom-dot').forEach((dot,i)=>dot.addEventListener('click',()=>{index=i;render();}));
      render();
      if(!dialog.open)dialog.showModal();
      dialog.focus({preventScroll:true});
    };
    gallery.forEach(image=>{image.draggable=false;image.setAttribute('role','button');image.tabIndex=0;image.setAttribute('aria-label',`Mở ảnh lớn: ${image.alt}`);image.addEventListener('click',()=>show(image));image.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show(image);}});});
    dialog.querySelector('.us-zoom-close').addEventListener('click',()=>dialog.close());
    prevBtn.addEventListener('click',()=>step(-1));
    nextBtn.addEventListener('click',()=>step(1));
    dialog.querySelectorAll('[data-zoom-dir]').forEach(btn=>btn.addEventListener('click',()=>step(Number(btn.dataset.zoomDir))));
    dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}else if(e.key==='ArrowRight'){e.preventDefault();step(1);}});
    dialog.addEventListener('close',()=>trigger?.focus({preventScroll:true}));
    dialog.addEventListener('click',e=>{if(e.target===dialog||e.target.classList.contains('us-zoom-shell')||e.target.classList.contains('us-zoom-stage')||e.target.classList.contains('us-zoom-frame'))dialog.close();});
    let touchX=0,touchY=0;
    const stage=dialog.querySelector('.us-zoom-stage');
    stage.addEventListener('touchstart',e=>{if(e.touches.length===1){touchX=e.touches[0].clientX;touchY=e.touches[0].clientY;}},{passive:true});
    stage.addEventListener('touchend',e=>{if(!touchX||e.changedTouches.length!==1)return;const dx=e.changedTouches[0].clientX-touchX,dy=e.changedTouches[0].clientY-touchY;touchX=0;touchY=0;if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(dy)*1.2)step(dx<0?1:-1);},{passive:true});
  }

  document.querySelectorAll('[data-us-video-player]').forEach(frame=>{
    const video=frame.querySelector('video');
    const cover=frame.querySelector('[data-us-video-play]');
    if(!video||!cover)return;
    const hideCover=()=>{frame.classList.add('is-playing');cover.hidden=true;};
    const showCover=()=>{frame.classList.remove('is-playing');cover.hidden=false;};
    cover.addEventListener('click',()=>{hideCover();video.play().catch(()=>{});});
    video.addEventListener('play',hideCover);
    video.addEventListener('ended',showCover);
  });

  const autoIframes=[...document.querySelectorAll('iframe[data-us-auto-height]')];
  if(autoIframes.length){
    const fitIframe=frame=>{try{const h=frame.contentDocument?.body?.scrollHeight;if(h&&h>100)frame.style.height=`${Math.ceil(h)}px`;}catch{}};
    autoIframes.forEach(frame=>frame.addEventListener('load',()=>{fitIframe(frame);setTimeout(()=>fitIframe(frame),400);}));
    window.addEventListener('message',e=>{
      if(e.data&&e.data.type==='us-iframe-height'&&Number(e.data.height)>100){
        autoIframes.forEach(frame=>{if(frame.contentWindow===e.source)frame.style.height=`${Math.ceil(Number(e.data.height))}px`;});
      }
    });
    window.addEventListener('resize',()=>autoIframes.forEach(fitIframe));
  }

  const contactForm=document.querySelector('#us-contact-quick-form');
  if(contactForm){
    const topicInput=document.querySelector('#us-contact-topic-val');
    const contactPhoneInput=document.querySelector('#us-contact-phone');
    const contactResult=document.querySelector('#us-contact-result');
    const contactResultDetail=document.querySelector('#us-contact-result-detail');
    contactForm.querySelectorAll('[data-contact-topic]').forEach(btn=>btn.addEventListener('click',()=>{
      if(topicInput)topicInput.value=btn.dataset.contactTopic||'Tư vấn gói chụp';
      contactForm.querySelectorAll('[data-contact-topic]').forEach(other=>{
        const active=other===btn;
        other.classList.toggle('is-active',active);
        other.setAttribute('aria-pressed',String(active));
      });
      if(contactResult)contactResult.hidden=true;
    }));
    contactForm.addEventListener('input',()=>{
      contactPhoneInput?.setCustomValidity('');
      if(contactResult)contactResult.hidden=true;
    });
    contactForm.addEventListener('submit',e=>{
      e.preventDefault();
      if(contactPhoneInput){
        const p=contactPhoneInput.value.replace(/[\s().-]/g,'');
        contactPhoneInput.setCustomValidity(/^(?:0\d{9}|\+84\d{9})$/.test(p)?'':'Nhập số điện thoại Việt Nam gồm 10 chữ số hoặc bắt đầu bằng +84.');
      }
      if(!contactForm.reportValidity())return;
      const name=document.querySelector('#us-contact-name')?.value.trim()||'bạn';
      const topic=topicInput?.value||'Tư vấn gói chụp';
      if(contactResultDetail){
        contactResultDetail.textContent=`Cảm ơn ${name}! US Studio đã nhận yêu cầu (${topic}) và sẽ liên hệ lại với bạn sớm nhất.`;
      }
      if(contactResult){
        contactResult.hidden=false;
        contactResult.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
      }
    });
  }

  const form=document.querySelector('#us-booking-form');
  if(!form)return;
  const storageKey='us-studo-hugo-consultation-v1';
  const keys=['name','phone','email','classroom','size','date','package','concept','concept2','message'];
  const status=document.querySelector('#us-draft-status');
  const summary=document.querySelector('#us-summary');
  const requestText=document.querySelector('#us-request-text');
  const values=()=>Object.fromEntries(keys.map(key=>[key,form.elements[key].value.trim()]));
  const now=new Date();
  const todayDate=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const pad2=n=>String(n).padStart(2,'0');
  const toIsoDate=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
  const toViDate=d=>`${pad2(d.getDate())}/${pad2(d.getMonth()+1)}/${d.getFullYear()}`;
  const today=toIsoDate(todayDate);
  const dateField=form.elements.date;
  const adviseDatePicker=document.getElementById('us-advise-date-picker');
  const adviseDateDisplay=document.getElementById('us-advise-date-display');
  const adviseDateToggle=document.getElementById('us-advise-date-toggle');
  const adviseDatePopover=document.getElementById('us-advise-date-popover');
  let adviseViewYear=todayDate.getFullYear(),adviseViewMonth=todayDate.getMonth();
  const syncAdviseDateDisplay=()=>{
    if(!adviseDateDisplay)return;
    const v=dateField.value||'';
    if(/^\d{4}-\d{2}-\d{2}$/.test(v)){
      const [y,m,d]=v.split('-');
      adviseDateDisplay.value=`${d}/${m}/${y}`;
    } else {
      adviseDateDisplay.value='';
    }
  };
  const closeAdviseDate=()=>{
    if(!adviseDatePopover||!adviseDateDisplay)return;
    adviseDatePopover.hidden=true;
    adviseDateDisplay.setAttribute('aria-expanded','false');
    adviseDatePicker?.classList.remove('is-open');
  };
  const setAdviseDate=d=>{
    dateField.value=d?toIsoDate(d):'';
    syncAdviseDateDisplay();
    adviseDateDisplay?.setCustomValidity('');
    if(d){adviseViewYear=d.getFullYear();adviseViewMonth=d.getMonth();}
    closeAdviseDate();
    summary.hidden=true;
    save();
  };
  const renderAdviseCal=()=>{
    if(!adviseDatePopover)return;
    const mk=(t,c,txt)=>{const el=document.createElement(t);if(c)el.className=c;if(txt!==undefined)el.textContent=txt;return el;};
    const isCurrent=adviseViewYear===todayDate.getFullYear() && adviseViewMonth===todayDate.getMonth();
    const head=mk('div','us-date-head');
    head.append(mk('span','us-date-title',`Tháng ${adviseViewMonth+1}, ${adviseViewYear}`));
    const nav=mk('div','us-date-nav');
    const prev=mk('button','us-date-nav-btn');prev.type='button';prev.disabled=isCurrent;prev.setAttribute('aria-label','Tháng trước');
    prev.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m10 3-5 5 5 5"/></svg>';
    prev.addEventListener('click',()=>{if(adviseViewMonth===0){adviseViewMonth=11;adviseViewYear--;}else{adviseViewMonth--;}renderAdviseCal();});
    const next=mk('button','us-date-nav-btn');next.type='button';next.setAttribute('aria-label','Tháng sau');
    next.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3 5 5-5 5"/></svg>';
    next.addEventListener('click',()=>{if(adviseViewMonth===11){adviseViewMonth=0;adviseViewYear++;}else{adviseViewMonth++;}renderAdviseCal();});
    nav.append(prev,next);head.append(nav);
    const weekdays=mk('div','us-date-weekdays');
    ['T2','T3','T4','T5','T6','T7','CN'].forEach(w=>weekdays.append(mk('span','',w)));
    const grid=mk('div','us-date-grid');
    const first=new Date(adviseViewYear,adviseViewMonth,1);
    const offset=(first.getDay()+6)%7;
    const days=new Date(adviseViewYear,adviseViewMonth+1,0).getDate();
    const cells=Math.ceil((offset+days)/7)*7;
    const sel=dateField.value||'';
    for(let i=0;i<cells;i++){
      const cd=new Date(adviseViewYear,adviseViewMonth,1-offset+i);
      const iso=toIsoDate(cd);
      const btn=mk('button','us-date-day',String(cd.getDate()));btn.type='button';
      if(cd.getMonth()!==adviseViewMonth)btn.classList.add('is-outside');
      if(iso===today)btn.classList.add('is-today');
      if(iso===sel)btn.classList.add('is-selected');
      if(cd<todayDate)btn.disabled=true;
      else btn.addEventListener('click',()=>setAdviseDate(cd));
      grid.append(btn);
    }
    const foot=mk('div','us-date-foot');
    const clr=mk('button','us-date-foot-btn us-date-foot-clear','Xóa');clr.type='button';clr.addEventListener('click',()=>setAdviseDate(null));
    const td=mk('button','us-date-foot-btn us-date-foot-today','Hôm nay');td.type='button';td.addEventListener('click',()=>setAdviseDate(todayDate));
    foot.append(clr,td);
    adviseDatePopover.replaceChildren(head,weekdays,grid,foot);
  };
  const openAdviseDate=()=>{
    if(!adviseDatePopover||!adviseDateDisplay)return;
    closeAllCSelects();
    if(dateField.value){const [y,m]=dateField.value.split('-').map(Number);if(y&&m){adviseViewYear=y;adviseViewMonth=m-1;}}
    else{adviseViewYear=todayDate.getFullYear();adviseViewMonth=todayDate.getMonth();}
    renderAdviseCal();
    adviseDatePopover.hidden=false;
    adviseDateDisplay.setAttribute('aria-expanded','true');
    adviseDatePicker?.classList.add('is-open');
    if(matchMedia('(pointer: coarse)').matches)adviseDateDisplay.blur();
  };
  if(adviseDateDisplay && adviseDatePopover){
    adviseDateDisplay.addEventListener('click',()=>{if(adviseDatePopover.hidden)openAdviseDate();else closeAdviseDate();});
    adviseDateToggle?.addEventListener('click',()=>{if(adviseDatePopover.hidden)openAdviseDate();else closeAdviseDate();if(!matchMedia('(pointer: coarse)').matches)adviseDateDisplay.focus();});
    adviseDateDisplay.addEventListener('keydown',e=>{
      if(e.key==='Tab')return;
      if(e.key==='Escape'){closeAdviseDate();return;}
      if(e.key==='Enter'||e.key===' '||e.key==='ArrowDown'){e.preventDefault();openAdviseDate();return;}
      e.preventDefault();
    });
  }
  const CONCEPT_COUNTS={storytelling:1,portrait:2};
  const cselects=[...form.querySelectorAll('[data-cselect]')];
  const closeAllCSelects=except=>{
    cselects.forEach(cs=>{
      if(cs===except)return;
      cs.classList.remove('is-open');
      cs.querySelector('.us-cselect-btn')?.setAttribute('aria-expanded','false');
      const menu=cs.querySelector('.us-cselect-menu');
      if(menu)menu.hidden=true;
    });
  };
  const setConceptFieldState=(keyName,allowed)=>{
    const cs=form.querySelector(`[data-cselect="${keyName}"]`);
    if(!cs)return;
    const btn=cs.querySelector('.us-cselect-btn');
    const menu=cs.querySelector('.us-cselect-menu');
    const labelEl=cs.querySelector('.us-cselect-val');
    const hidden=cs.querySelector('input[type="hidden"]');
    cs.classList.toggle('is-disabled',!allowed);
    if(btn){
      btn.disabled=!allowed;
      btn.setAttribute('aria-disabled',String(!allowed));
    }
    if(!allowed){
      cs.classList.remove('is-open');
      btn?.setAttribute('aria-expanded','false');
      if(menu)menu.hidden=true;
      if(hidden)hidden.value='';
      cs.querySelectorAll('.us-cselect-opt').forEach((o,i)=>{
        const sel=i===0;
        o.classList.toggle('is-selected',sel);
        o.setAttribute('aria-selected',String(sel));
      });
      if(labelEl)labelEl.textContent='Không thể chọn';
    } else {
      const curVal=hidden?.value||'';
      const opts=[...cs.querySelectorAll('.us-cselect-opt')];
      const match=opts.find(o=>o.dataset.value===curVal)||opts[0];
      if(labelEl && match)labelEl.textContent=match.textContent;
    }
  };
  const syncDistinctConcepts=()=>{
    const c1=form.elements.concept?.value||'';
    const c2=form.elements.concept2?.value||'';
    [['concept',c2],['concept2',c1]].forEach(([keyName,otherVal])=>{
      const cs=form.querySelector(`[data-cselect="${keyName}"]`);
      if(!cs)return;
      cs.querySelectorAll('.us-cselect-opt').forEach(o=>{
        const v=o.dataset.value||'';
        const dup=Boolean(v && otherVal && v===otherVal);
        o.disabled=dup;
        o.classList.toggle('is-taken',dup);
      });
    });
  };
  const syncConceptAvailability=()=>{
    const pkgVal=form.elements.package?.value||'';
    const count=CONCEPT_COUNTS[pkgVal]||0;
    setConceptFieldState('concept',count>=1);
    setConceptFieldState('concept2',count>=2);
    syncDistinctConcepts();
  };
  const setCSelectValue=(keyName,val)=>{
    const cs=form.querySelector(`[data-cselect="${keyName}"]`);
    if(!cs)return;
    const opts=[...cs.querySelectorAll('.us-cselect-opt')];
    const match=opts.find(o=>o.dataset.value===val)||opts[0];
    if(!match)return;
    const hidden=cs.querySelector('input[type="hidden"]');
    const labelEl=cs.querySelector('.us-cselect-val');
    if(hidden)hidden.value=match.dataset.value||'';
    if(labelEl)labelEl.textContent=match.textContent;
    opts.forEach(o=>{
      const sel=o===match;
      o.classList.toggle('is-selected',sel);
      o.setAttribute('aria-selected',String(sel));
    });
    if(keyName==='package')syncConceptAvailability();
    else if(keyName==='concept'||keyName==='concept2')syncDistinctConcepts();
  };
  const getCSelectLabel=keyName=>form.querySelector(`[data-cselect="${keyName}"] .us-cselect-val`)?.textContent||'';
  cselects.forEach(cs=>{
    const btn=cs.querySelector('.us-cselect-btn');
    const menu=cs.querySelector('.us-cselect-menu');
    const keyName=cs.dataset.cselect;
    btn?.addEventListener('click',()=>{
      if(btn.disabled)return;
      closeAdviseDate();
      const willOpen=menu.hidden;
      closeAllCSelects(cs);
      menu.hidden=!willOpen;
      cs.classList.toggle('is-open',willOpen);
      btn.setAttribute('aria-expanded',String(willOpen));
    });
    cs.querySelectorAll('.us-cselect-opt').forEach(opt=>opt.addEventListener('click',()=>{
      if(opt.disabled)return;
      setCSelectValue(keyName,opt.dataset.value||'');
      closeAllCSelects();
      summary.hidden=true;
      save();
    }));
  });
  document.addEventListener('click',e=>{
    if(adviseDatePicker && !adviseDatePicker.contains(e.target))closeAdviseDate();
    if(!e.target.closest('[data-cselect]'))closeAllCSelects();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){closeAdviseDate();closeAllCSelects();}
  });
  const dateError=value=>{
    if(!value)return '';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return 'Nhập ngày theo định dạng YYYY-MM-DD.';
    const [year,month,day]=value.split('-').map(Number);
    const calendar=new Date(value+'T00:00:00Z');
    if(Number.isNaN(calendar.getTime())||calendar.getUTCFullYear()!==year||calendar.getUTCMonth()+1!==month||calendar.getUTCDate()!==day)return 'Ngày chụp không hợp lệ.';
    return value<today?'Vui lòng chọn ngày hôm nay hoặc một ngày trong tương lai.':'';
  };
  let toastTimer;
  const toast=message=>{let el=document.querySelector('.us-toast');if(!el){el=document.createElement('div');el.className='us-toast';el.setAttribute('role','status');document.body.append(el);}clearTimeout(toastTimer);el.hidden=false;el.textContent=message;toastTimer=setTimeout(()=>{el.hidden=true;},4500);};
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(values()));status.textContent='Đã lưu bản nháp tự động trên trình duyệt.';}catch{status.textContent='Bạn vẫn có thể tạo, sao chép và tải nội dung tư vấn.';}};
  try{const draft=JSON.parse(localStorage.getItem(storageKey)||'null');if(draft&&typeof draft==='object'){keys.forEach(key=>{if(typeof draft[key]==='string'){if(key==='package'||key==='concept'||key==='concept2')setCSelectValue(key,draft[key]);else form.elements[key].value=draft[key];}});syncAdviseDateDisplay();status.textContent='Đã khôi phục bản nháp trên trình duyệt này.';}}
  catch{status.textContent='Không thể lưu bản nháp trên trình duyệt này. Bạn vẫn có thể tạo nội dung.';}
  const params=new URLSearchParams(location.search);
  const paramPkg=params.get('goi');
  const paramConcept=params.get('concept');
  if(paramPkg)setCSelectValue('package',paramPkg);
  if(paramConcept){
    if(!(CONCEPT_COUNTS[form.elements.package?.value||'']>=1))setCSelectValue('package','storytelling');
    setCSelectValue('concept',paramConcept);
  }
  syncConceptAvailability();
  form.addEventListener('input',()=>{summary.hidden=true;for(const key of ['name','phone','email','classroom'])form.elements[key].setCustomValidity('');adviseDateDisplay?.setCustomValidity('');save();});
  form.addEventListener('submit',e=>{
    e.preventDefault();const data=values();
    form.elements.name.setCustomValidity(data.name?'':'Vui lòng nhập tên của bạn.');
    form.elements.classroom.setCustomValidity(data.classroom?'':'Vui lòng nhập lớp hoặc trường.');
    const phone=data.phone.replace(/[\s().-]/g,'');
    form.elements.phone.setCustomValidity(/^(?:0\d{9}|\+84\d{9})$/.test(phone)?'':'Nhập số điện thoại Việt Nam gồm 10 chữ số hoặc bắt đầu bằng +84.');
    form.elements.email.setCustomValidity(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)?'':'Vui lòng nhập địa chỉ email hợp lệ để US Studio phản hồi.');
    if(adviseDateDisplay)adviseDateDisplay.setCustomValidity(dateError(data.date));
    if(!form.reportValidity())return;
    const date=data.date?data.date.split('-').reverse().join('/'):'Chưa chốt';
    const conceptSlots=CONCEPT_COUNTS[data.package]||0;
    const conceptSummary=conceptSlots===2
      ?`Concept 1: ${getCSelectLabel('concept')}\nConcept 2: ${getCSelectLabel('concept2')}`
      :conceptSlots===1
        ?`Concept 1: ${getCSelectLabel('concept')}`
        :'Concept: Không áp dụng';
    requestText.textContent=`YÊU CẦU TƯ VẤN KỶ YẾU — US STUDIO\n\nNgười liên hệ: ${data.name}\nĐiện thoại: ${data.phone}\nEmail: ${data.email}\nLớp / Trường: ${data.classroom}\nSố thành viên: ${data.size||'Chưa xác định'}\nNgày dự kiến: ${date}\nDịch vụ: ${getCSelectLabel('package')}\n${conceptSummary}\nMong muốn thêm: ${data.message||'Cần tư vấn thêm.'}`;
    save();summary.hidden=false;summary.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});toast('Đã tạo nội dung tư vấn!');
  });
  document.querySelector('#us-copy-request').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(requestText.textContent);toast('Đã sao chép nội dung.');}catch{const range=document.createRange();range.selectNodeContents(requestText);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);toast(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0?'Nội dung đã được chọn. Chạm giữ để sao chép hoặc chọn “Tải file .txt”.':'Nội dung đã được chọn. Nhấn Ctrl+C để sao chép.');}});
  document.querySelector('#us-download-request').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob(['\uFEFF'+requestText.textContent],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='US-Studio-tu-van-ky-yeu.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  document.querySelector('#us-clear-draft').addEventListener('click',()=>{try{localStorage.removeItem(storageKey);}catch{}form.reset();dateField.value='';syncAdviseDateDisplay();setCSelectValue('concept2','');setCSelectValue('concept','');setCSelectValue('package','');for(const key of ['name','phone','email','classroom'])form.elements[key].setCustomValidity('');adviseDateDisplay?.setCustomValidity('');summary.hidden=true;status.textContent='Đã xóa bản nháp trên trình duyệt này.';toast('Đã xóa bản nháp.');});
})();
