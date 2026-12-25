/* 青笺 v2.1.1 · 英语批改台的订正清单。复用宿主的弹窗、进度、撤销与 AI 设置。 */
function createCorrectionPanel(host){
'use strict';
const C=Corrections,A=Assessment,E=esc,I=ICON;
const {button,chip,field,options,student,modal,empty,input,area,v,notice,render,privacy,run,tick,consent}=host;
const btn=(op,label,kind='light',id='',extra='')=>button('fix-'+op,label,kind,id,extra);
const fail=msg=>{throw Error(msg)};
const label={pass:'已通过',ready:'初检通过',retry:'需补订',unseen:'未收到',review:'待复核',probe:'复测仍错',
 received:'已收待查',failed:'检查失败',conflict:'归属待核实'};
const decisions={pass:'订正通过',retry:'订正仍错',missing:'漏订',unclear:'需复核'};
const follow=['conflict','failed','received','review','retry','probe'];
const rank=[...follow,'ready','unseen','pass'];
const preview=new Map();
let board,filter='',query='',uploads=[],edit=null;
const key=sid=>JSON.stringify([board.cid,!!board.task,board.scope,sid]);
const active=sid=>board.people.find(x=>x.s.id===sid);
const needsReminder=x=>x.status==='unseen'&&!x.receipt;
const subset=(people,k)=>people.filter(x=>k==='follow'?follow.includes(x.status):k==='unseen'?needsReminder(x):!k||x.status===k);
const grouped=(items,state)=>items.filter(t=>C.outcome(t.r)===state);
const nums=items=>items.map(t=>t.no).join('、');
const newTask=()=>button('tab','循环默写','light','dict')+btn('new',I.plus+' 新建订正任务');
const reset=()=>{board=null;preview.clear();filter=query='';uploads=[];edit=null};
function prepare(cid,p,papers){
 const tasks=C.tasks(cid),task=tasks.has(S.en2.fixTask)?S.en2.fixTask:(!p&&tasks.size?tasks.keys().next().value:'');
 const info=!task&&p&&markOf(p.id,cid)?.school;
 const group=info&&(info.groups.find(g=>g.id===S.en2.fixTask)||(!info.legacy&&info.groups[0]));
 const scope=task||group?.id||p?.id||'';
 if(board?.cid!==cid||board?.scope!==scope)filter=query='';
 const people=C.roster(cid,p,task,group);
 const titles=Array.from(tasks,([id,t])=>[id,'订正 · '+t]);
 for(const z of papers){
  const sc=markOf(z.id,cid)?.school;
  if(!sc||sc.legacy||!sc.groups.length)titles.push([z.id,z.title+(sc&&!sc.legacy?' · 待布置':innerWidth<680?'':'　·　'+z.date)]);
  sc?.groups.forEach((g,i)=>titles.push([g.id,z.title+' · 第 '+(sc.groups.length-i)+' 批 · '+g.title]));
 }
 const title=task?people[0]?.items[0].q.taskTitle:p?.title+(group?' · '+group.title:'');
 board={cid,scope,p:task?null:p,task,group,title,people,owner:S};
 people.sort((a,b)=>rank.indexOf(a.status)-rank.indexOf(b.status)||byNo(a.s,b.s));
 const passed=subset(people,'pass').length,unseen=subset(people,'unseen').length;
 board.metrics=[['应订正',people.length+'<small> 人</small>'],['未收到',unseen+'<small> 人</small>'],['已通过',passed+'<small> 人</small>']];
 board.picker=titles.length?`<select class="sel" data-chg="fixScope" aria-label="订正任务或试卷">${options(scope?titles:[['','选择订正任务'],...titles],scope)}</select>`:'<h2>从一次默写或试卷开始</h2>';
 return board;
}
UI.chg.fixScope=el=>{
 const task=C.tasks(board.cid).has(el.value);
 if(!el.value)return;
 const m=S.marks.find(m=>m.cid===board.cid&&m.school?.groups.some(g=>g.id===el.value));
 if(!task)host.choose(paperById(m?.pid||el.value));
 if(task||m){S.en2.fixTask=el.value;save(true)}
 notice('');render();
};
function detail(x){
 if(x.status==='conflict')return '请先核对学生和原件，暂不催交。';
 if(x.status==='failed')return preview.get(key(x.s.id))?.files?'已收件，点「复核」查看原因并重试。':'已收件，请重新选择材料检查。';
 if(x.status==='received')return '请重新选择材料检查，或手动复核。';
 const parts=[];
 for(const [k,name] of [['missing','漏订'],['retry','仍错'],['unclear','需核实'],['',needsReminder(x)?'待收':'待检查']]){
  const items=grouped(x.items,k);
  if(items.length)parts.push(name+'第 '+nums(items)+' 题');
 }
 if(x.tests)parts.push('复测仍错第 '+nums(x.items.filter(t=>C.probe(t.r)==='retry'))+' 题');
 if(parts.length)return parts.join('　');
 const tested=x.items.filter(t=>C.probe(t.r)==='pass').length;
 return x.status==='ready'?'新答均与参考答案一致':tested?'复测通过 '+tested+' / '+x.items.length+' 题':'全部订正通过';
}
function results(){
 const data=subset(board.people,filter).filter(x=>student(x.s).toLowerCase().includes(query.trim().toLowerCase()));
 if(!data.length)return `<div class="fx-none">没有符合条件的学生。${btn('all','查看全部','link')}</div>`;
 return `<div class="fx-row fx-head"><span>学生</span><span>已答 / 应订</span><span>收件与检查</span><span>跟进事项</span><span>操作</span></div>`+data.map(x=>{
  const {s,items,status}=x;
  const done=items.filter(({r})=>['pass','retry'].includes(C.outcome(r))||C.outcome(r)==='unclear'&&(r.correctionDraft||r.correction)?.answer).length;
  const hint=x.drafts&&status==='review'?'初检 · ':'';
  const actions=btn('review',status==='pass'||status==='probe'?'查看':'复核','link',s.id)
   +(items.some(({r})=>r.fix==='pass')&&!x.drafts?btn('probe','复测','link',s.id):'')
   +btn('feedback','反馈','link',s.id);
  return `<div class="fx-row" data-person="${E(s.id)}">
   <div class="fx-student">${stuAva(s,30)}<b>${E(student(s))}</b></div>
   <span class="fx-count">${done} <small>/ ${items.length}</small></span>
   <span class="en-chip fx-${status}">${hint}${label[status]}</span>
   <span class="fx-note">${E(detail(x))}</span><div class="fx-actions">${actions}</div></div>`;
 }).join('');
}
function view(){
 const {p,people,cid,task}=board,ready=subset(people,'ready').length;
 const pending=p?A.pending(p,cid).length:0,archived=p?A.verified(p,cid).length:0;
 if(!people.length){
  if(p&&markOf(p.id,cid)?.school&&!markOf(p.id,cid).school.legacy)
   return empty('当前没有待检查的订正','导入成绩后，请先在「讲评布置」勾选错题并确认。未布置的错题不会催交。',button('tab','去讲评布置','primary','lesson')+newTask());
  const message=!p?'已有默写答案和个人错题号时，直接新建订正任务。也可以导入一份试卷。':
   !archived?'先核对并归档本班答卷，系统会按每位学生的错题生成清单。已有错题号时可直接新建任务。':
   '本班已核对的答卷中没有可用的个人错题。若错题本缺记录，可在「答卷核对」中同步历史错题。';
  return empty('还没有需要检查的错题',message,(p?button('tab','去答卷核对','primary','sheets'):'')+newTask());
 }
 const tip=task||board.group?'只列出这次任务中有错题的学生。':'只列出已归档且有错题的学生。'+(pending?'另有 '+pending+' 份答卷待核对。':'');
 const filters=[['','全部'],['follow','需跟进'],['ready','初检通过'],['unseen','未收到'],['pass','已通过']];
 return `<div class="en-row en-toolbar fx-tools"><h2>订正清单</h2><div class="en-grow"></div>
  ${btn('list',I.copy+' 跟进清单')}${newTask()}${btn('upload',I.up+' 批量上传订正','primary')}</div>
  <section class="en-card fx-list">
   <div class="en-row fx-filter">${filters.map(([k,l])=>btn('filter',l+' <b>'+subset(people,k).length+'</b>',filter===k?'picked':'',k,'aria-pressed="'+(filter===k)+'"')).join('')}
    <input type="search" value="${E(query)}" data-inp="fixQuery" class="inp" aria-label="搜索学号或姓名" placeholder="搜索学号或姓名"></div>
   <div class="en-row fx-info"><span class="en-small en-grow">${E(tip)}只催交“未收到”的学生，旧记录可能不全，请先核对提交渠道。</span>
    ${ready?btn('accept','确认初检通过（'+ready+' 人）'):''}</div>
   <div id="fxResults">${results()}</div>
  </section>`;
}
UI.inp.fixQuery=el=>{query=el.value;$('#fxResults').innerHTML=results()};
function newDialog(){
 if(!studentsOf(board.cid).length)fail('请先导入本班学生名单。');
 modal('新建订正任务',`<p>适合已有错题号的默写或练习。仅将指定学生的错题加入错题本，不会新建成绩。</p>
  <div class="en-grid">${field('任务名称',input('fxTitle','','如 Unit 3 单词默写'))}${field('知识点',input('fxTopic','单词拼写'))}
   <div>${field('参考答案 · 每题一行',area('fxKeys','','1. library\n2. arrive\n3. He ___ to school. → goes',7))}
   <p class="en-small">可以只写答案，按行编号。要保留题干，用「题干 → 答案」。</p></div>
   <div>${field('学号和错题号 · 每人一行',area('fxWho','','01  1,3\n02  2\n03  1,2,3',7))}
    <p class="en-small">例如 01  1,3 表示学号 01 需要订正第 1 和第 3 题。支持从 Excel 粘贴。</p></div></div>
    ${field('实际错写 · 选填，每行写学号、题号和原答，供循环默写分组',area('fxOriginals','','01  1  libary\n01  3  go',2))}`,btn('create','生成订正清单','primary'));
}
function create(){
 const count=C.createTask(board.cid,v('fxTitle'),v('fxKeys'),v('fxWho'),v('fxTopic'),v('fxOriginals'));
 UI.closeModal();notice('已为 '+count+' 人建立订正任务。可以批量上传，或点「复核」手动录入。');render();
}

// 模型请求前，先在本机按文件名匹配，允许分组、改派、跳过和粘贴截图。
function uploadDialog(sid=''){
 const choices=board.people.filter(x=>C.openItems(x).length);
 if(!choices.length)fail('当前任务的订正已全部通过。要重新检查，请先在复核中调整对应题目。');
 uploads=[];
 modal('批量上传订正',`<p>用学号命名，如 <b>01.jpg</b>。多页可命名为 <b>01_1.jpg、01_2.jpg</b>，同一学生的文件会合并检查。已通过的题自动跳过。${btn('instructions','复制学生提交要求','link')}</p>
  <label class="en-field"><b>选择照片、PDF、Word 或文本，也可以直接粘贴截图</b>
   <input id="fxFiles" type="file" multiple accept="image/*,.pdf,.docx,.txt,.csv" class="en-file" data-chg="fixFiles"></label>
   <div id="fxAssign"></div>${privacy()}`,btn('receive','仅登记收件')+btn('start',I.spark+' 开始 AI 检查','primary'));
 const pick=files=>{
  for(const f of files){
   const local=C.matchFile(board.cid,f.name);
   const id=sid?(local&&local!==sid?'':sid):choices.some(x=>x.s.id===local)?local:'';
   uploads.push({f,id,url:fileKind(f)==='img'?URL.createObjectURL(f):''});
  }
  drawFiles(choices);
 };
 const paste=e=>{if($('#fxFiles')&&!host.running()&&e.clipboardData?.files.length){e.preventDefault();pick(e.clipboardData.files)}};
 document.addEventListener('paste',paste);
 UI.chg.fixFiles=el=>{pick(el.files);el.value=''};
 UI.modalCtx.onClose=()=>{
  document.removeEventListener('paste',paste);delete UI.chg.fixFiles;
  for(const u of uploads)if(u.url)URL.revokeObjectURL(u.url);
  uploads=[];
 };
 drawFiles(choices);
}
function drawFiles(choices){
 const opts=[['','请选择学生'],...choices.sort((a,b)=>byNo(a.s,b.s)).map(x=>[x.s.id,student(x.s)]),['skip','跳过此文件']];
 $('#fxAssign').innerHTML=`<div class="fx-files">${uploads.map(({f,id,url},i)=>`<div class="fx-file">
  ${url?btn('zoom','<img src="'+E(url)+'" alt="查看大图">','link',i):I.doc}
  <span>${E(f.name)}</span>
  <select class="sel" aria-label="第 ${i+1} 个文件归属" data-chg="fixStudent" data-i="${i}">${options(opts,id)}</select>
 </div>`).join('')}</div><p class="en-small" id="fxPicked"></p>`;
 updatePicked();
}
function updatePicked(){
 const picked=uploads.filter(u=>u.id!=='skip'),missing=picked.filter(u=>!u.id).length;
 const n=new Set(picked.map(u=>u.id).filter(Boolean)).size;
 $('#fxPicked').textContent=uploads.length?'已选 '+picked.length+' 个文件，匹配 '+n+' 人。'+(missing?'还有 '+missing+' 个文件待认领，请选择学生或跳过。':'核对归属后，可仅登记收件，或登记并开始检查。'):'仅登记收件不会调用 AI。两种方式都不保存原件和文件名。';
 $('#fxPicked').classList.toggle('fx-warn',!!missing);
 for(const op of ['start','receive'])$('.en-dialog [data-do="fix-'+op+'"]').disabled=!n||!!missing;
}
UI.chg.fixStudent=el=>{uploads[+el.dataset.i].id=el.value;updatePicked()};
async function start(receiveOnly=false){
 const groups=new Map();
 for(const {id,f} of uploads){
  if(id==='skip')continue;
  if(!active(id))fail('请先为每个文件选择学生或跳过。');
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(f);
 }
 if(!groups.size)fail('请选择订正文件。');
 if(receiveOnly){
  if(!confirm('确认已核对 '+groups.size+' 人的文件归属？仅登记收件，不发送、不保存原件。'))return;
  register(groups);
  UI.closeModal();notice('已登记 '+groups.size+' 人收件。可手动复核，或重新选择文件检查。');render();return;
 }
 const replace=[...groups.keys()].filter(id=>active(id).drafts).length;
 await batch(groups,replace);
}
function register(groups){
 A.commit(()=>{for(const sid of groups.keys())C.setReceipt(board,sid,'received')});
 for(const sid of groups.keys())preview.delete(key(sid));
}
async function batch(groups,replace){
 if(!AIC.ready())fail('请先配置 AI。也可以仅登记收件，在「复核」里手动录入。');
 if(!consent('请核对文件归属。确认后先登记 '+groups.size+' 人收件，再逐人检查。中途停止仍保留收件记录。将发送所选材料、相关题干与原错答，主观题还会附评分依据。不附加文件名或班级名单。'+
  (replace?'其中 '+replace+' 人已有待复核草稿，成功后将替换这些草稿。':'')+'本次检查不会改写原成绩或自动确认。'))return;
 register(groups);
 await run('正在准备订正材料',async signal=>{
  let ok=0,dup=0,failed=0,index=0,streak=0;
  const images=new Map();
  for(const x of board.people)for(const {r} of x.items){
   for(const v of [r.correction,r.correctionDraft])if(v?.hash)images.set(v.hash,x.s.id);
  }
  for(const [sid,files] of groups){
   if(signal.aborted||board.owner!==S)break;
   const person=active(sid),items=C.openItems(person),id=key(sid);
   tick('正在检查 '+student(person.s)+'　'+(++index)+' / '+groups.size);
   let material,hash;
   try{
    if(!items.length)fail('该学生已全部通过。');
    material=await A.extract(files);
    if(!material.images.length&&!material.body.trim())fail('文件没有可读取的内容。');
    hash=await A.digest([material.body,material.images]);
    if(signal.aborted||board.owner!==S)break;
    if(material.images.length&&images.has(hash)&&images.get(hash)!==sid)throw C.identityError('其他学生已使用相同材料，请重新核对归属。');
    if(items.every(({r})=>(r.correctionDraft||r.correction)?.hash===hash)){
     A.commit(()=>C.setReceipt(board,sid,'checked'));
     preview.set(id,{material,hash});dup++;continue;
    }
    const rows=await C.recognize(person,items,material,signal);
    if(signal.aborted||board.owner!==S)break;
    A.commit(()=>{C.stage(person,items,rows,hash);C.setReceipt(board,sid,'checked')});
    preview.set(id,{material,hash});
    images.set(hash,sid);ok++;streak=0;
   }catch(e){
    if(signal.aborted)break;
    if(board.owner!==S)throw e;
    const message=e.status?'AI 请求失败（HTTP '+e.status+'），请检查设置。':QJ.failMsg(e);
    A.commit(()=>C.setReceipt(board,sid,e.identityConflict?'conflict':'failed'));
    preview.set(id,e.identityConflict?{error:message}:{error:message,files});
    failed++;streak++;
    if([401,402,403,404].includes(e.status)||streak>=3)break;
   }
  }
  filter=query='';
  const rest=groups.size-ok-dup-failed;
  notice((signal.aborted?'已停止。':'')+'新增初检 '+ok+' 人，重复跳过 '+dup+' 人。'+
   (failed?'未完成 '+failed+' 人，请点复核查看原因。':'')+(rest?'另有 '+rest+' 人已收待查，请重新选择文件。':'')+
   '核对后再确认，原成绩保持不变。',!!failed||!!rest);
 });
}

// 反馈按题号生成，学生版不含参考答案、内部批注或其他同学的资料。
function feedback(person){
 const {s,items,status}=person,lines=[s.name+'同学，关于《'+board.title+'》的订正：'];
 if(status==='conflict')return lines[0]+'请和老师核对这次提交的文件归属。';
 if(status==='failed'||status==='received')return lines[0]+'老师已收到材料，正在核对。';
 const missing=grouped(items,'missing'),retry=grouped(items,'retry'),unknown=grouped(items,'unclear'),none=grouped(items,'');
 if(none.length)lines.push(needsReminder(person)?'老师这边还没看到第 '+nums(none)+' 题的订正，请检查是否已上传。':'第 '+nums(none)+' 题老师还在核对。');
 if(missing.length)lines.push('请补上第 '+nums(missing)+' 题的订正，并拍照重新提交。');
 if(retry.length){
  const tags=[...new Set(retry.map(t=>t.q.kp).filter(Boolean))].slice(0,3);
  lines.push('请再检查第 '+nums(retry)+' 题'+(tags.length?'，留意'+tags.join('、'):'')+'，改好后再提交。');
 }
 if(unknown.length)lines.push('第 '+nums(unknown)+' 题需要再核实，请保留题号、原答和订正，带来给老师看。');
 if(person.tests)lines.push('复测中第 '+nums(items.filter(t=>C.probe(t.r)==='retry'))+' 题的考点还需巩固，请再独立练一次。');
 if(lines.length===1)lines.push((person.drafts?'这次订正初检通过。':'这次订正已完成。')+'请合上原卷，独立做一道同考点的新题。');
 return lines.join('\n');
}
function copyDialog(person,reminders=false){
 const entries=person?[person]:reminders?subset(board.people,'unseen'):board.people.filter(x=>x.status!=='pass');
 if(!entries.length)fail(reminders?'没有需要催交的学生。':'本次任务已全部通过。');
 const list=person?feedback(person):reminders?entries.map(feedback).join('\n\n'):[clsById(board.cid).name+' · '+board.title+' · 教师跟进清单',
  ...entries.map(x=>student(x.s)+'　'+label[x.status]+'　'+detail(x))].join('\n');
 const count=subset(board.people,'unseen').length;
 const toggle=person||!count?'':reminders?btn('list','查看清单'):btn('remind','生成催交提醒（'+count+' 人）');
 modal(person?'学生反馈 · '+E(student(person.s)):reminders?'逐人催交提醒':'教师跟进清单',
  '<p>'+(person?(person.drafts?'尚有初检草稿，请先核对题号与结论。':'')+'可修改后复制，单独发给该学生。':
   reminders?'按未收到记录逐人生成。请核对小程序后分条私发，不要把整份名单发到群里。':'仅供教师使用。包含学生姓名及待办事项，催交前请核对原始提交情况。')+'</p>'+
  area('fxCopy',list,'',person?5:12),toggle+btn('copy',I.copy+(person?' 复制反馈':reminders?' 复制提醒':' 复制清单'),'primary'),!person);
}
function batchReview(){
 const ready=subset(board.people,'ready');
 if(!ready.length)return;
 modal('核对初检通过的订正',`<p>逐项核对题号、新答和参考答案。取消勾选可留待单独复核，确认后只更新错题本和订正统计。</p>
  <div class="fx-bulk"><div class="fx-bulk-head"><label><input type="checkbox" data-chg="fixAll" checked> 全选</label><span>题号</span><span>订正答案</span><span>参考答案</span></div>
  ${ready.map(x=>`<label class="fx-bulk-row"><span><input type="checkbox" data-chg="fixPick" value="${E(x.s.id)}" checked> ${E(x.s.no)} <span>${E(x.s.name)}</span></span>
   <span>${x.items.filter(t=>t.r.correctionDraft).map(({no,r,q})=>`<span class="fx-compare"><span>${E(no)}</span><b>${E(r.correctionDraft.answer)}</b><span>${E(q.key)}</span></span>`).join('')}</span>
  </label>`).join('')}</div>`,btn('commit','确认通过（'+ready.length+' 人）','primary'));
}
UI.chg.fixAll=el=>{
 for(const c of $$('[data-chg=fixPick]'))c.checked=el.checked;
 UI.chg.fixPick();
};
UI.chg.fixPick=()=>{
 const n=$$('[data-chg=fixPick]:checked').length,all=$('[data-chg=fixAll]'),submit=$('[data-do=fix-commit]');
 all.checked=n===$$('[data-chg=fixPick]').length;
 all.indeterminate=!!n&&!all.checked;
 submit.textContent='确认通过（'+n+' 人）';submit.disabled=!n;
};
function accept(){
 const ready=$$('[data-chg=fixPick]:checked').map(el=>active(el.value));
 if(!ready.length||ready.some(x=>x?.status!=='ready'))fail('请重新选择待确认的学生。');
 A.commit(()=>{
  for(const x of ready)for(const t of x.items){
   const d=t.r.correctionDraft;
   if(!d)continue;
   if(d.state!=='pass'||C.evaluate(t,d.answer)!=='pass')fail('有题目需要单独复核。');
   C.confirmItem(t.r,d);
  }
 });
 UI.closeModal();filter=query='';notice('已确认 '+ready.length+' 人，错题本与订正统计已更新。');render();
}

function receiptAction(person){
 const {s,receipt}=person;
 if(receipt){
  const conflict=receipt.state==='conflict';
  if(!confirm('确定'+(conflict?'移除归属待核实记录':'撤销收件')+'？'+student(s)+' 的初检和已确认结论会保留。没有其他记录时将重新列入未收到。'))return;
  A.commit(()=>C.setReceipt(board,s.id,''));
  preview.delete(key(s.id));
  notice(conflict?'已移除待核实记录，请为正确的学生登记收件。':'已撤销收件，逐题复核记录保持不变。');
 }else{
  if(!confirm('确认已收到 '+student(s)+' 的订正材料？登记后将从催交名单移除。'))return;
  A.commit(()=>C.setReceipt(board,s.id,'received'));
  notice('已登记收件。可上传材料检查，或手动复核。');
 }
 UI.closeModal();filter=query='';render(true);
}
function review(person){
 const {s,items,drafts}=person,id=s.id,temp=preview.get(key(id));
 edit=items.map(({r})=>{
  const current=r.correctionDraft||r.correction;
  return {answer:current?.answer||'',state:C.outcome(r)};
 });
 const receipt=person.receipt,conflict=person.status==='conflict';
 const receiptText=conflict?'归属待核实':receipt?'已收件':'未收到';
 const receiptControl=receipt||person.status==='unseen'?
  `<div class="en-row fx-receipt"><b>${receiptText}</b>${receipt?'<span class="en-small">'+E(new Date(receipt.at).toLocaleString('zh-CN',{hour12:false}))+'</span>':''}
   <div class="en-grow"></div>${btn('receipt',conflict?'移除待核实':receipt?'撤销收件':'登记已收件','link',id)}</div>`:'';
 const needsFile=['conflict','failed','received'].includes(person.status);
 const hint=conflict?(temp?.error||'请核对原件归属。')+'若选错学生，请移除待核实记录，再给正确的学生登记。':
  person.status==='failed'?'上次检查未完成。请重新选择材料，或手动复核。':'材料已登记。请重新选择材料检查，或手动复核。';
 const problem=needsFile?`<div class="en-msg fx-problem ${person.status==='received'?'':'bad'}"><div class="en-grow">
  ${E(temp?.files?temp.error:hint)}${drafts?' 下方为此前的初检草稿。':''}</div>
  ${temp?.files?btn('retry','重试','light',id)+btn('forget','忽略失败文件','link',id):btn('upload','重新选择材料','light',id)}</div>`:'';
 const image=temp?.material;
 const original=image?`<details class="fx-original" open><summary>本次提交的原件 · 仅当前窗口可见</summary>
   <div class="en-original">${image.images.map((url,i)=>`<button data-act="en" data-do="fix-photo" data-id="${E(id)}" data-i="${i}" aria-label="查看第 ${i+1} 张大图"><img src="${E(url)}" alt="订正第 ${i+1} 页"></button>`).join('')}${E(image.body)}</div></details>`:'';
 const lines=items.map(({r,q,no,raw},i)=>{
  const current=r.correctionDraft||r.correction,stem=q.stem,flags=r.correctionDraft?(current.source==='demo'?'示例初检':'AI 初检'):r.fix||current?'已复核':'待检查';
  const note=current?.note;
  const answer=edit[i].answer;
  const status=r.correctionDraft?flags+' · '+decisions[current.state]:flags;
  return `<div class="fx-item">
    <div class="en-row"><strong>第 ${E(no)} 题</strong>${chip(status,edit[i].state==='pass'?'':'warm')}${q.kp?chip(q.kp,'pale'):''}</div>
    <details><summary>${E(stem.slice(0,65))}${stem.length>65?'…':''}</summary><div class="en-stem">${E(stem)}</div></details>
    <div class="fx-answer">原答　${E(r.wrong||'未记录')}　　参考答案　<b>${E(q.key||'待补充')}</b></div>
    ${note?'<div class="en-small">'+E(note)+'</div>':''}
    ${!isObj(raw)?'<div class="en-small fx-warn">主观题需老师对照原文和评分依据判断。</div>':''}
    <div class="fx-fields">
    ${field('订正答案',`<textarea class="ta" maxlength="3000" data-inp="fixAnswer" data-i="${i}" placeholder="可手动录入或更正" rows="${answer.length>60?4:1}">${E(answer)}</textarea>`)}
    ${field('复查结论',`<select class="sel" data-chg="fixDecision" id="fxState${i}" data-i="${i}">${options([['','待检查'],...Object.entries(decisions)],edit[i].state)}</select>`)}
    </div></div>`;
 }).join('');
 const info=drafts?'核对新答与结论后再确认。模糊或缺页可保留为「需复核」。':'可直接录入订正答案。客观题自动比对，主观题请手动选择结论。';
 modal('复核订正 · '+E(student(s)),receiptControl+problem+
  `<div class="en-row"><span class="en-small en-grow">${info}</span>${(!needsFile||temp?.files)&&C.openItems(person).length?btn('upload','上传此人订正','light',id):''}</div>
  ${!image&&items.some(({r})=>(r.correctionDraft||r.correction)?.hash)?'<p class="en-small">本次打开未载入原件。请对照本地文件核实记录。</p>':''}
  <div class="fx-inspect ${image?'with-image':''}">${original}<div>${lines}</div></div>`,
  (drafts?btn('discard','撤销初检','danger',id):'')+btn('save','确认复查结果','primary',id));
 const dialog=$('.en-dialog');
 dialog.classList.add('fx-dialog');dialog.dataset.sid=id;
}
UI.inp.fixAnswer=el=>{
 const i=+el.dataset.i,item=active(el.closest('.fx-dialog').dataset.sid).items[i];
 edit[i].answer=el.value.trim();
 edit[i].state=edit[i].answer?C.evaluate(item,edit[i].answer):'unclear';
 $('#fxState'+i).value=edit[i].state;
};
UI.chg.fixDecision=el=>{edit[+el.dataset.i].state=el.value};
function saveReview(person){
 const changes=[];
 let override=false;
 for(const [i,t] of person.items.entries()){
  const {r,no}=t,{answer,state}=edit[i],old=r.correctionDraft||r.correction;
  const changed=answer!==(old?.answer||'')||state!==C.outcome(r);
  if(!changed&&!r.correctionDraft)continue;
  if(!state&&answer)fail('第 '+no+' 题已填答案，请选择复查结论或清空答案。');
  if(state==='missing'&&answer)fail('第 '+no+' 题已有答案。标为漏订前请先清空。');
  if(state==='pass'&&C.evaluate(t,answer)!=='pass')override=true;
  const value=changed?{answer,state,hash:old?.hash||'',note:'',source:'manual'}:old;
  changes.push({r,state,value});
 }
 if(!changes.length){
  if(person.items.every(({r})=>r.fix==='pass'))return UI.closeModal();
  fail('没有待确认的更改，请录入新答或选择复查结论。');
 }
 if(override&&!confirm('有题目缺少可比对的新答、属于主观题或与参考答案不一致。确认已人工核实，仍标为通过？'))return;
 if(person.status==='conflict'&&!confirm('材料归属有冲突。确认已核实是该学生的订正，并按当前内容复核？'))return;
 A.commit(()=>{
  for(const {r,state,value} of changes)state?C.confirmItem(r,value):C.clear(r);
  if(changes.some(c=>c.state))C.setReceipt(board,person.s.id,'checked');
 });
 if(preview.get(key(person.s.id))?.error||changes.some(c=>!c.state))preview.delete(key(person.s.id));
 UI.closeModal();notice('已更新 '+student(person.s)+' 的 '+changes.length+' 道订正记录。原始成绩未改动。');render(true);
}
function probeDialog(person){
 const id=person.s.id,items=person.items.filter(({r})=>r.fix==='pass');
 if(!items.length)fail('请先确认订正通过的题目。');
 const lines=items.map(({q,r,no})=>{
  const pair=QJ.getSet(r),it=pair?.items[1],extra='data-q="'+E(q.id)+'"',status=C.probe(r);
  return `<div class="fx-item"><div class="en-row"><b>原题 ${E(no)}</b>${chip(q.kp||'考点待补充','pale')}
  ${it&&!r.review?chip('AI 题目待核对','warm'):''}<div class="en-grow"></div>${it?btn('question',I.copy+' 复制题面','light',id,extra):btn('generate',I.spark+' 生成复测题','light',id,extra)}</div>
  ${!it?'<p>为这道错题配一组练习，选用其中的情境迁移题复测。</p>':`<div class="en-stem">${E(it.text)}</div>
    <details><summary>教师答案与解析</summary><div class="fx-answer">${E(it.answer)}　${E(it.explain)}</div></details>
    <div class="en-row fx-mark"><span>独立作答</span><select class="sel" aria-label="第 ${E(no)} 题复测结果" data-probe="${E(q.id)}">${options([['','未复测'],['pass','复测通过'],['retry','复测仍错']],status)}</select></div>`}</div>`;
 }).join('');
 modal('独立复测 · '+E(student(person.s)),'<p>先核对题目再复制给学生。根据独立作答记录复测结果，原卷成绩与订正通过记录保持不变。</p>'+lines,
  btn('notebook','个人错题本','light',id)+btn('saveProbe','保存复测','primary',id));
}
function saveProbe(person){
 const records=$$('[data-probe]').map(el=>({r:person.items.find(t=>t.q.id===el.dataset.probe).r,result:el.value}));
 if(!records.length)fail('请先生成复测题。');
 A.commit(()=>{
  for(const {r,result} of records){
   if(!result)delete r.probe;
   else r.probe={ref:r.ref,result,at:Date.now()};
  }
 });
 UI.closeModal();notice('复测结果已保存。复测仍错的学生会出现在「需跟进」中。');render(true);
}
async function generate(t,person){
 if(!IMG.loaded)fail('正在读取本地练习，请稍等。');
 const selected=new Map($$('[data-probe]').map(el=>[el.dataset.probe,el.value]));
 const {groups,blocked}=Reports.generationPlan([t]);
 if(blocked.length)fail('请先在个人错题本补全题干、答案、考点，或手动配题。');
 if(groups.some(g=>!g.cache)&&!consent('生成基础和迁移练习各一道。仅发送脱敏后的题目、答案、考点、原错答和教师观察。'))return;
 await run('正在准备复测题',signal=>Reports.generate(groups,signal,tick));
 const x=active(person.s.id);
 if(x){
  probeDialog(x);
  for(const el of $$('[data-probe]'))if(selected.has(el.dataset.probe))el.value=selected.get(el.dataset.probe);
 }
}
async function action(op,id,el){
 if(!board||board.owner!==S||board.cid!==curCls()?.id){UI.closeModal();render();return}
 const x=active(id),t=x?.items.find(z=>z.q.id===el.dataset.q);
 switch(op){
  case 'filter':filter=id;return render(true);
  case 'all':query=filter='';return render(true);
  case 'new':return newDialog();
  case 'create':return create();
  case 'instructions':return copyText('请完成《'+board.title+'》的订正。保留题号、原答和批改痕迹，换一种颜色在原题旁写出订正，不会的标上问号。请拍清整页，按顺序交齐所有页面，遮挡姓名、人脸和联系方式。');
  case 'upload':return uploadDialog(id);
  case 'zoom':return UI.lightbox(uploads[+id].url,uploads[+id].f.name);
  case 'photo':return UI.lightbox(preview.get(key(id)).material.images[+el.dataset.i],'订正原件');
  case 'start':return start();
  case 'receive':return start(true);
  case 'receipt':return receiptAction(x);
  case 'retry':{
   const files=preview.get(key(id))?.files;
   return files?.length?batch(new Map([[id,files]]),x.drafts?1:0):uploadDialog(id);
  }
  case 'forget':preview.delete(key(id));UI.closeModal();notice('已清除临时文件，收件记录仍保留。');return render(true);
  case 'review':return review(x);
  case 'save':return saveReview(x);
  case 'discard':
   if(!confirm('撤销该学生本次初检？之前已确认的记录会保留。'))return;
   A.commit(()=>x.items.forEach(({r})=>delete r.correctionDraft));
   preview.delete(key(id));UI.closeModal();return render(true);
  case 'list':return copyDialog();
  case 'remind':return copyDialog(null,true);
  case 'feedback':return copyDialog(x);
  case 'copy':if(!v('fxCopy'))fail('请先填写反馈。');return copyText(v('fxCopy'));
  case 'accept':return batchReview();
  case 'commit':return accept();
  case 'probe':return probeDialog(x);
  case 'generate':return generate(t,x);
  case 'question':return copyText(QJ.getSet(t.r).items[1].text);
  case 'saveProbe':return saveProbe(x);
  case 'notebook':UI.closeModal();return QJ.openFor(board.cid,id);
 }
}
return {prepare,view,action,reset};
}
