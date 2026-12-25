/* 青笺 v2.5 · 复用班级、知识点和试卷，音频不进学生档案。 */
function createCoursePanel(host){
'use strict';
const {button,chip,student,options,modal,notice,render,go,field,input,v,empty}=host;
const E=esc,C=Course;
const btn=(op,label,kind='light',id='',extra='')=>button('crs-'+op,label,kind,id,extra);
const select=(id,pairs,value,change='')=>`<select id="${id}" class="sel" ${change?'data-chg="'+change+'"':''}>${options(pairs,value)}</select>`;
let state;
const audio=createCourseAudio({
 onChange:()=>{if($('#crsRoot'))render(true)},
 onError:message=>{if($('#crsRoot')){state.error=message;render(true)}}
});
function reset(){if(state)audio.release();state=null}
function init(cid){
 if(state?.owner!==S||state.cid!==cid){
  reset();
  state={owner:S,cid,n:1,mode:'audio',taskId:'',filter:'',search:'',error:''};
 }
 state.units=C.units(cid);state.unit=state.units[state.n-1];
 const tasks=state.unit.tasks;
 state.task=tasks.find(t=>t.id===state.taskId)||tasks[0];
}
function switchUnit(n){
 audio.release();
 Object.assign(state,{n,taskId:'',filter:'',search:'',clipId:'',error:''});
 notice('');render();
}
function view(cid){
 init(cid);
 const {units,unit,mode}=state;
 const topics=unit.topics.map(kbNode).filter(Boolean);
 return `<section id="crsRoot">
  <div class="crs-unit"><div class="en-row">
   <strong>译林版 · 八上 <small>2025</small></strong>
   <select class="sel" data-chg="crsUnit" aria-label="教材单元">${options(units.map(u=>[u.n,'Unit '+u.n+'　'+u.title]),unit.n)}</select>
   <div class="en-grow"></div>${btn('editUnit',ICON.edit+' 编辑单元')}</div>
   <div class="en-row crs-topics">${topics.map(n=>chip(n.name)).join('')||'可按本班进度调整单元名称，关联知识点树中的考点。'}
    ${topics.length?btn('questions','查找相关试题 →','link'):''}</div>
  </div>
  <div class="en-row en-toolbar"><div class="crs-switch">${btn('audio','听力复听',mode==='audio'?'picked':'')}${btn('recite','背诵抽查',mode==='recite'?'picked':'')}</div>
    <div class="en-grow"></div><span class="en-small">本单元　${unit.clips.length} 个片段 · ${unit.tasks.length} 项背诵</span></div>
  ${state.error?'<div class="en-msg bad" role="alert">'+E(state.error)+'</div>':''}
  ${mode==='audio'?listening(unit):recitation()}</section>`;
}
function editUnit(){
 const {unit}=state,tree=English.tree();
 const nodes=tree.leaves.slice().sort((a,b)=>+unit.topics.includes(b.id)-+unit.topics.includes(a.id));
 modal('编辑单元 · Unit '+unit.n,field('单元名称',input('crsTitle',unit.title))+
  `<div class="en-row"><b>关联考点</b><input class="inp" id="crsFind" data-inp="crsFind" placeholder="搜索考点或别名"></div>
  <div class="en-picks" id="crsPicks">${nodes.map(n=>`<label class="en-pick"><input type="checkbox" value="${E(n.id)}" ${unit.topics.includes(n.id)?'checked':''}>${E(n.name)}</label>`).join('')}</div>
  <p class="en-small">仅修改本班的单元目录。不会改动试题标注，也不会自动核实跨卷考点。</p>`,
  btn('saveUnit','保存单元','primary'));
}
function papers(){
 return papersSorted().filter(p=>p.items.length&&C.paperIn(S,state.cid,p.id));
}
function questions(){
 const t=English.tree(),rows=[];
 for(const p of papers())p.items.forEach((q,i)=>{
  const tags=Tracking.links(q,t).filter(n=>state.unit.topics.includes(n.id));
  if(tags.length)rows.push(`<div class="en-rev"><div class="en-row"><strong>${E(p.title+' · 第 '+(q.enNo||i+1)+' 题')}</strong>
   ${tags.map(n=>chip(n.name)).join('')}<div class="en-grow"></div>${btn('locate','查看原题','link',p.id,'data-index="'+i+'"')}</div>${E(q.stem)}</div>`);
 });
 modal('相关试题 · '+rows.length+' 题',rows.join('')||'<p>本班试卷中还没有标注这些考点的题目。</p>','');
}
UI.inp.crsFind=el=>{
 const term=English.key(el.value);
 $$('#crsPicks label').forEach(l=>{l.hidden=!!term&&!kbNames(kbNode(l.querySelector('input').value)).some(k=>English.key(k).includes(term))});
};
function listening(unit){
 const {loading,hash,duration}=audio.info();
 const list=unit.clips.map(c=>{
  const link=C.binding(S,state.cid,c),ok=audio.matches(c),active=state.clipId===c.id;
  return `<div class="crs-clip ${active?'crs-focus':''}" data-clip="${E(c.id)}">
   <div class="crs-time">${E(C.time(c.from))} – ${E(C.time(c.to))}</div>
   <div class="en-grow"><b>${E(c.title)}</b>${link?btn('locate',E(paperById(c.pid).title+' · 第 '+c.no+' 题'),'link crs-source',c.pid,'data-index="'+c.i+'"'):''}
   ${ok?'':'<small>'+(hash?'文件不匹配，请重选原音频':'请重选原音频')+' · 指纹 '+E(c.hash.slice(0,8))+'</small>'}</div>
   <div class="en-row">${btn('play','复听','light',c.id,ok?'':'disabled')}${btn('edit','编辑','link',c.id,ok?'':'disabled')}${c.pid?btn('unlink','解除关联','link',c.id):''}${btn('deleteClip','删除','danger',c.id)}</div>
  </div>`;
 }).join('');
 return `<section class="en-card crs-audio"><div class="en-row"><h2>本地听力</h2>
  ${hash?btn('release','释放音频','link'):''}
  <label class="en-btn ls-upload ${hash?'light':'primary'}">${ICON.up}${loading?'读取中…':hash?'更换音频':'选择音频'}<input aria-label="选择音频" id="crsFile" type="file" accept="audio/*,.mp3,.wav" data-chg="crsAudio"></label></div>
  ${hash?`<div id="crsAudio"></div><div class="en-row crs-play">
   <span class="en-small">时长 ${C.time(duration)} · 指纹 ${hash.slice(0,8)}</span><label><input type="checkbox" id="crsLoop" data-chg="crsLoop" ${state.loop?'checked':''}> 循环片段</label>
   <span class="en-grow" id="crsPlaying" aria-live="polite"></span>${btn('stop','停止','link')}${btn('add',ICON.plus+' 标记片段','primary')}</div>`:''}
  <p class="en-small">选择本地 MP3 或 WAV，单个文件不超过 128 MB。只保存片段时间和文件指纹，离开后需重新选择相同的音频。</p>
  </section>
  <section class="en-card"><div class="en-row"><h2>复听片段</h2><span class="en-small">Unit ${unit.n}</span></div>
  ${list||'<p>先选择音频，播放到要讲的地方后点「标记片段」。可以关联试卷题号，在讲评时直接找到。</p>'}</section>`;
}
function questionOptions(pid,index){
 const p=C.paperIn(S,state.cid,pid);
 return options([['','选择题号'],...(p?.items||[]).map((q,i)=>[i,'第 '+(q.enNo||i+1)+' 题　'+q.stem.slice(0,32)])],index??'');
}
function clipDialog(c){
 const {current,duration,hash}=audio.info();
 if(!hash||c&&!audio.matches(c))throw Error('请先选择原音频。');
 audio.pause();
 const start=c?.from??(current<duration?current:0),end=c?.to??Math.min(start+10,duration);
 modal(c?'编辑复听片段':'标记复听片段',
  field('片段名称',input('crsClipName',c?.title||'','如　对话中的地点'))+
  `<div class="en-grid">${field('开始',input('crsFrom',C.time(start)))}${field('结束',input('crsTo',C.time(end)))}</div>
   <p class="en-small">输入分钟和秒数（如 1:05.5）或直接输入秒数。原音频时长 ${C.time(duration)}。</p>
   ${field('关联试卷（可选）',select('crsPaper',[['','仅关联本单元'],...papers().map(p=>[p.id,p.title+' · '+p.date])],c?.pid||'','crsPaper'))}
   ${field('对应原题',`<select class="sel" id="crsQuestion" ${c?.pid?'':'disabled'}>${questionOptions(c?.pid,c?.i)}</select>`)}`,
  btn('preview','试听')+btn('stop','停止','link')+btn('saveClip','保存片段','primary',c?.id),false);
 UI.modalCtx.onClose=audio.pause;
}
UI.chg.crsPaper=el=>{
 $('#crsQuestion').disabled=!el.value;
 $('#crsQuestion').innerHTML=questionOptions(el.value);
};
function readClip(id){
 const {hash,duration}=audio.info(),pid=v('crsPaper'),i=v('crsQuestion'),q=C.paperIn(S,state.cid,pid)?.items[i];
 const from=C.parseTime(v('crsFrom')),to=C.parseTime(v('crsTo'));
 if(!hash||!(from>=0&&to>from&&to<=duration))throw Error('请检查起止时间，结束应晚于开始且不超过音频时长。');
 return {id,title:v('crsClipName'),hash,from,to,pid,i:Number(i),qid:q?.id,no:String(q?.enNo||Number(i)+1)};
}
UI.chg.crsAudio=el=>{
 state.error='';notice('');
 audio.load(el.files[0]);
};
UI.chg.crsLoop=el=>{state.loop=el.checked};
UI.chg.crsUnit=el=>switchUnit(+el.value);
function save(message){
 UI.closeModal();notice(message);state.error='';render(true);
}

function recitation(){
 const {unit,task}=state;
 if(!task)return empty('添加本单元的背诵范围','学生仍通过微信小程序提交，住宿生可线下补查。这里记录抽查结果。',btn('newTask',ICON.plus+' 新建背诵','primary'));
 const roster=studentsOf(unit.cid),done=roster.filter(s=>C.last(task,s.id)?.state==='pass').length;
 return `<section class="en-card crs-rec"><div class="en-row"><h2>背诵范围</h2>${btn('deleteTask','删除本项','danger',task.id)}${btn('newTask',ICON.plus+' 新建背诵','primary')}</div>
 <div class="en-row crs-records">${select('crsTask',unit.tasks.map(t=>[t.id,t.date+'　'+t.title]),task.id,'crsTask')}<span class="en-small">已通过 ${done} / ${roster.length} 人</span></div>
 <div class="en-row crs-filter">${select('crsFilter',[['','全班'],['unknown','待核实渠道'],['received','已收待查'],['again','待补查 / 需再查'],['boarding','住宿生'],['pass','已通过']],state.filter,'crsFilter')}
 <input class="inp" type="search" id="crsSearch" aria-label="查找学生" placeholder="学号或姓名" value="${E(state.search)}" data-inp="crsSearch">
 <div class="en-grow"></div><span class="en-small" id="crsCount"></span>${btn('draw',ICON.shuffle+' 随机抽查')}</div>
 <p class="en-small">没有本机记录时，请先核实小程序或线下渠道。抽查结果由教师确认，不发送催交通知。</p>
 <div id="crsPeople">${rosterRows()}</div></section>`;
}
function filtered(){
 const {cid,task,filter,search}=state;
 return studentsOf(cid).filter(s=>{
  const r=C.last(task,s.id);
  if(!student(s).toLowerCase().includes(search.toLowerCase()))return false;
  if(filter==='boarding')return !!s.boarding;
  if(filter==='unknown')return !r;
  if(filter==='again')return ['scheduled','retry'].includes(r?.state);
  return !filter||r?.state===filter;
 });
}
function judgment(r){
 return r?.accuracy?C.accuracy[r.accuracy]+' · '+C.fluency[r.fluency]:'';
}
function rosterRows(){
 const rows=filtered(),{task}=state;
 return rows.map(s=>{
  const r=C.last(task,s.id);
  return `<div class="crs-person" data-crs-sid="${E(s.id)}"><div><b>${E(student(s))}</b> ${s.boarding?chip('住宿生','pale'):''}</div>
   <span>${r?C.channels[r.channel]:s.boarding?'建议线下核实':'请核实渠道'}</span>
   <div>${chip(r?C.states[r.state]:'待核实',!r?'pale':r.state==='pass'?'':'warm')}<small>${judgment(r)}</small></div>
   ${btn('check',r?'复查记录':s.boarding?'线下补查':'登记抽查','light',s.id)}</div>`;
 }).join('')||'<p>当前条件下没有学生。</p>';
}
function mount(){
 audio.mount();
 if($('#crsCount'))$('#crsCount').textContent=filtered().length+' 人';
}
function checkDialog(sid){
 const {task,cid}=state,s=studentsOf(cid).find(s=>s.id===sid);
 if(!s)throw Error('请先核对学生名单。');
 const history=task.records.filter(r=>r.sid===sid).reverse();
 const channel=history[0]?.channel||(s.boarding?'offline':'video');
 modal('背诵抽查 · '+E(student(s)),`<p>${E(task.date+'　'+task.title)} ${s.boarding?chip('住宿生','pale'):''}</p>
 ${field('核实渠道',select('crsChannel',Object.entries(C.channels),channel,'crsChannel'))}
 ${field('本次结论',select('crsState',outcomes(channel),'','crsState'))}
 <div class="en-grid" id="crsJudgment" hidden>
 ${field('正确性',select('crsAccuracy',[['','请选择'],...Object.entries(C.accuracy)],''))}
 ${field('流利度',select('crsFluency',[['','请选择'],...Object.entries(C.fluency)],''))}</div>
 ${history.length?`<h3>历次记录</h3><div class="crs-history">${history.map(r=>`<div class="en-rev"><small>${E(new Date(r.at).toLocaleString('zh-CN'))}</small>
 <div>${C.channels[r.channel]} · ${C.states[r.state]}　${judgment(r)}</div></div>`).join('')}</div>`:'<p class="en-small">本机暂无记录。请先核实实际提交或抽查情况。</p>'}`,
 (history.length?btn('undo','撤销最近一次','danger',sid):'')+btn('saveCheck','确认登记','primary',sid),false);
}
function outcomes(channel){
 const pending=channel==='offline'?'scheduled':'received';
 return [['','请核实后选择'],[pending,C.states[pending]],['pass','抽查通过'],['retry','需再查']];
}
UI.chg.crsChannel=el=>{
 $('#crsState').innerHTML=options(outcomes(el.value),'');
 $('#crsJudgment').hidden=true;
};
UI.chg.crsState=el=>{$('#crsJudgment').hidden=!['pass','retry'].includes(el.value)};
UI.chg.crsTask=el=>{state.taskId=el.value;state.filter=state.search='';notice('');render(true)};
UI.chg.crsFilter=el=>{state.filter=el.value;notice('');render(true)};
UI.inp.crsSearch=el=>{state.search=el.value.trim();$('#crsPeople').innerHTML=rosterRows();mount()};

function action(op,id,cid,el){
 if(op==='open'){
  init(cid);
  const u=state.units.find(x=>x.clips.some(c=>c.id===id));
  if(!u)throw Error('未找到片段，请到教材听背核对。');
  UI.closeModal();state.n=u.n;state.clipId=id;state.mode='audio';go('course');
  $('#crsRoot .crs-focus')?.scrollIntoView({block:'center'});return;
 }
 if(state?.owner!==S||state.cid!==cid||!$('#crsRoot'))throw Error('班级已切换，请重新进入教材听背。');
 const {unit,task}=state,c=unit.clips.find(x=>x.id===id);
 switch(op){
 case 'editUnit':audio.pause();return editUnit();
 case 'saveUnit':C.edit(unit,v('crsTitle'),$$('#crsPicks input:checked').map(x=>x.value));return save('已保存本班的单元和考点。');
 case 'questions':audio.pause();return questions();
 case 'locate':UI.closeModal();return host.locate(id,el.dataset.index);
 case 'audio':case 'recite':
  if(op!==state.mode){audio.release();state.mode=op;state.error='';render()}return;
 case 'release':audio.release();state.error='';return render(true);
 case 'add':return clipDialog();
 case 'edit':return clipDialog(c);
 case 'preview':$('.en-error').textContent='';return audio.play(readClip(''),true);
 case 'saveClip':{
  const saved=C.saveClip(unit,readClip(id),audio.info().duration);
  state.clipId=saved.id;return save('片段时间已保存。原音频请另行保管。');
 }
 case 'unlink':
  if(c?.pid&&confirm('解除片段与原题的关联？片段时间和名称会保留。')){
   audio.pause();C.change(unit,()=>C.unlink(c));save('已解除原题关联，片段仍在本单元。');
  }return;
 case 'deleteClip':
  if(c&&confirm('删除这个复听片段？本地原音频不会改变。')){
   audio.pause();C.change(unit,()=>unit.clips.splice(unit.clips.indexOf(c),1));save('已删除片段。');
  }return;
 case 'play':return audio.play(c);
 case 'stop':return audio.pause();
 case 'newTask':return modal('新建背诵',field('背诵范围',input('crsRange','','如　Reading 第 2、3 段'))+
  field('日期',input('crsDate',todayStr(),'','date')),btn('createTask','创建','primary'),false);
 case 'createTask':
  state.taskId=C.createTask(unit,v('crsRange'),v('crsDate')).id;state.filter=state.search='';return save('已创建背诵任务，请核实提交渠道。');
 case 'deleteTask':
  if(task?.id===id&&confirm('确定删除「'+task.title+'」和这项背诵的全部抽查记录？')){
   C.change(unit,()=>unit.tasks.splice(unit.tasks.indexOf(task),1));state.filter=state.search='';save('已删除该项背诵。');
  }return;
 case 'check':return checkDialog(id);
 case 'draw':{
  const pool=filtered().filter(s=>C.last(task,s.id)?.state!=='pass');
  if(!pool.length)throw Error('所选范围没有需要抽查的学生。');
  return checkDialog(pool[Math.floor(Math.random()*pool.length)].id);
 }
 case 'saveCheck':
  C.check(unit,task,{sid:id,channel:v('crsChannel'),state:v('crsState'),accuracy:v('crsAccuracy'),fluency:v('crsFluency')});
  return save('已登记本次背诵抽查。');
 case 'undo':
  if(confirm('撤销这名学生最近一次登记？此前记录会保留。')){C.undo(unit,task,id);save('已撤销最近一次登记。')}return;
 }
}
return {view,action,mount,reset};
}
