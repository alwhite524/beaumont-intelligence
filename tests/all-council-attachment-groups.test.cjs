const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const viewer = fs.readFileSync('docs/documents/viewer.js', 'utf8');
class Element {
  constructor(tag) { this.tag=tag; this.children=[]; this.style={}; this.dataset={}; this.attrs={}; this.events={}; }
  append(...children) { this.children.push(...children); }
  appendChild(child) { this.append(child); return child; }
  replaceChildren(...children) { this.children=children; }
  setAttribute(key,value) { this.attrs[key]=value; }
  addEventListener(key,handler) { this.events[key]=handler; }
  querySelectorAll(tag) { return this.children.flatMap(c=>[...(c.tag===tag?[c]:[]),...c.querySelectorAll(tag)]); }
  querySelector(tag) { return this.querySelectorAll(tag)[0]; }
  scrollIntoView() {}
  click() { this.clicked=true; this.events.click?.({preventDefault(){}}); }
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('August 17 item 8 switches its actual packet documents and returns to the same item',async()=>{
  const html=fs.readFileSync('docs/briefings/2021-08-17-sources.html','utf8');
  const rowHtml=html.split('id="item-8"')[1].split('</details>')[0];
  const buttons=[...rowHtml.matchAll(/<button\b([^>]*data-document="[^"]+"[^>]*)>/g)].map(m=>{
    const attr=name=>new RegExp('\\b'+name+'="([^"]*)"').exec(m[1])?.[1];
    return {dataset:{document:attr('data-document').replaceAll('&amp;','&'),title:attr('data-title'),endPage:attr('data-end-page')},hasAttribute:()=>false,closest:()=>null};
  });
  assert.equal(buttons.length,14);
  const row={id:'item-8',querySelectorAll:()=>buttons};
  const parent={location:{pathname:'/briefings/2021-08-17-sources.html'},document:{querySelectorAll:()=>[row]}};
  const location=new URL('https://beaumontintelligence.com/documents/viewer.html');
  const back='https://beaumontintelligence.com/briefings/2021-08-17-sources.html#item-8';
  location.searchParams.set('url',buttons[0].dataset.document);location.searchParams.set('title',buttons[0].dataset.title);location.searchParams.set('returnUrl',back);
  const elements=new Map(),opened=[];
  const document={querySelector(key){if(!elements.has(key))elements.set(key,new Element('div'));return elements.get(key)},createElement:tag=>new Element(tag),addEventListener(){},head:{append(){throw Error('Unexpected catalog load')}}};
  const window={location,parent,addEventListener(){},history:{pushState(_s,_t,url){this.lastUrl=url}},BIPdfReader:{clear(){},open(_el,url,title,options){opened.push({url,title,options})}}};
  vm.runInNewContext(viewer,{document,window,URL,URLSearchParams,MutationObserver:class{observe(){}}});await tick();
  const footer=document.querySelector('#viewer-attachments');
  assert.deepEqual(footer.querySelectorAll('a').map(x=>x.textContent),buttons.slice(1).map(x=>x.dataset.title));
  assert.equal(opened.at(-1).options.startPage,218);assert.equal(opened.at(-1).options.endPage,222);
  const next=buttons.find(button=>button.dataset.title.startsWith('Proof of publication'));footer.events.click({target:{closest:selector=>selector==='[data-switch-url]'?{dataset:{switchUrl:next.dataset.document,documentTitle:next.dataset.title}}:null},preventDefault(){}});await tick();
  assert.equal(opened.at(-1).title,next.dataset.title);assert.equal(opened.at(-1).options.startPage,1279);assert.equal(opened.at(-1).options.endPage,1279);
  assert.equal(window.history.lastUrl.searchParams.get('returnUrl'),back);
  assert.equal(document.querySelector('#viewer-back-link').href,back);
});
const files=fs.readdirSync('docs/briefings').filter(name=>/^\d{4}-\d{2}-\d{2}-sources\.js$/.test(name)).sort();
for(const file of files) test(`${file}: every catalog document stays in its item`,async()=>{
  const date=file.slice(0,10),source=fs.readFileSync('docs/briefings/'+file,'utf8');
  const initial={window:{}};vm.runInNewContext(source,initial);
  const catalog=Object.entries(initial.window).filter(([key,value])=>/^BI_/.test(key)&&Array.isArray(value)).flatMap(([,value])=>Array.from(value));
  if (!catalog.length) return; // Some agendas have no collected documents.
  const docUrl=x=>x.archiveUrl||x.officialUrl;
  const first=catalog[0],agenda=`https://beaumontintelligence.com/briefings/${date}-sources.html#item-example`;
  const location=new URL('https://beaumontintelligence.com/documents/viewer.html');
  location.searchParams.set('url',docUrl(first));location.searchParams.set('title',first.title);location.searchParams.set('agendaDate',date);location.searchParams.set('returnUrl',agenda);
  const elements=new Map(),opened=[];let context;
  const document={querySelector(key){if(!elements.has(key))elements.set(key,new Element('div'));return elements.get(key)},createElement:tag=>new Element(tag),addEventListener(){},head:{append(script){assert.equal(script.src,`../briefings/${file}`);vm.runInContext(source,context);script.onload()}}};
  const footer=document.querySelector('#viewer-attachments');
  context=vm.createContext({document,URL,URLSearchParams,window:{location,addEventListener(){},history:{pushState(_s,_t,url){this.lastUrl=url}},BIPdfReader:{clear(el){el.replaceChildren()},open(_el,url,title,options){opened.push({url,title,options})}}},MutationObserver:class{observe(){} }});
  vm.runInContext(viewer,context);await tick();
  for(const [index,selected] of catalog.entries()){
    const url=docUrl(selected);
    if(index){const fake={dataset:{switchUrl:url,documentTitle:selected.title}};footer.events.click({target:{closest:selector=>selector==='[data-switch-url]'?fake:null},preventDefault(){}});await tick();assert.equal(context.window.history.lastUrl.searchParams.get('url'),url);}
    const matches=catalog.filter(x=>docUrl(x)===url);const keys=new Set(matches.map(x=>`${x.section||''}\0${x.item||''}`));
    const expected=keys.size===1?catalog.filter(x=>x.item===selected.item&&(x.section||'')===(selected.section||'')&&docUrl(x)!==url).map(x=>x.title):[];
    assert.deepEqual(footer.querySelectorAll('a').map(x=>x.textContent),expected,`${file}: ${selected.item} ${selected.title}`);
    assert.equal(opened.at(-1)?.title,selected.title);
  }
  assert.equal(document.querySelector('#viewer-back-link').href,agenda);
});

test('both back controls close an embedded agenda dialog',()=>{
  const elements=new Map(),host={style:{},children:[],closed:0,addEventListener(){},close(){this.closed++}};
  const frame={style:{},closest:()=>host};host.children=[frame];
  const document={querySelector(key){if(!elements.has(key))elements.set(key,new Element('div'));return elements.get(key)},createElement:tag=>new Element(tag),addEventListener(){},head:{append(){}}};
  const location=new URL('https://beaumontintelligence.com/documents/viewer.html');
  vm.runInNewContext(viewer,{document,URL,URLSearchParams,window:{location,frameElement:frame,addEventListener(){},BIPdfReader:{clear(){},open(){}}},MutationObserver:class{observe(){}},documentLibrary:[]});
  document.querySelector('#pdf-back').events.click();assert.equal(host.closed,1);
  let prevented=false;document.querySelector('#viewer-back-link').events.click({preventDefault(){prevented=true}});assert.equal(host.closed,2);assert.ok(prevented);
});

test('ambiguous shared catalog URL does not expose another item’s documents',async()=>{
  const shared='https://documents.beaumontintelligence.com/official-documents/2024-01-01/shared.pdf';
  const records=[{item:'A.1',section:'Action',title:'Shared A',archiveUrl:shared},{item:'B.1',section:'Action',title:'Shared B',archiveUrl:shared},{item:'A.1',section:'Action',title:'A only',archiveUrl:'https://documents.beaumontintelligence.com/official-documents/2024-01-01/a.pdf'}];
  const elements=new Map(),location=new URL('https://beaumontintelligence.com/documents/viewer.html');location.searchParams.set('url',shared);location.searchParams.set('agendaDate','2024-01-01');location.searchParams.set('returnUrl','https://beaumontintelligence.com/briefings/2024-01-01-sources.html');
  let context;const document={querySelector(key){if(!elements.has(key))elements.set(key,new Element('div'));return elements.get(key)},createElement:tag=>new Element(tag),addEventListener(){},head:{append(script){context.window.BI_TEST_SOURCES=records;script.onload()}}};
  context=vm.createContext({document,URL,URLSearchParams,window:{location,addEventListener(){},BIPdfReader:{clear(){},open(){}}},MutationObserver:class{observe(){}}});vm.runInContext(viewer,context);await tick();
  assert.equal(document.querySelector('#viewer-attachments').querySelectorAll('a').length,0);
  document.querySelector('#pdf-back').events.click();assert.equal(document.querySelector('#viewer-back-link').clicked,true);
});

for(const date of ['2022-05-19','2022-10-25']) test(`${date} workshop returns to its opened item`,()=>{
  const html=fs.readFileSync(`docs/briefings/${date}-sources.html`,'utf8');
  const script=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),match=>match[1]).find(text=>text.includes('initialItem'));
  assert.ok(script);
  const row={id:'item-c.1',open:false,matches:selector=>selector==='.agenda-record'};
  const button={dataset:{document:'https://pub-beaumont.escribemeetings.com/FileStream.ashx?DocumentId=361#page=3',title:'Staff report'},closest:()=>row,addEventListener(_event,handler){this.handler=handler}};
  const dialog=new Element('dialog');dialog.showModal=function(){this.open=true};const frame=new Element('iframe'),search=new Element('input');
  const document={getElementById(id){return id===row.id?row:id==='viewer-dialog'?dialog:id==='viewer-frame'?frame:id==='agenda-search'?search:null},querySelectorAll(selector){return selector==='[data-document]'?[button]:[]}};
  const location=new URL(`https://beaumontintelligence.com/briefings/${date}-sources.html#${row.id}`);
  vm.runInNewContext(script,{document,location,URL,URLSearchParams});assert.ok(row.open);
  button.handler();assert.ok(dialog.open);const viewerUrl=new URL(frame.src,location.href);assert.equal(new URL(viewerUrl.searchParams.get('returnUrl')).hash,'#'+row.id);
});

test('archived agenda reopens the item specified by its return URL',()=>{
  const row={open:false,matches:selector=>selector==='.agenda-record'};
  const elements={'#viewer-dialog':{},'#viewer-frame':{},'#viewer-title':{}};
  const document={querySelector:selector=>elements[selector]||null,getElementById:id=>id==='item-h-1'?row:null,addEventListener(){}};
  vm.runInNewContext(fs.readFileSync('docs/briefings/archived-agenda.js','utf8'),{document,location:new URL('https://example.test/briefings/2023-01-17-sources.html#item-h-1'),URL});
  assert.equal(row.open,true);
});

test('library records without an item identity do not group unrelated documents',()=>{
  const records=[{id:'a',title:'A',pdf:'https://documents.beaumontintelligence.com/a.pdf'}, {id:'b',title:'B',pdf:'https://documents.beaumontintelligence.com/b.pdf'}];
  const elements=new Map(),document={querySelector(key){if(!elements.has(key))elements.set(key,new Element('div'));return elements.get(key)},createElement:tag=>new Element(tag),addEventListener(){},head:{append(){}}};
  const location=new URL('https://beaumontintelligence.com/documents/viewer.html?id=a');
  vm.runInNewContext(viewer,{document,documentLibrary:records,URL,URLSearchParams,window:{location,addEventListener(){},BIPdfReader:{clear(){},open(){}}},MutationObserver:class{observe(){}}});
  assert.equal(document.querySelector('#viewer-attachments').querySelectorAll('a').length,0);
  assert.doesNotMatch(document.querySelector('#attachments').innerHTML, /data-document-card-id="b"/);
});
