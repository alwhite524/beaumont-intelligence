const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('December model adds timestamped buttons after documents and omits unavailable timestamps',async()=>{
 const meeting=JSON.parse(fs.readFileSync('docs/briefings/agenda-video-times.json','utf8'))['2026-12-15'];
 function row(number){const children=[{kind:'document'},{kind:'document'}],body={append(x){children.push(x)}};return {children,querySelector(s){if(s==='summary')return {querySelector(){return {textContent:number}}};if(s==='.agenda-video-time, .agenda-video-note')return children.find(x=>x.className==='agenda-video-time'||x.className?.includes('agenda-video-note'));if(s==='.agenda-body, .agenda-document-list, .agenda-documents')return body;return null}}}
 const a=row('J.1'),b=row('G.1'),c=row('I.3'),rows=[a,b,c];let results={hasAttribute:n=>n==='data-video-buttons',querySelectorAll:()=>rows};let observer;
 const document={currentScript:{src:'https://example.com/briefings/agenda-video-times.js'},querySelector:()=>results,createElement(tag){return {tag,children:[],attrs:{},append(...v){this.children.push(...v)},setAttribute(k,v){this.attrs[k]=v}}}};
 const ctx={document,location:{pathname:'/briefings/2026-12-15-sources.html'},URL,fetch:async()=>({ok:true,json:async()=>({'2026-12-15':meeting})}),MutationObserver:class{constructor(f){observer=f}observe(){}}};
 vm.runInNewContext(fs.readFileSync('docs/briefings/agenda-video-times.js','utf8'),ctx);await new Promise(resolve=>setImmediate(resolve));
 for(const [r,seconds] of [[a,7411],[b,4960]]){assert.equal(r.children.length,3);const line=r.children[2],link=line.children[0];assert.equal(link.textContent,'Watch discussion');assert.equal(link.className,'btn small');assert.equal(new URL(link.href).searchParams.get('t'),seconds+'s');assert.equal(link.target,'_blank')}
 assert.match(b.children[2].children[0].attrs['aria-label'],/consent vote/);assert.match(b.children[2].children[1],/consent vote/);assert.equal(c.children[2].className,'source-note agenda-video-note');observer();assert.equal(a.children.length,3);
 const html=fs.readFileSync('docs/briefings/2026-12-15-sources.html','utf8');assert.match(html,/id="source-results" data-video-buttons/);
});
