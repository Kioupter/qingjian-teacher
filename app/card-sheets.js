/* 青笺 v2.3 · 本地答题卡。文件、原图和未确认候选只在当前视图的内存中。 */
var CardSheets=(function(){
'use strict';
const fail=s=>{throw Error(s)};
const key=r=>r.hash+':'+r.page;
const info=(p,cid)=>markOf(p.id,cid)?.cards;
function template(){
 return {turn:0,digits:9,zones:[
  {kind:'id',page:1,box:[.06,.12,.18,.30]},
  {kind:'answer',page:1,box:[.055,.54,.128,.365],from:53,to:62,cols:1},
  {kind:'answer',page:1,box:[.205,.54,.128,.365],from:63,to:72,cols:1},
  {kind:'answer',page:1,box:[.355,.54,.128,.3285],from:73,to:81,cols:1},
  {kind:'essay',page:1,box:[.525,.15,.43,.75]}
 ]};
}
function validBox(b){
 return Array.isArray(b)&&b.length===4&&b.every(x=>Number.isFinite(x)&&x>=0)&&
  b[2]>=.002&&b[3]>=.002&&b[0]+b[2]<=1.00001&&b[1]+b[3]<=1.00001;
}
function check(t){
 if(![0,90,180,270].includes(t?.turn)||!Number.isInteger(t.digits)||t.digits<1||t.digits>16||
  !Array.isArray(t.zones)||t.zones[0]?.kind!=='id'||!t.zones.some(z=>z.kind==='essay'))fail('请重新校正答题卡模板。');
 for(const z of t.zones){
  if(!validBox(z.box)||!Number.isInteger(z.page)||z.page<1)fail('请检查分区的页码和范围。');
  if(z.kind==='answer'&&(![z.from,z.to,z.cols].every(Number.isInteger)||z.from<1||z.to<z.from||
   z.to>999||z.cols<1||z.cols>z.to-z.from+1))fail('请检查题号区间、列数。');
 }
 return t;
}
function region(t,n){
 const z=t.zones.slice().reverse().find(z=>n==='essay'?z.kind==='essay':z.kind==='answer'&&n>=z.from&&n<=z.to);
 if(!z)return null;
 const [x,y,w,h]=z.box,cols=z.cols||1,rows=z.cols?Math.ceil((z.to-z.from+1)/cols):1;
 const k=z.cols?n-z.from:0;
 return {page:z.page,box:[x+k%cols*w/cols,y+Math.floor(k/cols)*h/rows,w/cols,h/rows]};
}
// 从同一个原文件恢复已确认页时比对文件内容和真实页码，不依赖文件名或排列顺序。
async function open(files){
 if(!files.length)fail('请选择整班 PDF、个人 PDF 或答题卡照片。');
 const books=new Map();
 for(const f of files){
  const kind=fileKind(f);
  if(!['pdf','img'].includes(kind))fail('答题卡仅支持扫描 PDF 或照片。');
  const bytes=await readU8(f);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(books.has(hash))fail('选择了内容相同的文件，请保留一份。');
  const pdf=kind==='pdf'?PDF.open(bytes,{forCards:true}):null;
  if(pdf&&(pdf.enc||!pdf.pages.length))fail('无法读取此 PDF，请另存为未加密的逐页扫描件。');
  const count=pdf?pdf.pages.length:1;
  books.set(hash,{hash,f,pdf,refs:Array.from({length:count},(_,i)=>({hash,page:i+1}))});
 }
 return books;
}
function arrange(books,mode,count){
 const out=[],items=[...books.values()];
 const group=(refs,n)=>{
  for(let i=0;i<refs.length;i+=n){
   const part=refs.slice(i,i+n);
   out.push({refs:part,short:part.length!==n,sid:'',manual:false});
  }
 };
 if(mode==='person')items.forEach(b=>group(b.refs,b.refs.length));
 else if(mode==='many'){
  if(!Number.isInteger(count)||count<2||count>999)fail('请填写每人的页数（2 至 999）。');
  if(items.every(b=>!b.pdf))group(items.flatMap(b=>b.refs),count);
  else items.forEach(b=>group(b.refs,count));
 }else items.forEach(b=>group(b.refs,1));
 return out;
}
async function canvas(books,ref,turn=0){
 const book=ref&&books.get(ref.hash);
 if(!book)fail('请在「页级核对」重新选择相同的原文件，再查看这一页。');
 const {pdf,f}=book,pg=pdf?.pages[ref.page-1];
 if(pdf&&(!pg?.img||pg.cardImages!==1))fail('第 '+ref.page+' 页缺少单张完整扫描图，请将该页转为清晰的整页照片。');
 const url=pdf?await PDF.pageImage(pdf,pg,3000):await shrinkImage(f,3000,.94);
 const img=new Image();img.src=url;await img.decode();
 const c=document.createElement('canvas'),{naturalWidth:w,naturalHeight:h}=img;
 c.width=turn%180?h:w;c.height=turn%180?w:h;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.translate(c.width/2,c.height/2);ctx.rotate(turn*Math.PI/180);
 ctx.drawImage(img,-w/2,-h/2);ctx.resetTransform();
 return c;
}
function crop(c,box,max=1600){
 if(!validBox(box))fail('裁切范围无效，请重新校正。');
 const [x,y,w,h]=box.map((n,i)=>n*(i%2?c.height:c.width));
 const scale=Math.min(1,max/Math.max(w,h)),out=document.createElement('canvas');
 out.width=Math.max(1,Math.round(w*scale));out.height=Math.max(1,Math.round(h*scale));
 out.getContext('2d').drawImage(c,x,y,w,h,0,0,out.width,out.height);
 return out.toDataURL('image/jpeg',.94);
}
// 校正框恰好包住整张填涂网格。每列 0–9，只接受一个明显深于其余格的填涂。
function readCode(c,t){
 const [x,y,w,h]=t.zones[0].box.map((n,i)=>Math.round(n*(i%2?c.height:c.width)));
 const cw=w/t.digits,ch=h/10;
 if(cw<5||ch<5)fail('填涂格过小，请核对区域或换用清晰扫描件。');
 const px=c.getContext('2d').getImageData(x,y,w,h).data;
 let code='';
 for(let j=0;j<t.digits;j++){
  const ink=[];
  for(let i=0;i<10;i++){
   let total=0,n=0;
   for(let v=Math.floor((i+.29)*ch);v<(i+.71)*ch;v++)
    for(let u=Math.floor((j+.29)*cw);u<(j+.71)*cw;u++){
     const at=(v*w+u)*4;
     total+=255-(px[at]+2*px[at+1]+px[at+2])/4;n++;
    }
   ink.push({digit:i,level:total/n});
  }
  ink.sort((a,b)=>b.level-a.level);
  const [first,second]=ink;
  code+=first.level>=96&&first.level-second.level>=55&&second.level<115?String(first.digit):'?';
 }
 return code;
}
function match(s,g){
 const {p,cid}=s,rows=Assessment.marked(p,cid),list=studentsOf(cid);
 const code=g.code||'',valid=/^\d+$/.test(code);
 const exact=list.filter(st=>valid&&rows[st.id]?.school?.card===code);
 const near=list.filter(st=>{
  const card=rows[st.id]?.school?.card;
  return card&&card.length===code.length&&[...code].filter((c,i)=>card[i]!==c).length===1;
 });
 g.suggest=near.length===1&&!exact.length?near[0].id:'';
 const names=new Set(g.refs.map(r=>s.books.get(r.hash)).filter(b=>b.refs.length===1||s.mode==='person')
  .map(b=>Corrections.matchFile(cid,b.f.name)).filter(Boolean));
 const fileSid=names.size===1?[...names][0]:'';
 g.sid='';g.reason='';
 if(g.mixed)g.reason='同组卡号冲突';
 else if(g.short)g.reason='末组页数不足';
 else if(names.size>1||fileSid&&exact.length&&fileSid!==exact[0].id)g.reason='文件名与归属冲突';
 else if(exact.length>1)g.reason='卡号重复';
 else if(exact.length===1){g.sid=exact[0].id;g.reason='卡号一致'}
 else if(fileSid&&/^\?+$/.test(code)){g.sid=fileSid;g.reason='文件名匹配，请核对'}
 else if(g.suggest)g.reason='卡号差一位';
 else g.reason=valid?'无对应卡号':'填涂不清';
}
function resolve(s){
 const people=info(s.p,s.cid)?.people||{},owners=new Map(),seen=new Map();
 for(const [sid,v] of Object.entries(people))for(const ref of v.refs||[])owners.set(key(ref),sid);
 for(const g of s.groups){
  g.saved='';g.block='';
  const ids=g.refs.map(r=>owners.get(key(r)));
  if(ids.some(Boolean)){
   const id=ids[0];
   if(id&&people[id].refs.length===ids.length&&g.refs.every((r,i)=>key(r)===key(people[id].refs[i])))g.saved=id;
   else g.block='与已确认页重叠，请检查分组';
  }
  if(g.saved||g.block||!g.sid)continue;
  if(people[g.sid])g.block='该生已有答题卡';
  if(seen.has(g.sid))g.block=seen.get(g.sid).block='重复归属';
  seen.set(g.sid,g);
 }
 const ready=s.groups.filter(g=>!g.saved&&!g.block&&g.sid&&g.done&&!g.error);
 return {ready,saved:s.groups.filter(g=>g.saved).length,pending:s.groups.filter(g=>!g.saved&&!ready.includes(g)).length};
}
function current(s){
 if(!s||s.owner!==S||curCls()?.id!==s.cid||paperById(s.p.id)!==s.p)fail('工作区已变更，请重新选择试卷。');
}
function confirmGroups(s){
 current(s);check(s.layout);
 if(s.groups.some(g=>!g.done&&!g.saved))fail('请先继续读完本批页面，排除后续重号。');
 const {ready}=resolve(s);
 if(!ready.length)fail('没有可以确认的新归属。');
 const ids=new Set(studentsOf(s.cid).map(v=>v.id));
 if(ready.some(g=>!ids.has(g.sid)))fail('名单已有变化，请重新核对。');
 Assessment.commit(()=>{
  if(!s.p.cids.includes(s.cid))s.p.cids.push(s.cid);
  const m=ensureMark(s.p.id,s.cid),cards=m.cards??={people:{}};
  cards.layout=deepClone(s.layout);cards.mode=s.mode;cards.count=s.count;
  for(const g of ready)cards.people[g.sid]={refs:deepClone(g.refs),layout:deepClone(s.layout),at:Date.now(),
   method:g.manual?'manual':g.reason==='卡号一致'?'card':'name',reads:{}};
 });
 return ready.length;
}
function unlink(s,sid){
 current(s);
 const record=info(s.p,s.cid)?.people[sid];
 if(!record)fail('这份记录已经移除。');
 if(Object.keys(record.reads).length||record.writing)fail('已有原答或旁批记录，请先核对证据，不可直接改派。');
 Assessment.commit(()=>{delete info(s.p,s.cid).people[sid]});
 s.essay?.edits.delete(sid);
 if(s.answers)for(const id of s.answers.drafts.keys())if(id.startsWith(sid+'#'))s.answers.drafts.delete(id);
}
function updateLayout(s){
 current(s);check(s.layout);resolve(s);
 const cards=info(s.p,s.cid),ids=s.groups.map(g=>g.saved).filter(Boolean);
 if(!ids.length)fail('当前文件还没有确认的页。');
 if(ids.some(id=>s.layout.zones.some(z=>!cards.people[id].refs[z.page-1])))fail('有学生缺少分区所需页面，请调整页码。');
 Assessment.commit(()=>{
  cards.layout=deepClone(s.layout);
  for(const sid of ids){
   const r=cards.people[sid];r.layout=deepClone(s.layout);r.at=Date.now();
  }
 });
}
// 备份只恢复可追溯到已确认原页的裁区。没有原件时仍能查看历史文字。
function restore(saved){
 if(!saved?.people||typeof saved.people!=='object')return;
 const result={mode:saved.mode,count:saved.count,people:{}};
 try{result.layout=check(saved.layout)}catch(_){result.layout=template()}
 for(const [sid,v] of Object.entries(saved.people)){
  if(!/^[\w:-]+$/.test(sid)||!Array.isArray(v?.refs)||!v.refs.length||
    !v.refs.every(r=>/^[a-f0-9]{64}$/.test(r?.hash)&&Number.isInteger(r.page)&&r.page>0))continue;
  try{check(v.layout)}catch(_){continue}
  const r={refs:v.refs,layout:v.layout,at:v.at,method:v.method,reads:{}};
  const valid=o=>o?.ref&&v.refs[o.page-1]&&key(o.ref)===key(v.refs[o.page-1])&&
   validBox(o.box)&&[0,90,180,270].includes(o.turn);
  for(const [i,note] of Object.entries(v.reads||{})){
   if(/^\d+$/.test(i)&&valid(note)&&['written','unclear','blank','covered','later'].includes(note.status))r.reads[i]=note;
  }
  for(const k of ['draft','confirmed']){
   const note=v.writing?.[k];
   if(!valid(note?.origin))continue;
   (r.writing??={})[k]=note;
  }
  result.people[sid]=r;
 }
 return result;
}
return {key,info,template,validBox,check,region,open,arrange,canvas,crop,readCode,match,resolve,current,confirmGroups,unlink,updateLayout,restore};
})();
