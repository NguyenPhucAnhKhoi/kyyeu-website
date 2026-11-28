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
    document.querySelector('#us-concept-count').textContent=`${count} chủ đề`;
  }));

  const gallery=[...document.querySelectorAll('.us-gallery img, .us-detail-image-grid img, .us-detail-video-frame img')];
  if(gallery.length){
    const dialog=document.createElement('dialog');dialog.className='us-zoom';dialog.tabIndex=-1;dialog.setAttribute('aria-label','Xem ảnh lớn');
    dialog.innerHTML=`<div class="us-zoom-shell"><header class="us-zoom-head"><div class="us-zoom-meta"><span class="us-zoom-count" hidden></span><strong class="us-zoom-title"></strong></div><button type="button" class="us-zoom-close" aria-label="Đóng ảnh"><svg class="us-close-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false"><path d="m6 6 12 12M6 18 18 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></header><div class="us-zoom-stage"><button type="button" class="us-zoom-nav us-zoom-prev" aria-label="Ảnh trước" hidden><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="us-zoom-frame"><img class="us-zoom-img" alt=""></div><button type="button" class="us-zoom-nav us-zoom-next" aria-label="Ảnh tiếp theo" hidden><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><footer class="us-zoom-foot" hidden><button type="button" class="us-zoom-foot-btn" data-zoom-dir="-1" aria-label="Ảnh trước"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="m15 18-6-6 6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="us-zoom-dots" role="tablist" aria-label="Chọn ảnh"></div><button type="button" class="us-zoom-foot-btn" data-zoom-dir="1" aria-label="Ảnh tiếp theo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="m9 18 6-6-6-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></footer></div>`;
    document.body.append(dialog);
    const zoomImg=dialog.querySelector('.us-zoom-img');
    const zoomTitle=dialog.querySelector('.us-zoom-title');
    const zoomCount=dialog.querySelector('.us-zoom-count');
    const prevBtn=dialog.querySelector('.us-zoom-prev');
    const nextBtn=dialog.querySelector('.us-zoom-next');
    const foot=dialog.querySelector('.us-zoom-foot');
    const dotsWrap=dialog.querySelector('.us-zoom-dots');
    let trigger,items=[],index=0;
    const labelFor=image=>image.closest('.us-detail-image-card')?.querySelector('.us-detail-image-tag')?.textContent||image.closest('figure')?.querySelector('h3')?.textContent||image.alt||'US Studio';
    const render=()=>{
      const current=items[index];if(!current)return;
      zoomImg.src=current.src;zoomImg.alt=current.alt;
      zoomTitle.textContent=labelFor(current);
      const multi=items.length>1;
      zoomCount.hidden=!multi;zoomCount.textContent=`${index+1} / ${items.length}`;
      prevBtn.hidden=!multi;nextBtn.hidden=!multi;foot.hidden=!multi;
      dotsWrap.querySelectorAll('.us-zoom-dot').forEach((dot,i)=>dot.setAttribute('aria-selected',String(i===index)));
    };
    const step=delta=>{if(items.length<2)return;index=(index+delta+items.length)%items.length;render();};
    const show=image=>{
      trigger=image;
      const group=image.closest('.us-detail-image-grid, .us-gallery');
      items=group?[...group.querySelectorAll('img')]:[image];
      index=Math.max(0,items.indexOf(image));
      dotsWrap.innerHTML=items.length>1?items.map((_,i)=>`<button type="button" class="us-zoom-dot" role="tab" aria-label="Xem ảnh ${i+1}" aria-selected="${i===index}"></button>`).join(''):'';
      dotsWrap.querySelectorAll('.us-zoom-dot').forEach((dot,i)=>dot.addEventListener('click',()=>{index=i;render();}));
      render();
      if(!dialog.open)dialog.showModal();
      dialog.focus({preventScroll:true});
    };
    gallery.forEach(image=>{image.setAttribute('role','button');image.tabIndex=0;image.setAttribute('aria-label',`Mở ảnh lớn: ${image.alt}`);image.addEventListener('click',()=>show(image));image.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show(image);}});});
    dialog.querySelector('.us-zoom-close').addEventListener('click',()=>dialog.close());
    prevBtn.addEventListener('click',()=>step(-1));
    nextBtn.addEventListener('click',()=>step(1));
    dialog.querySelectorAll('[data-zoom-dir]').forEach(btn=>btn.addEventListener('click',()=>step(Number(btn.dataset.zoomDir))));
    dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}else if(e.key==='ArrowRight'){e.preventDefault();step(1);}});
    dialog.addEventListener('close',()=>trigger?.focus());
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

  const form=document.querySelector('#us-booking-form');
  if(!form)return;
  const storageKey='us-studo-hugo-consultation-v1';
  const keys=['name','phone','classroom','size','date','package','concept','message'];
  const status=document.querySelector('#us-draft-status');
  const summary=document.querySelector('#us-summary');
  const requestText=document.querySelector('#us-request-text');
  const values=()=>Object.fromEntries(keys.map(key=>[key,form.elements[key].value.trim()]));
  const now=new Date();
  const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const dateField=form.elements.date;
  dateField.min=today;
  if(dateField.type!=='date'){
    dateField.placeholder='YYYY-MM-DD';
    dateField.setAttribute('pattern','[0-9]{4}-[0-9]{2}-[0-9]{2}');
  }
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
  try{const draft=JSON.parse(localStorage.getItem(storageKey)||'null');if(draft&&typeof draft==='object'){keys.forEach(key=>{if(typeof draft[key]==='string')form.elements[key].value=draft[key];});status.textContent='Đã khôi phục bản nháp trên trình duyệt này.';}}
  catch{status.textContent='Không thể lưu bản nháp trên trình duyệt này. Bạn vẫn có thể tạo nội dung.';}
  const params=new URLSearchParams(location.search);
  for(const [param,key] of [['goi','package'],['concept','concept']]){const value=params.get(param);if(value&&[...form.elements[key].options].some(option=>option.value===value))form.elements[key].value=value;}
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(values()));status.textContent='Đã lưu bản nháp trên trình duyệt. Chưa gửi đến studio.';}catch{status.textContent='Không lưu được bản nháp. Bạn vẫn có thể tạo, sao chép và tải nội dung.';}};
  form.addEventListener('input',()=>{summary.hidden=true;for(const key of ['name','phone','classroom','date'])form.elements[key].setCustomValidity('');save();});
  form.addEventListener('submit',e=>{
    e.preventDefault();const data=values();
    form.elements.name.setCustomValidity(data.name?'':'Vui lòng nhập tên của bạn.');
    form.elements.classroom.setCustomValidity(data.classroom?'':'Vui lòng nhập lớp hoặc trường.');
    const phone=data.phone.replace(/[\s().-]/g,'');
    form.elements.phone.setCustomValidity(/^(?:0\d{9}|\+84\d{9})$/.test(phone)?'':'Nhập số điện thoại Việt Nam gồm 10 chữ số hoặc bắt đầu bằng +84.');
    dateField.setCustomValidity(dateError(data.date));
    if(!form.reportValidity())return;
    const date=data.date?data.date.split('-').reverse().join('/'):'Chưa chốt';
    requestText.textContent=`YÊU CẦU TƯ VẤN KỶ YẾU — US STUDIO\n\nNgười liên hệ: ${data.name}\nĐiện thoại: ${data.phone}\nLớp / Trường: ${data.classroom}\nSố thành viên: ${data.size||'Chưa xác định'}\nNgày dự kiến: ${date}\nDịch vụ: ${form.elements.package.selectedOptions[0].textContent}\nChủ đề: ${form.elements.concept.selectedOptions[0].textContent}\nMong muốn thêm: ${data.message||'Cần tư vấn thêm.'}`;
    save();summary.hidden=false;summary.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});toast('Đã tạo nội dung tư vấn. Chưa gửi đến studio.');
  });
  document.querySelector('#us-copy-request').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(requestText.textContent);toast('Đã sao chép nội dung.');}catch{const range=document.createRange();range.selectNodeContents(requestText);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);toast(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0?'Nội dung đã được chọn. Chạm giữ để sao chép hoặc chọn “Tải file .txt”.':'Nội dung đã được chọn. Nhấn Ctrl+C để sao chép.');}});
  document.querySelector('#us-download-request').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob(['\uFEFF'+requestText.textContent],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='US-Studo-tu-van-ky-yeu.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  document.querySelector('#us-clear-draft').addEventListener('click',()=>{try{localStorage.removeItem(storageKey);}catch{}form.reset();for(const key of ['name','phone','classroom','date'])form.elements[key].setCustomValidity('');summary.hidden=true;status.textContent='Đã xóa bản nháp trên trình duyệt này.';toast('Đã xóa bản nháp.');});
})();
