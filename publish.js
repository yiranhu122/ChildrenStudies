import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { marked } from 'marked';
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';

const read = file => readFileSync(file, 'utf8');
const website = process.argv[2]==='--web';
const selected = website ? [] : process.argv.slice(2);
const library = {};
const printed = new Set();
const browser = website ? null : await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
const page = await browser?.newPage({viewport:{width:662,height:928}});
mkdirSync('dist', {recursive:true});
function grid(axes) {
  let lines = '';
  for(let i=0; i<=10; i++) {
    const d = i*22;
    lines += `<path stroke="#738391" fill="none" d="M0 ${d}H220 M${d} 0V220"/>`;
    if(axes) lines += `<text x="${d}" y="237">${i}</text><text x="-14" y="${225-d}">${i}</text>`;
  }
  return `<svg width="266" height="262" viewBox="-26 -14 266 262" font-size="13" text-anchor="middle">${lines}</svg>`;
}
function mathForms(folder) {
  const forms = new Map();
  for(const section of read(`${folder}/math.md`).trim().split(/(?=^# CM)/m)) {
    const [heading,...rows] = section.trim().split(/\r?\n/);
    const [,code,topic] = heading.match(/^# (CM\d\d) \| (.+)$/);
    const questions = rows.filter(line=>line.startsWith('| M')).map(line=>line.split('|').slice(1,-1).map(s=>s.trim()));
    const versions = code==='CM00' ? [''] : ['A','B'];
    for(const [index,suffix] of versions.entries()) {
      const id = code+suffix;
      const prompts = questions.map(([lesson,...variants],i)=>{
        const points = i<6?1:i<10?2:3;
        if(!variants[index]) throw Error(`${id} missing variant at ${i+1}`);
        return `**Q${String(i+1).padStart(2,'0')}.** (${points} pt) ${variants[index]}${folder==='guides'?` **Review: ${lesson}.**`:''}`;
      });
      const directions = folder==='guides' ?
        'Award one point per correct step, up to the marked value. For two points look for method and result; for three, model or setup, calculation and justified conclusion. Accept equivalent forms and other valid reasoning.' :
        'Score: ____ / 20. Work on your own. Show the steps on every question worth more than one point. For example, to find the cost of 3 pens at $2 each, write 3 × $2 = $6.';
      forms.set(id,[`# ${id} | ${topic}`,directions,...prompts].join('\n\n'));
    }
  }
  return forms;
}
async function book(folder, prefix, title, total, count) {
  const guide = folder==='guides' && prefix!=='A';
  if(selected.length && !selected.some(id=>id.startsWith(prefix))) return;
  const forms = prefix==='CM'?mathForms(folder):null;
  let ids = forms?[...forms.keys()]:readdirSync(folder).filter(f=>f.startsWith(prefix) && f.endsWith('.md')).map(f=>f.slice(0,-3)).sort();
  if(selected.length) ids = ids.filter(id=>selected.includes(id));
  else if(ids.length!==total) throw Error(`${folder}: expected ${total} ${prefix} files, got ${ids.length}`);
  if(!ids.length) return;
  const chapters = ids.map(id=>{
    const source = forms?forms.get(id):read(`${folder}/${id}.md`);
    if(!source.startsWith(`# ${id}`)) throw Error(`${folder}/${id}: incorrect heading`);
    if(!guide && prefix==='R') {
      const texts = [...source.matchAll(/^## Text ([AB])\b/gm)].map(m=>m[1]).join('');
      const paired = (Number(id.slice(1))-1)%6 >= 4;
      if(texts!==(paired?'AB':'A')) throw Error(`${id}: check passage count`);
    }
    if(!guide && prefix==='M') {
      const sets = source.split(/^## (?:Build|Apply|Reason|Stretch)\b/gm).slice(1);
      const sizes = sets.map(set=>[...set.matchAll(/^\*\*Q\d\d\.\*\*/gm)].length);
      if(sizes.join()!=='6,8,6,4') throw Error(`${id}: check practice set sizes`);
    }
    const questions = [...source.matchAll(/^\*\*Q(\d\d)\.\*\*/gm)];
    if(count && (questions.length!==count || questions.some((m,i)=>Number(m[1])!==i+1))) throw Error(`${folder}/${id}: incorrect question sequence (${questions.length})`);
    const html = marked.parse(source.replace(/^\[(axes|grid)\][ \t]*\r?$/gm,(_,key)=>`<div class="sheet">${grid(key==='axes')}</div>`));
    if(website) {
      if(guide) library[id].solutions = html;
      else library[id] = {id, title:source.split(/\r?\n/)[0].replace(/^# \w+ \| /,''), html, count};
    }
    return `<article id="${id}">${html}</article>`;
  });
  if(website) return;
  const label = title+(guide?' · Solutions':'');
  await page.setContent(`<style>${read('templates/print.css')}</style><body class="${guide?'guide':''}">${chapters.join('')}</body>`);
  await page.evaluate(({guide,label,axes,prefix})=>{
    const toc = document.createElement('article');
    const topics = prefix==='M' ? ['Whole numbers','Multiplication and division','Factors, patterns and expressions','Fraction sense','Fraction operations','Decimals','Measurement and data','Plane geometry','Area and volume','Coordinates and synthesis']
      : prefix==='R' ? ['Clues and evidence','How writers create meaning','Organizing ideas','Perspective and argument','Independent synthesis'] : [];
    toc.innerHTML=`<h1>${label.replaceAll('-',' ')}</h1><p>GRADES 4–5 &nbsp; / &nbsp; ${guide?'Hints, explanations and scoring':prefix==='A'?'Teaching notes and reproducible records':'Name ___________________________'}</p>`;
    let lastTopic;
    for(const chapter of document.querySelectorAll('article')) {
      const topic = topics[Math.floor((Number(chapter.id.slice(1))-1)/6)];
      if(topic && topic!==lastTopic) {
        const heading=document.createElement('h2');
        heading.textContent=topic;
        toc.append(heading);
        lastTopic=topic;
      }
      const a = document.createElement('a');
      a.href='#'+chapter.id;
      a.className='topic';
      a.textContent=chapter.querySelector('h1').textContent;
      toc.append(a);
      if(guide) continue;
      for(const p of chapter.querySelectorAll('p')) {
        const m = p.textContent.match(/^Q(\d\d)\./);
        const guided = topics.length && /^(Guided|Try together|Your turn)/i.test(p.textContent);
        if(!m && !guided) continue;
        const i = m ? Number(m[1]) : 0;
        const rows = guided ? 3 : chapter.id.startsWith('M') ? (i<=6?2:i<=14?3:5)
          : chapter.id.startsWith('R') ? (i<=4?1:i<=10?4:i===11?6:9)
          : chapter.id.startsWith('CM') ? (i<=6?2:i<=10?4:6)
          : chapter.id.startsWith('CR') ? (i<=4?2:i<=8?4:8)
          : 6;
        const box=document.createElement('div');
        box.className='task';
        p.before(box);
        box.append(p);
        if(box.nextElementSibling?.matches('svg,table,.space,.sheet')) {
          box.append(box.nextElementSibling);
          if(box.querySelector('.space,table')) continue;
        }
        if(chapter.id.startsWith('CM10') && [9,11,12].includes(i)) {
          box.insertAdjacentHTML('beforeend',axes);
        }
        box.insertAdjacentHTML('beforeend',`<div class="space" style="--room:${rows*31}px"></div>`);
      }
    }
    for(const space of document.querySelectorAll('.space')) {
      const lines = parseInt(space.style.getPropertyValue('--room'))/31;
      space.innerHTML='<div></div>'.repeat(Math.round(lines));
    }
    document.body.prepend(toc);
  },{guide,label,axes:grid(true),prefix});
  const wide = await page.evaluate(()=>[...document.querySelectorAll('pre,table,svg,p')].filter(e=>e.scrollWidth>662).map(e=>e.textContent.slice(0,50)));
  if(wide.length) throw Error(`${label}: content exceeds page width: ${wide.slice(0,4)}`);
  const name = `${selected.length?'sample-':''}${title}${guide?'-solutions':''}`;
  await page.pdf({path:`dist/${name}.pdf`,format:'Letter',printBackground:true,outline:true,
    margin:{top:'0.68in',bottom:'0.65in',left:'0.8in',right:'0.8in'},displayHeaderFooter:true,
    headerTemplate:`<div style="font:10px Arial;margin:auto">${label} &nbsp; / &nbsp; GRADES 4–5</div>`,
    footerTemplate:'<div style="font:11px Arial;margin:auto"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'});
  execFileSync('python',['index_pdf.py',`dist/${name}.pdf`,String(count),...ids],{stdio:'inherit'});
  for(const id of ids) printed.add(id);
}
try {
  await book('guides','A','Adult-guide',6,0);
  for(const args of [['math','M','Mathematics',60,24],['reading','R','Reading',30,12],
    ['assessments','CM','Math-checks',21,12],['assessments','CR','Reading-checks',11,10],
    ['projects','P','Projects',3,4]]) {
    await book(...args);
    await book('guides',...args.slice(1));
  }
  const missing = selected.filter(id=>!printed.has(id));
  if(missing.length) throw Error(`No matching chapters: ${missing.join(', ')}`);
  if(website) {
    const { writeFileSync } = await import('node:fs');
    const data = JSON.stringify(library).replaceAll('<','\\u003c');
    const html = read('templates/study.html')
      .replace('/* styles */',()=>read('templates/study.css'))
      .replace('/* application */',()=>`const library = ${data};\n${read('templates/study.js')}`);
    writeFileSync('dist/Study.html',html);
    console.log('Study.html:',Object.keys(library).length,'chapters');
  }
} finally { await browser?.close(); }
