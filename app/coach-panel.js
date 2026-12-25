/* 青笺 v2.4 · 阅读面批，按教师选择排队，计时结束不自动写入结论。 */
function createCoachPanel(host){
'use strict';
const {button,modal,options,field,student,notice,empty,render,go,v}=host;
const E=esc,C=Coaching,A=Assessment;
const btn=(op,label,kind='light',id='',disabled=false)=>button('co-'+op,label,kind,id,disabled?'disabled':'');
const date=t=>new Date(t).toLocaleDateString('zh-CN');
const check=on=>on?'checked':'';
const probe=x=>x.probe==='pass'?'复测通过':x.probe==='retry'?'复测仍错':'未复测';
const timeOptions=[[3,'3 分钟'],[4,'4 分钟'],[5,'5 分钟']];
let b,jump;
function fromLesson(p,cid,selected){
 jump={owner:S,p,cid,indices:[...selected].sort((a,b)=>a-b)};
 go('coach');
}
function reason(a){
 return (a.focus?'<b>关注</b> · ':'')+(a.all&&a.hits.length>1?'全部命中 · ':'')+
  a.hits.map(h=>`第 ${E(h.no)} 题 ${h.g}/${h.q.score}${h.probe?' · '+probe(h):''}`).join('，')+
  (a.last?'　上次 '+date(a.last.at):'　未面批');
}
function view(p,cid){
 if(jump?.owner!==S||jump?.p!==p||jump?.cid!==cid)jump=null;
 b=p&&C.build(p,cid,jump?.indices);
 if(!b)return host.followTabs('coach')+empty('还没有可面批的失分题','先在本班核对答卷，或切换到有已核对成绩的试卷。',
  button('sc-open','导入学校考试','primary')+button('tab','去答卷核对','light','sheets'));
 const {plan,watch,ranked,eligible,candidates}=b,{queue,criteria}=plan;
 const taken=plan.spent+C.used(queue),left=10-taken,others=ranked.filter(a=>!queue.some(x=>x.sid===a.s.id));
 const match=candidates.filter(a=>a.all),names=criteria.map(({i,score})=>'第 '+(p.items[i].enNo||i+1)+' 题'+(score===null?'失分':'得 '+score+' 分'));
 const head=host.followTabs('coach',btn('history','面批记录（'+b.logs.length+'）','link')+
  btn('watch','关注名单（'+watch.size+'）')+btn('filter','选题与分档','primary'));
 return head+`<div class="en-card">
  <div class="en-row"><b>${E(names.join('、'))}</b>${[plan.only&&'仅关注学生',plan.all&&'仅看交集'].filter(Boolean).join(' · ')}
  <div class="en-grow"></div>${btn('again',plan.spent?'新排一轮':'重新推荐','link')}</div>
  <p class="en-small">全部命中 ${match.length} 人，含关注学生 ${match.filter(a=>a.focus).length} 人。优先安排今天未面批、还有题未通过复测的学生，同等条件下看关注、交集、复测仍错和上次时间。</p>
  <div class="cb-budget"><div class="en-row"><strong>待面批 ${queue.length} 人 · ${taken} / 10 分钟</strong><span>${plan.spent?'已用 '+plan.spent+' 分钟 · ':''}留给记录 ${left} 分钟</span></div>
  <div class="cb-meter">${plan.spent?`<i style="width:${plan.spent*10}%;opacity:.4"></i>`:''}${queue.map(x=>`<i style="width:${x.min*10}%"></i>`).join('')}</div></div>
  ${queue.map(({sid,min},j)=>{
   const a=eligible.get(sid);
   return `<div class="cb-row" data-coach="${E(sid)}"><span class="en-number">${j+1}</span><div class="cb-main"><strong>${E(student(a.s))}</strong><div class="en-small">${reason(a)}</div></div>
    <div class="en-row cb-actions">${btn('up','上移','link',sid,!j)}${btn('down','下移','link',sid,j===queue.length-1)}${btn('remove','移出','link',sid)}
    <select class="sel" aria-label="${E(student(a.s))} 面批时长" data-chg="coachMinutes" data-sid="${E(sid)}">${options(timeOptions.filter(([n])=>n<=min+left),min)}</select>
    ${btn('open','开始面批',!j?'primary':'light',sid)}</div></div>`;
  }).join('')||'<p>本轮没有待面批学生。可从候选中加入，或调整条件后重新推荐。</p>'}
  </div>
  <section class="en-card"><div class="en-row"><h2>其他候选 · ${others.length} 人</h2><span class="en-small">${left<3?'先移出一人或缩短时长，至少留出 3 分钟。':'可直接加入本轮。'}</span></div>
  ${others.map(a=>`<div class="cb-row"><div class="cb-main"><b>${E(student(a.s))}</b><div class="en-small">${reason(a)}</div></div>
    ${btn('add','加入本轮','light',a.s.id,left<3)}</div>`).join('')}</section>`;
}
function watchDialog(){
 const roster=studentsOf(b.cid),tagged=roster.filter(s=>s.tags?.includes('重点关注'));
 modal('本班关注名单',`<p>按学号和姓名核对。本班不同试卷共用名单，保存后会重新推荐，不修改学生标签。</p>
  ${tagged.length?btn('tags','勾选标有「重点关注」的 '+tagged.length+' 人','link'):''}
  <div class="cb-watch">${roster.map(s=>`<label><input type="checkbox" data-watch="${E(s.id)}" ${tagged.includes(s)?'data-tagged':''} ${check(b.watch.has(s.id))}> ${E(student(s))}</label>`).join('')}</div>`,
  btn('saveWatch','保存关注名单','primary'));
}
function filters(){
 const {plan}=b;
 modal('选择面批题目和得分档',`<p>只列出有失分的题目。选多题时可优先或仅看同时命中的学生。</p>
  <div class="en-row cb-controls">
   <label>每人 <select id="coMin" class="sel">${options(timeOptions,plan.minutes)}</select></label>
   <label><input type="checkbox" id="coOnly" ${check(plan.only)}> 仅关注学生</label>
   <label><input type="checkbox" id="coAll" ${check(plan.all)}> 仅看交集</label>
   ${btn('clear','清空勾选','link')}</div>
  <div class="cb-picks">${b.data.map(({q,no,i,rows,n,full})=>{
   const c=plan.criteria.find(x=>x.i===i),scores=[...new Set(rows.map(r=>r.g).filter(g=>g<q.score))].sort((a,b)=>a-b);
   return `<div class="cb-row"><label class="cb-main"><input type="checkbox" data-co-pick="${i}" ${check(c)}>
     <b>第 ${E(no)} 题</b>　${n-full} 人失分 · ${E(q.enType||qtName(q.type))}
     <div class="en-small">${E(A.sufficient(q)?q.stem.slice(0,80):'原文待补')}</div></label>
    <select class="sel" aria-label="第 ${E(no)} 题得分" id="coScore${i}" data-chg="coachScore" data-i="${i}">
     ${options([['','全部失分'],...scores.map(g=>[g,'得 '+g+' 分'])],c?.score??'')}</select></div>`;
  }).join('')}</div>`,btn('apply','按条件推荐','primary'));
}
UI.chg.coachScore=el=>{el.closest('.cb-row').querySelector('input').checked=true};
UI.chg.coachMinutes=el=>change('minutes',el.dataset.sid,+el.value);
function history(){
 const members=new Map(studentsOf(b.cid).map(s=>[s.id,student(s)]));
 modal('本班面批记录',b.logs.map(x=>`<div class="cb-log"><strong>${E(members.get(x.sid))}</strong>　${date(x.at)} · ${x.min} 分钟
  <div class="en-small">${E(x.p.title)} · 第 ${E(x.indices.map(i=>x.p.items[i].enNo||i+1).join('、'))} 题</div>
  ${E(x.note||'未写备注')}</div>`).join('')||'<p>还没有已完成的面批。</p>','');
}
function guide(h){
 const {q,i,no,g,answer}=h,old=b.plan.guides.find(x=>x.i===i);
 const ask=old?.ask||(q.type==='choice'?'原文中哪个词或哪句话能支持你现在的选择？':'你能指出原文依据，并用自己的话补全答案吗？');
 return `<section class="cb-guide" data-guide="${i}"><div class="en-row"><b>第 ${E(no)} 题 · ${g} / ${q.score} 分</b>
  <span>原答　${E(answer||'待补录')}</span><span>参考　${E(A.fullKey(q)||'待补充')}</span><span class="en-small">${probe(h)}</span></div>
  ${A.sufficient(q)?`<div class="en-stem">${E(A.question(q))}</div>`:'<p>本题缺少原文，请对照纸卷，或在「试卷标注」补录原卷。</p>'}
  ${q.ana?`<p>解析　${E(q.ana)}</p>`:''}
  ${field('原文依据 · 本班本题共用',`<textarea class="ta" id="coText${i}" maxlength="1200" rows="2" placeholder="摘录原文中的关键句或标明段落位置">${E(old?.evidence||'')}</textarea>`)}
  ${field('一句追问',`<input class="inp" id="coAsk${i}" maxlength="200" value="${E(ask)}">`)}</section>`;
}
function open(sid){
 const a=b.eligible.get(sid),{min}=b.plan.queue.find(x=>x.sid===sid);
 modal('面批 · '+E(student(a.s)),`<div class="sc-facts"><strong id="coClock">${min}:00</strong>
  ${btn('timer','开始计时')}<span>到时仅提醒，记录由老师确认。</span></div>
  ${a.last?`<p>上次面批 · ${date(a.last.at)}　${E(a.last.note||'未写备注')}</p>`:''}
  ${a.hits.map(guide).join('')}
  ${field('本次个人记录',`<textarea class="ta" id="coNote" maxlength="300" rows="2" placeholder="学生找到的依据、还需跟进的地方"></textarea>`)}`,
  btn('guide','仅存提纲','light',sid)+btn('done','完成面批','primary',sid));
 let remaining=min*60000,end,timer;
 const clock=$('#coClock'),toggle=$('[data-do="co-timer"]');
 const draw=()=>{
  remaining=Math.max(0,end-Date.now());
  const seconds=Math.ceil(remaining/1000);
  clock.textContent=seconds?Math.floor(seconds/60)+':'+pad2(seconds%60):'时间到，请记录';
  if(!seconds){clearInterval(timer);toggle.disabled=true;toggle.textContent='已结束'}
 };
 toggle.onclick=()=>{
  if(timer){draw();clearInterval(timer);timer=null;if(remaining)toggle.textContent='继续计时'}
  else{end=Date.now()+remaining;timer=setInterval(draw,250);toggle.textContent='暂停'}
 };
 UI.modalCtx.onClose=()=>clearInterval(timer);
}
function change(op,sid,min){
 const plan=deepClone(b.plan),q=plan.queue,j=q.findIndex(x=>x.sid===sid);
 if(op==='minutes')q[j].min=min;
 if(op==='up'||op==='down')q.splice(j+(op==='up'?-1:1),0,q.splice(j,1)[0]);
 if(op==='remove')q.splice(j,1);
 if(op==='add')q.push({sid,min:Math.min(plan.minutes,10-plan.spent-C.used(q))});
 try{C.save(b,plan);jump=null;render(true)}
 catch(e){host.error(e)}
}
function action(op,id,p,cid){
 if(!b||b.owner!==S||b.p!==p||b.cid!==cid)throw Error('班级或试卷已变化，请重新进入面批。');
 if(op==='history')return history();
 if(op==='watch')return watchDialog();
 if(op==='tags')return $$('[data-watch][data-tagged]').forEach(el=>el.checked=true);
 if(op==='filter')return filters();
 if(op==='clear')return $$('[data-co-pick]').forEach(el=>el.checked=false);
 if(op==='open')return open(id);
 if(['minutes','up','down','remove','add'].includes(op))return change(op,id);
 const plan=deepClone(b.plan);
 let watch;
 if(op==='apply'){
  plan.criteria=$$('[data-co-pick]:checked').map(el=>{
   const i=+el.dataset.coPick,score=v('coScore'+i);
   return {i,score:score===''?null:+score};
  });
  if(!plan.criteria.length)throw Error('请至少选择一道有失分的题目。');
  plan.minutes=+v('coMin');plan.only=$('#coOnly').checked;plan.all=$('#coAll').checked;
  delete plan.queue;
 }else if(op==='saveWatch'){
  watch=$$('[data-watch]:checked').map(el=>el.dataset.watch);
  delete plan.queue;
 }else if(op==='again')delete plan.queue;
 else if(op==='guide'||op==='done'){
  const {hits}=b.eligible.get(id),indices=hits.map(h=>h.i);
  for(const i of indices){
   const evidence=v('coText'+i),ask=v('coAsk'+i);
   if(!ask)throw Error('请为每道题保留一句追问。');
   plan.guides=plan.guides.filter(x=>x.i!==i);
   plan.guides.push({i,evidence,ask});
  }
  if(op==='guide'&&v('coNote')&&!confirm('仅保存共用提纲，不记录个人备注。继续吗？'))return;
  if(op==='done'){
   const person=plan.queue.find(x=>x.sid===id);
   plan.spent+=person.min;
   plan.logs.unshift({...person,at:Date.now(),indices,note:v('coNote')});
   plan.queue=plan.queue.filter(x=>x.sid!==id);
  }
 }else return;
 C.save(b,plan,watch);jump=null;UI.closeModal();
 notice(op==='done'?'已记录面批。原卷、订正和复测结果不变。':op==='guide'?'已保存本班本题的提纲。':'已按当前条件重新推荐，可手动调整。');
 render(true);
}
return {view,action,fromLesson};
}
