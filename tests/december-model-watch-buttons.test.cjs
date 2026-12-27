const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('agenda controls preserve timestamps, item scope, and document order',async()=>{
 const meeting=JSON.parse(fs.readFileSync('docs/briefings/agenda-video-times.json','utf8'))['2026-12-15'];
 function element(tag){return {tag,children:[],attrs:{},append(...v){this.children.push(...v)},setAttribute(k,v){this.attrs[k]=v}}}
 function row(number,links=[]){const children=[{kind:'document'},{kind:'document'}],body={append(x){children.push(x)}};return {children,textContent:'',querySelector(s){if(s==='summary')return {querySelector(){return {textContent:number}}};if(s==='.agenda-watch-links')return children.find(x=>x.className==='agenda-watch-links');if(s==='.agenda-video-note')return children.find(x=>x.className?.includes('agenda-video-note'));if(s==='.agenda-body, .agenda-document-list, .agenda-documents')return body;return null},querySelectorAll(){return links}}}
 const legacy={href:'https://www.youtube.com/watch?v=abc&t=123s',textContent:'Watch at 2:03',getAttribute(){return null},parentElement:{tagName:'P',textContent:'Watch at 2:03',remove(){legacy.removed=true}}};
 const a=row('J.1'),b=row('G.1'),c=row('I.3'),d=row('X.1',[legacy]),rows=[a,b,c,d];let observer,root={querySelectorAll:()=>rows};
 const document={currentScript:{src:'https://example.com/briefings/agenda-video-times.js'},querySelector:()=>root,createElement:element};
 const ctx={document,location:{pathname:'/briefings/2026-12-15-sources.html',href:'https://example.com/'},URL,fetch:async()=>({ok:true,json:async()=>({'2026-12-15':meeting})}),MutationObserver:class{constructor(f){observer=f}observe(){}}};
 vm.runInNewContext(fs.readFileSync('docs/briefings/agenda-video-times.js','utf8'),ctx);await new Promise(resolve=>setImmediate(resolve));
 for(const [r,seconds] of [[a,7411],[b,4960],[d,123]]){assert.equal(r.children.length,3);let link=r.children[2].children[0].children[0];assert.equal(link.textContent,'Watch discussion');assert.equal(link.className,'btn small');assert.equal(new URL(link.href).searchParams.get('t'),seconds+'s');assert.equal(link.target,'_blank')}
 assert.match(b.children[2].children[0].children[0].attrs['aria-label'],/consent vote/);assert.match(b.children[2].children[0].children[1],/consent vote/);assert.equal(c.children[2].className,'source-note agenda-video-note');assert.ok(legacy.removed);observer();assert.equal(a.children.length,3);
 const html=fs.readFileSync('docs/briefings/2026-12-15-sources.html','utf8');assert.match(html,/agenda-video-times\.js\?v=20261227-watch-all/);
});

test('all dated interactive agendas load the shared discussion controls',()=>{for(const f of fs.readdirSync('docs/briefings').filter(x=>/^\d{4}-\d{2}-\d{2}(?:-workshop)?-sources\.html$/.test(x))){const h=fs.readFileSync('docs/briefings/'+f,'utf8');assert.equal((h.match(/agenda-video-times\.js\?v=20261227-watch-all/g)||[]).length,1,f)}});
