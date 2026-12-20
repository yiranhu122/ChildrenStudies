const main = document.querySelector('main');
const saved = document.querySelector('#saved');
const warning = document.querySelector('#warning');
const storageKey = 'field-notes-v1';
const sections = {
  M: ['Math', 'Whole numbers', 'Multiplication and division', 'Factors and patterns', 'Fraction sense', 'Fraction operations', 'Decimals', 'Measurement and data', 'Plane geometry', 'Area and volume', 'Coordinates and synthesis'],
  R: ['Reading', 'Clues and evidence', 'How writers create meaning', 'Organizing ideas', 'Perspective and argument', 'Independent synthesis'],
  CM: ['Math checks'], CR: ['Reading checks'], P: ['Projects'], A: ['Adult guide']
};
const prefix = id => id.match(/^[A-Z]+/)[0];
const group = id => sections[prefix(id)][Math.ceil(Number(id.slice(1))/6)] || sections[prefix(id)][0];
let category = 'M';
let progress = {version:1, chapters:{}};
function validate(data) {
  if(data?.version!==1 || !data.chapters || typeof data.chapters!=='object' || Array.isArray(data.chapters)
    || (data.last && !Object.hasOwn(library,data.last))) throw Error('Not a Field Notes backup.');
  for(const [id,work] of Object.entries(data.chapters)) {
    if(!Object.hasOwn(library,id) || !work || typeof work!=='object' || Array.isArray(work)
      || Object.values(work).some(value=>typeof value!=='string')) throw Error('Invalid chapter record.');
    for(const [key,value] of Object.entries(work)) {
      if(!/^(draw|figure)/.test(key)) continue;
      const strokes=JSON.parse(value);
      if(!Array.isArray(strokes) || strokes.some(stroke=>!Array.isArray(stroke) || !stroke.length ||
        stroke.some(point=>!Array.isArray(point) || point.length!==2 || !point.every(Number.isFinite)))) {
        throw Error('Invalid sketch.');
      }
    }
  }
  return data;
}
function alertUser(text) {
  warning.hidden=false;
  warning.textContent=text;
}
let writable=true;
try {
  const raw=localStorage.getItem(storageKey);
  if(raw) progress=validate(JSON.parse(raw));
} catch(error) {
  writable=false;
  alertUser(`Could not load progress. Use Save a copy before leaving. ${error.message}`);
}
function save() {
  saved.textContent='In memory only';
  if(!writable) return;
  try {
    localStorage.setItem(storageKey,JSON.stringify(progress));
    saved.textContent='Saved in this browser';
    warning.hidden=true;
  } catch(error) {
    alertUser(`Could not save in this browser. Use Save a copy before leaving. ${error.message}`);
  }
}
document.querySelector('#backup').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(progress)],{type:'application/json'}));
  a.download='Field-Notes-progress.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
const file=document.querySelector('#file');
document.querySelector('#restore').onclick=()=>file.click();
file.onchange=async()=>{
  const chosen=file.files[0];
  if(!chosen) return;
  file.value='';
  let data;
  try { data=validate(JSON.parse(await chosen.text())); }
  catch(error) { alertUser(`Could not restore: ${error.message}`); return; }
  if(!confirm('Replace your current answers with this saved copy?')) return;
  progress=data;
  writable=true;
  save();
  render();
};
function answered(work,n) {
  return Boolean(work[n]?.trim() || work[`draw${n}`] || work[`figure${n}`] ||
    Object.keys(work).some(key=>key.startsWith(`figure${n}-`)));
}
function total(unit) {
  const work=progress.chapters[unit.id] || {};
  return Array.from({length:unit.count},(_,i)=>answered(work,i+1)).filter(Boolean).length;
}
function home() {
  const units=Object.values(library);
  const done=units.reduce((sum,unit)=>sum+total(unit),0);
  const last=library[progress.last];
  main.innerHTML=`<section class="hero"><small>GRADES 4–5 &nbsp; / &nbsp; STUDY LIBRARY</small>
    <h1>${last?'Welcome back.':'What will you explore?'}</h1>
    <p>${done ? `${done} responses recorded across your workbooks.` : 'Read a lesson, try a puzzle, or start with an entry check.'}</p>
    <a href="#${last?.id || 'CM00'}">${last?`Continue ${last.id} · ${last.title}`:'Try the math entry check'} →</a>
    </section><nav aria-label="Subjects"></nav><section id="shelf"></section>`;
  const nav=main.querySelector('nav');
  for(const [key,[label]] of Object.entries(sections)) {
    const button=document.createElement('button');
    button.textContent=label;
    button.classList.toggle('active',category===key);
    button.setAttribute('aria-pressed',category===key);
    button.onclick=()=>{ category=key; home(); };
    nav.append(button);
  }
  const search=document.createElement('input');
  search.type='search';
  search.id='search';
  search.placeholder='Search all lessons…';
  search.setAttribute('aria-label','Search all lessons');
  nav.append(search);
  function list() {
    const query=search.value.trim().toLowerCase();
    const groups=new Map();
    for(const unit of units) {
      const {id,title,count}=unit;
      const topic=group(id);
      if(query ? !`${id} ${title} ${topic}`.toLowerCase().includes(query) : prefix(id)!==category) continue;
      if(!groups.has(topic)) groups.set(topic,[]);
      const complete=total(unit);
      const score=progress.chapters[id]?.score;
      groups.get(topic).push(`<a class="card" href="#${id}"><span class="tag">${id}${id.endsWith('B')?' · RETRY':''}</span><b>${title}</b>
        ${count?`<progress aria-label="Questions answered" max="${count}" value="${complete}"></progress><small>${complete} / ${count} answered${/^\d+$/.test(score)?` · Score ${Number(score)}/20`:''}</small>`:''}</a>`);
    }
    main.querySelector('#shelf').innerHTML=[...groups].map(([name,cards])=>`<h2>${name}</h2><div class="cards">${cards.join('')}</div>`).join('') || '<p>No matches. Try a topic or a code like M19.</p>';
  }
  search.oninput=list;
  list();
}

// Store strokes in drawing coordinates so they survive resizing and zoom.
function drawing(host,work,key,changed) {
  let strokes=work[key]?JSON.parse(work[key]):[];
  const canvas=document.createElement('canvas');
  const graphic=host.querySelector('svg');
  canvas.width=1000;
  canvas.height=graphic?Math.round(1000*graphic.getBoundingClientRect().height/graphic.getBoundingClientRect().width):500;
  canvas.setAttribute('aria-label','Sketch with a mouse, finger or pen');
  const ctx=canvas.getContext('2d');
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.lineWidth=4;
  ctx.strokeStyle='#b13924';
  const undo=document.createElement('button');
  undo.textContent='Undo stroke';
  host.classList.add('ink');
  host.append(canvas,undo);
  function redraw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    for(const stroke of strokes) {
      ctx.beginPath();
      ctx.moveTo(stroke[0][0]-.1,stroke[0][1]);
      for(const [x,y] of stroke) ctx.lineTo(x,y);
      ctx.stroke();
    }
    undo.disabled=!strokes.length;
  }
  function commit() {
    if(strokes.length) work[key]=JSON.stringify(strokes);
    else delete work[key];
    changed();
  }
  undo.onclick=()=>{ strokes.pop(); redraw(); commit(); };
  function point(event) {
    const rect=canvas.getBoundingClientRect();
    strokes.at(-1).push([Math.round((event.clientX-rect.left)*canvas.width/rect.width),
      Math.round((event.clientY-rect.top)*canvas.height/rect.height)]);
    redraw();
  }
  canvas.onpointerdown=event=>{
    if(!event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    strokes.push([]);
    point(event);
  };
  canvas.onpointermove=event=>{ if(canvas.hasPointerCapture(event.pointerId)) point(event); };
  canvas.onlostpointercapture=commit;
  redraw();
}

function lesson(unit) {
  const {id,html,solutions,count}=unit;
  category=prefix(id);
  const work=progress.chapters[id] ??= {};
  const check=category==='CM' || category==='CR';
  if(count) { progress.last=id; save(); }
  main.innerHTML=`<div class="desk"><article>${html}</article><aside>
    <a href="#">← Library</a><b>${group(id)}</b>
    ${count?'<p id="status"></p><progress aria-label="Responses"></progress><div class="numbers"></div><button id="jump">First unanswered ↓</button>':''}
    <div id="review"></div><a href="#${id}" id="top">Back to lesson ↑</a></aside></div>`;
  const article=main.querySelector('article');
  const side=main.querySelector('aside');
  const go=element=>element.scrollIntoView({block:'start'});
  side.querySelector('#top').onclick=e=>{e.preventDefault();go(article);};
  if(!count) return;
  const answers=solutions.split(/(?=<p><strong>Q\d\d\.<\/strong>)/);
  const prompts=[...article.querySelectorAll('p')].filter(p=>/^Q\d\d\./.test(p.textContent));
  if(prompts.length!==count || answers.length!==count+1) throw Error(`Could not match prompts and explanations in ${id}`);
  const reference=document.createElement('dialog');
  reference.innerHTML='<form method="dialog"><button>Close reference</button></form>';
  for(const item of article.children) {
    if(item===prompts[0]) break;
    reference.append(item.cloneNode(true));
  }
  main.append(reference);
  const bar=side.querySelector('progress');
  const numbers=side.querySelector('.numbers');
  bar.max=count;
  function refresh() {
    bar.value=total(unit);
    side.querySelector('#status').textContent=`${bar.value} of ${count} answered`;
    [...numbers.children].forEach((button,index)=>{
      const done=answered(work,index+1);
      button.classList.toggle('done',done);
      button.setAttribute('aria-label',`Question ${index+1}${done?', answered':''}`);
    });
    side.querySelector('#jump').disabled=bar.value===count;
  }
  side.querySelector('#jump').onclick=()=>go(prompts.find((p,i)=>!answered(work,i+1)).parentElement);
  function field(host,key,label,change) {
    const area=document.createElement('textarea');
    area.placeholder=label;
    area.setAttribute('aria-label',label);
    area.value=work[key] || '';
    area.oninput=()=>{ work[key]=area.value;change(); };
    host.append(area);
  }
  const intro=document.createElement('section');
  prompts[0].before(intro);
  field(intro,'notes','Guided attempt & notes',save);
  if(!check) intro.insertAdjacentHTML('beforeend',`<details><summary>Hints & guided answer</summary>${answers[0].replace(/<h1>.*?<\/h1>/,'')}</details>`);
  const review=side.querySelector('#review');
  if(check) {
    review.innerHTML='<p>After checking your work, record your score.</p><label>Points out of 20 <select><option value="">Not scored</option></select></label><p role="status"></p>';
    const select=review.querySelector('select');
    for(let i=0;i<=20;i++) select.add(new Option(i,i));
    select.value=work.score || '';
    function showScore() {
      review.querySelector('[role=status]').textContent=select.value===''?'':id.endsWith('00')?'Use the review codes to choose a starting lesson.':
        Number(select.value)>=16?'Ready to advance.':id.endsWith('A')?'Review missed skills, then try form B.':'Revisit the prerequisite with an adult.';
    }
    select.onchange=()=>{ work.score=select.value; save(); showScore(); };
    showScore();
    if(id.endsWith('A')) review.insertAdjacentHTML('beforeend',`<a href="#${id.slice(0,-1)}B">Open retry form →</a>`);
    article.insertAdjacentHTML('beforeend',`<details><summary>Scoring directions</summary>${answers[0]}</details>`);
  }
  prompts.forEach((p,index)=>{
    const n=index+1;
    const task=document.createElement('section');
    task.className='task';
    p.before(task);
    task.append(p);
    if(task.nextElementSibling?.matches('table,.sheet,pre,svg')) task.append(task.nextElementSibling);
    const nav=document.createElement('button');
    nav.textContent=n;
    nav.onclick=()=>go(task);
    numbers.append(nav);
    const controls=document.createElement('div');
    controls.className='controls';
    const solution=document.createElement('div');
    solution.className='solution';
    solution.hidden=true;
    solution.setAttribute('role','status');
    const reveal=document.createElement('button');
    const choice=category==='R' && n<=4;
    const caption=choice?'Check answer':'Compare with solution';
    reveal.textContent=caption;
    reveal.className='primary';
    function change() {
      solution.hidden=true;
      reveal.textContent=caption;
      save();
      refresh();
    }
    if(choice) {
      const [stem,...options]=p.textContent.split(/\s+[ABCD]\)\s+/);
      if(options.length!==4) throw Error(`Invalid answer choices in ${id} question ${n}`);
      p.textContent=stem;
      options.forEach((text,i)=>{
        const label=document.createElement('label');
        label.className='choice';
        const radio=document.createElement('input');
        radio.type='radio';
        radio.name=`q${n}`;
        radio.value='ABCD'[i];
        radio.checked=work[n]===radio.value;
        radio.onchange=()=>{work[n]=radio.value;change();};
        label.append(radio,`${radio.value}. ${text}`);
        task.append(label);
      });
    } else {
      field(task,n,`Q${n} · Write your answer or show your thinking`,change);
      const sketch=document.createElement('button');
      sketch.textContent='Sketch on grid';
      sketch.onclick=()=>{
        const pad=document.createElement('div');
        pad.className='pad blank';
        task.append(pad);
        drawing(pad,work,`draw${n}`,change);
        sketch.remove();
      };
      controls.append(sketch);
      if(work[`draw${n}`]) sketch.click();
      task.querySelectorAll('svg').forEach((svg,i)=>{
        const pad=document.createElement('span');
        pad.className='pad';
        pad.style.display='block';
        svg.before(pad);
        pad.append(svg);
        drawing(pad,work,i?`figure${n}-${i}`:`figure${n}`,change);
      });
    }
    reveal.onclick=()=>{
      if(!solution.hidden) {
        solution.hidden=true;
        reveal.textContent=caption;
        return;
      }
      if(choice && !work[n]) solution.textContent='Choose an answer first.';
      else {
        const key=answers[n];
        const correct=choice && key.match(/<\/strong> ([ABCD])\./)[1]===work[n];
        solution.innerHTML=(choice?`<b>${correct?'Correct!':'Not quite. Read the explanation and try again.'}</b>`:'')+key;
      }
      solution.hidden=false;
      reveal.textContent='Hide explanation';
    };
    controls.prepend(reveal);
    const consult=document.createElement('button');
    consult.textContent=category==='R' || category==='CR'?'Reread text':'View reference';
    consult.onclick=()=>reference.showModal();
    controls.append(consult);
    task.append(controls,solution);
  });
  const next=library[`${category}${String(Number(id.slice(1))+1).padStart(2,'0')}`];
  if(next && !check) article.insertAdjacentHTML('beforeend',`<a href="#${next.id}">Next: ${next.title} →</a>`);
  refresh();
}
function render() {
  const id=location.hash.slice(1);
  if(Object.hasOwn(library,id)) lesson(library[id]);
  else home();
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',render);
render();
