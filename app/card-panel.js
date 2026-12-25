/* 青笺 v2.3 · 页级核对、模板校正和答题卡共用工作区。 */
function createCardPanel(host){
'use strict';
const {button,options,student,modal,notice,render}=host,E=esc,C=CardSheets;
const btn=(op,label,kind='light',id='',extra='')=>button('ca-'+op,label,kind,id,extra);
const steps=new Map(),register=(id,label,panel)=>steps.set(id,{label,...panel});
let state;
const people=s=>C.info(s.p,s.cid)?.people||{};
const active=s=>s===state&&s.owner===S&&curCls()?.id===s.cid&&!!$('#caRoot');
const redraw=()=>render(true);
const fail=msg=>{throw Error(msg)};
function report(s,e){
 if(!active(s))return;
 const el=$('#caError');
 if(el){el.hidden=false;el.textContent=String(e.message||e).slice(0,250);el.scrollIntoView({block:'nearest'})}
}
function change(name,fn){
 UI.chg[name]=el=>{
  const s=state;
  if(!active(s)||s.busy)return;
  Promise.resolve().then(()=>{C.current(s);return fn(s,el)}).catch(e=>report(s,e));
 };
}
function reset(){
 if(state){state.abort=true;state.books.clear();state.groups=[]}
 state=null;
}
function view(p,cid){
 if(!state||state.owner!==S||state.p!==p||state.cid!==cid){
  reset();
  const cards=C.info(p,cid);
  state={owner:S,p,cid,step:'review',books:new Map(),groups:[],phase:'files',mode:cards?.mode||'one',
   count:cards?.count||2,layout:deepClone(cards?.layout||C.template()),zone:0,index:0,page:0,filter:'',stamp:0};
 }
 const s=state,panel=steps.get(s.step);
 s.stamp++;
 return `<div id="caRoot"><div class="en-row ca-tabs">
  <div class="ca-switch">${[...steps].map(([k,v])=>btn('step',v.label,k===s.step?'picked':'',k,'aria-pressed="'+(k===s.step)+'"')).join('')}</div>
  <span class="en-grow"></span><span class="en-small">已关联 <b>${Object.keys(people(s)).length}</b> / ${studentsOf(cid).length} 人</span>
  ${s.books.size?btn('release','释放原件','link'):''}</div>
  <div id="caError" role="alert" hidden></div>
  ${s.busy?`<div class="en-card ca-progress"><h2 id="caProgress">${E(s.busy)}</h2><progress id="caBar" value="0"></progress>${btn('stop','停止')}</div>`:panel.view(s)}</div>`;
}
function mount(){
 const s=state;
 if(!s||s.busy||!active(s))return;
 const a=steps.get(s.step),stamp=s.stamp;
 if(a.mount)a.mount(s,()=>active(s)&&stamp===s.stamp).catch(e=>{if(stamp===s.stamp)report(s,e)});
}
async function work(s,title,items,run){
 s.busy=title;s.abort=false;redraw();
 let n=0;
 try{
  for(const item of items){
   if(!active(s)||s.abort)break;
   C.current(s);
   await run(item);
   if(!active(s))break;
   $('#caProgress').textContent=title+'　'+(++n)+' / '+items.length;
   $('#caBar').value=n/items.length;
   await new Promise(r=>setTimeout(r,0));
  }
 }finally{s.busy=''}
 return n;
}
function source(s,ref){
 const b=ref&&s.books.get(ref.hash);
 return b?b.f.name+' · 第 '+ref.page+' 页':'请重选原文件';
}
async function original(s,record,region){
 const ref=record.refs[region.page-1],c=await C.canvas(s.books,ref,record.layout.turn);
 if(!active(s))return;
 modal('答题卡原页',`<p>${E(source(s,ref))}　高亮处为本次查看区域</p>
  <div class="ca-full"><div class="ca-stage"><img src="${c.toDataURL('image/jpeg',.93)}" alt="答题卡完整原页"><div class="ca-box" style="${boxStyle(region.box)}"></div></div></div>`,'');
}
const boxStyle=b=>`left:${100*b[0]}%;top:${100*b[1]}%;width:${100*b[2]}%;height:${100*b[3]}%`;
const title=z=>z.kind==='id'?'填涂考号':z.kind==='essay'?'作文原文':'原答 '+z.from+'–'+z.to+' 题';
const fields=(key,label,v,min,max,step=1)=>`<label>${label}<input class="inp" type="number" data-chg="caEdit" data-k="${key}" value="${v}" min="${min}" max="${max}" step="${step}"></label>`;
const members=s=>studentsOf(s.cid).map(st=>[st.id,student(st)]);
const ready=s=>s.groups.length&&s.phase!=='files';
function files(s){
 return `<section class="en-card ca-intro"><div class="en-row"><h2>导入答题卡</h2><span class="en-chip">仅在本机读取</span></div>
  <p>先在上方核对班级和试卷。已导入学校成绩时，按自定义考号匹配。没有填涂号时可逐页指定学生。</p>
  <div class="ca-modes">${[['one','每页一人','整班合并的扫描 PDF'],['many','每人多页','按固定页数连续分组'],['person','每个文件一人','个人 PDF 或照片，可多选']].map(([k,t,h])=>
  `<label><input type="radio" name="caMode" value="${k}" data-chg="caMode" ${k===s.mode?'checked':''}><span><b>${t}</b><small>${h}</small></span></label>`).join('')}</div>
  ${s.mode==='many'?`<div class="en-row"><label>每人页数 <input class="inp" type="number" min="2" max="999" data-chg="caCount" value="${s.count}"></label><span class="en-small">每份 PDF 单独分组。全选照片时按文件顺序分组，尾页不足需核对。</span></div>`:''}
  <label class="ca-file"><b>选择扫描 PDF 或照片</b><input type="file" id="caFiles" data-chg="caFiles" multiple accept=".pdf,image/jpeg,image/png,image/webp"></label>
  <p class="en-small">每张 PDF 页面应包含一张完整的扫描图。确认前只预览。原件、文件名和裁图不进备份。刷新后选择内容相同的文件即可续查。</p>
  ${s.groups.length?btn('back','返回本批预览'):''}</section>`;
}
change('caMode',(s,el)=>{if(el.checked){s.mode=el.value;redraw()}});
change('caCount',(s,el)=>{s.count=Number(el.value)});
change('caFiles',async(s,el)=>{
 const list=Array.from(el.files);if(!list.length)return;
 if(!studentsOf(s.cid).length)fail('请先添加本班学生。');
 let books;
 try{await work(s,'正在读取本机文件',[list],async fs=>{books=await C.open(fs)})}
 catch(e){if(active(s))redraw();throw e}
 if(!active(s))return;
 if(s.abort){redraw();return}
 try{
  const groups=C.arrange(books,s.mode,s.count);
  for(const [k,v] of books)s.books.set(k,v);
  Object.assign(s,{groups,zone:0,index:0,page:0,filter:'',phase:'align'});
  const {saved}=C.resolve(s);
  if(saved===groups.length)s.phase='results';
 }finally{redraw()}
});
function align(s){
 const {layout:t,groups}=s,z=t.zones[s.zone],pages=Math.max(...groups.map(g=>g.refs.length));
 const b=z.box;
 return `<section class="en-card ca-controls"><h2>校正分区</h2><p>在原图拖出矩形，也可调整百分比。请先核对各分区，再用同一版式读号。</p>
  <label class="en-field"><b>分区</b><select class="sel" data-chg="caZone">${options(t.zones.map((v,i)=>[i,title(v)]),s.zone)}</select></label>
  <div class="ca-grid"><label>所在页<select class="sel" data-chg="caEdit" data-k="page">${options(Array.from({length:pages},(_,i)=>[i+1,'第 '+(i+1)+' 页']),z.page)}</select></label>
  <label>整批旋转<select class="sel" data-chg="caEdit" data-k="turn">${options([0,90,180,270].map(n=>[n,n+'°']),t.turn)}</select></label>
  ${z.kind==='id'?fields('digits','考号位数',t.digits,1,16):''}
  ${z.kind==='answer'?fields('from','起始题号',z.from,1,999)+fields('to','结束题号',z.to,1,999)+fields('cols','每行题数',z.cols,1,99):''}</div>
  <div class="ca-grid">${['左侧 %','顶部 %','宽度 %','高度 %'].map((a,i)=>fields(String(i),a,+(100*b[i]).toFixed(3),0,100,.01)).join('')}</div>
  <p class="en-small">${z.kind==='id'?'框住完整填涂网格，每列从上到下为 0–9，不含上方手写数字。':z.kind==='answer'?'从左到右、逐行切分。后添加的分区优先，可单独校正某一道题。':'只框选作文正文，保留上下文，避开姓名和考号。'}</p>
  <div class="en-row">${btn('add','加原答区','link')+ (z.kind==='answer'?btn('remove','移除这区','link'):'')+btn('reset','重置模板','link')}</div>
  <div class="en-row">${btn('read','按模板读号','primary')+btn('manual','仅人工认领')}
  ${groups.some(g=>g.saved)?btn('reframe','更新已确认页的分区'):''}</div></section>`;
}
change('caZone',(s,el)=>{s.zone=+el.value;redraw()});
change('caEdit',(s,el)=>{
 const t=s.layout,z=t.zones[s.zone],k=el.dataset.k,n=Number(el.value);
 if(el.value===''||!Number.isFinite(n)||n<Number(el.min||0)||n>Number(el.max||999))fail('请输入范围内的数值。');
 if(k==='turn'||k==='digits')t[k]=n;
 else if(/^\d$/.test(k)){
  const i=+k;z.box[i]=Math.max(i>1?.002:0,Math.min(n/100,1-z.box[(i+2)%4]));
 }else z[k]=n;
 redraw();
});
function results(s){
 const {groups,index}=s,g=groups[index],labels=new Map(members(s)),{ready:good,pending,saved}=C.resolve(s);
 const direct=good.filter(x=>!x.manual).length;
 const need=x=>!x.saved&&!good.includes(x);
 const visible=groups.map((x,i)=>[x,i]).filter(([x])=>!s.filter||need(x));
 const status=x=>x.saved?'已确认':x.error?'页图不可用':x.block||(!x.done?'未读号':x.manual?(x.sid?'人工指定':'暂不归档'):x.reason);
 const who=x=>labels.get(x.saved||x.sid)||'待核对';
 return `<section class="en-card ca-controls"><div class="en-row"><h2>核对归属</h2>${btn('align','校正模板','link')}</div>
  <div class="ca-facts" id="caStats"><b>直接匹配 ${direct}</b><b>待核对 ${pending}</b><span>人工指定 ${good.length-direct}</span><span>已确认 ${saved}</span></div>
  <div class="en-row">${groups.some(x=>!x.done&&!x.saved)?btn('resume','继续读号','light'):''}
  <label class="chk"><input type="checkbox" data-chg="caFilter" ${s.filter?'checked':''}> 只看待核对</label></div>
  <div class="ca-list">${visible.map(([x,i])=>btn('at',`<span>${i+1}</span><b>${E(who(x))}</b><span>${E(status(x))}</span>`,i===index?'picked':'',i)).join('')||'没有待核对的记录'}</div>
  <div class="ca-current"><b>${E(status(g))}</b>　${E(g.code||'—')}
  ${g.error?`<p>${E(g.error)}</p>`:''}
  ${g.suggest&&!g.saved&&!g.manual?`<p class="sc-warn">近似卡号对应 ${E(labels.get(g.suggest))}，请核实原件。</p>`:''}
  ${g.saved?`<p>${E(who(g))}　${btn('unlink','解除关联','link')}</p>`:`<select class="sel" id="caWho" aria-label="本组归属" data-chg="caWho" ${!g.done||g.error?'disabled':''}>${options([['','暂不归档'],...labels],g.sid)}</select>`}</div>
  <p class="en-small">检查每组原页后再确认。待核对、重复归属及暂不归档的页会保留在这里。</p>
  ${btn('save','确认关联 '+good.length+' 人','primary','',good.length&&!groups.some(x=>!x.done&&!x.saved)?'':'disabled')}</section>`;
}
change('caWho',(s,el)=>{
 const g=s.groups[s.index];g.sid=el.value;g.manual=true;redraw();
});
change('caFilter',(s,el)=>{
 s.filter=el.checked;
 const {ready}=C.resolve(s);
 if(s.filter)s.index=Math.max(0,s.groups.findIndex(g=>!g.saved&&!ready.includes(g)));
 s.page=0;redraw();
});
change('caPage',(s,el)=>{s.page=+el.value;redraw()});
function review(s){
 if(!ready(s))return files(s);
 const group=s.groups[s.index],edit=s.phase==='align',z=s.layout.zones[s.zone];
 const page=edit?z.page-1:Math.min(s.page,group.refs.length-1),ref=group.refs[page];
 return `<div class="en-row ca-tools"><h2>第 ${s.index+1} / ${s.groups.length} 组</h2>
  ${btn('prev','上一组','light','',s.index?'':'disabled')+btn('next','下一组','light','',s.index+1<s.groups.length?'':'disabled')}
  ${edit?'':`<select class="sel" data-chg="caPage" aria-label="组内页码">${options(group.refs.map((r,i)=>[i,'组内第 '+(i+1)+' 页']),page)}</select>`}
  <span class="en-grow"></span>${btn('files','选择其他文件','link')}</div>
  <div class="ca-split"><section class="en-card ca-preview"><div class="en-row"><b>原页预览</b><small>${E(ref?source(s,ref):'此组缺少该页')}</small><span class="en-grow"></span>${ref?btn('full','放大查看','link'):''}</div>
  <div id="caStage" class="ca-stage ${edit?'ca-edit':''}"><p>正在读取原页…</p></div>
  <div id="caZoom"></div></section>${edit?align(s):results(s)}</div>`;
}
function grid(t,z){
 const cols=z.kind==='id'?t.digits:z.cols||1,rows=z.kind==='id'?10:z.cols?Math.ceil((z.to-z.from+1)/cols):1;
 return `<div class="ca-box" style="${boxStyle(z.box)};--cw:${100/cols}%;--rh:${100/Math.max(1,rows)}%"></div>`;
}
function paintZoom(c,z){
 const dest=$('#caZoom');dest.innerHTML='';
 if(!C.validBox(z.box))return;
 const img=new Image();img.alt=title(z)+'局部放大';img.src=C.crop(c,z.box,1200);
 const label=document.createElement('small');label.textContent=title(z)+' · 局部预览';dest.append(label,img);
}
async function mountReview(s,live){
 if(!ready(s))return;
 const g=s.groups[s.index],edit=s.phase==='align',t=g.saved&&!edit?people(s)[g.saved].layout:s.layout;
 const z=t.zones[edit?s.zone:0],page=edit?z.page-1:Math.min(s.page,g.refs.length-1),ref=g.refs[page];
 const stage=$('#caStage');
 scrollList('.ca-list');
 if(!ref){stage.textContent='请选择有此页的组，或调整分区所在页。';return}
 const c=await C.canvas(s.books,ref,t.turn);
 if(!live())return;
 stage.replaceChildren(c);
 if(page!==z.page-1)return;
 stage.insertAdjacentHTML('beforeend',grid(t,z));paintZoom(c,z);
 if(!edit)return;
 let start;
 const point=e=>{
  const r=c.getBoundingClientRect(),clip=x=>Math.min(1,Math.max(0,x));
  return [clip((e.clientX-r.left)/r.width),clip((e.clientY-r.top)/r.height)];
 };
 stage.onpointerdown=e=>{e.preventDefault();start=point(e);stage.setPointerCapture(e.pointerId)};
 stage.onpointermove=e=>{
  if(!start)return;
  const [x,y]=point(e),[u,v]=start;
  const b=[Math.min(x,u),Math.min(y,v),Math.abs(x-u),Math.abs(y-v)];
  if(!C.validBox(b))return;
  z.box=b;
  stage.querySelector('.ca-box').remove();stage.insertAdjacentHTML('beforeend',grid(t,z));
  b.forEach((v,i)=>{$('[data-chg=caEdit][data-k="'+i+'"]').value=+(100*v).toFixed(3)});
 };
 stage.onpointerup=stage.onpointercancel=()=>{start=null;paintZoom(c,z)};
}
async function scan(s,resume=false,manual=false){
 const t=C.check(s.layout);
 if(!resume)s.manualOnly=manual;
 else manual=s.manualOnly;
 if(t.zones.some(z=>!s.groups.some(g=>g.refs[z.page-1])))fail('分区页码超出组内页数，请调整分区。');
 if(!resume){
  s.groups=s.groups.map(({refs,short})=>({refs,short,sid:''}));
  C.resolve(s);s.filter=false;s.index=0;
 }
 s.phase='results';s.page=0;
 await work(s,manual?'检查原页':'按页读取填涂号',s.groups.filter(g=>!g.saved&&!g.done),async g=>{
  try{
   const codes=new Set();
   for(const [i,ref] of g.refs.entries()){
    if(s.abort)return;
    const c=await C.canvas(s.books,ref,t.turn);
    if(!manual){
     const primary=i===t.zones[0].page-1;
     let code;
     try{code=C.readCode(c,t)}catch(e){if(primary)throw e}
     if(primary)g.code=code;
     if(code&&/^\d+$/.test(code))codes.add(code);
    }
   }
   g.mixed=codes.size>1;
   if(!manual)C.match(s,g);
   else g.reason='待人工指定';
  }catch(e){g.error=String(e.message||e)}
  g.done=true;
 });
 if(!active(s))return;
 const {ready}=C.resolve(s);
 s.index=Math.max(0,s.groups.findIndex(g=>g.done&&!g.saved&&!ready.includes(g)));
 redraw();
}
async function reviewAction(s,op,id){
 const t=s.layout,g=s.groups[s.index];
 switch(op){
 case 'prev':case 'next':case 'at':
  s.index=op==='at'?+id:s.index+(op==='next'?1:-1);s.page=0;break;
 case 'files':s.phase='files';break;
 case 'back':s.phase=s.groups.some(x=>x.done||x.saved)?'results':'align';break;
 case 'align':s.phase='align';s.zone=0;break;
 case 'add':t.zones.push({kind:'answer',from:53,to:53,cols:1,page:1,box:[.1,.5,.2,.05]});s.zone=t.zones.length-1;break;
 case 'remove':t.zones.splice(s.zone,1);s.zone=0;break;
 case 'reset':s.layout=C.template();s.zone=0;break;
 case 'read':case 'manual':case 'resume':return scan(s,op==='resume',op==='manual');
 case 'reframe':
  if(!confirm('更新本批已确认学生的查阅分区？已有归属、原答及已保存的旁批来源保持不变。'))return;
  C.updateLayout(s);s.phase='results';s.page=0;notice('已更新原页的查阅分区。');break;
 case 'full':{
  const layout=s.phase==='align'||!g.saved?t:people(s)[g.saved].layout;
  const z=layout.zones[s.phase==='align'?s.zone:0],n=s.phase==='align'?z.page:Math.min(g.refs.length,s.page+1);
  return original(s,{refs:g.refs,layout},{page:n,box:z.page===n?z.box:[0,0,1,1]});
 }
 case 'unlink':
  if(!confirm('解除本组与学生的关联？原始成绩保持不变。'))return;
  C.unlink(s,g.saved);g.manual=true;g.done=true;g.sid='';C.resolve(s);break;
 case 'save':{
  const {ready,pending}=C.resolve(s);
  if(!confirm('已核对这 '+ready.length+' 人的原页与归属？其余 '+pending+' 组待核对，本次不写入。'))return;
  const n=C.confirmGroups(s);
  C.resolve(s);s.filter=false;notice('已确认 '+n+' 人。可继续核对未认领页，或打开原答与旁批。');break;
 }
 }
 redraw();
}
register('review','页级核对',{view:review,mount:mountReview,action:reviewAction});
function scrollList(selector){
 const list=$(selector),row=list?.querySelector('.picked');
 if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight/2+row.clientHeight/2;
}
const tools={...host,btn,change,redraw,active,work,source,original,people,report,fail,scrollList,state:()=>state};
register('answers','失分原答',createCardAnswers(tools));
register('writing','作文旁批',createCardWriting(tools));
async function action(op,id,el){
 const s=state;C.current(s);
 if(!active(s))return;
 if(op==='stop'){s.abort=true;return}
 if(s.busy)return;
 if(op==='step'){s.step=id;redraw();return}
 if(op==='release'){
  if(!confirm('释放当前原件、候选页和未保存的输入？已保存的草稿及确认记录仍保留。'))return;
  reset();redraw();return;
 }
 try{
  await steps.get(s.step).action(s,op,id,el);
 }catch(e){
  if(s.owner!==S)throw e;
  if(!active(s))return;
  if($('#caProgress')&&!s.busy)redraw();
  report(s,e);
 }
}
return {view,mount,action,reset};
}
