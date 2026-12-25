/* 青笺 v2.4 · 本班循环默写。候选勾选和未确认的练习内容仅在当前窗口。 */
function createDictationPanel(host){
'use strict';
const {button,field,modal,student,empty,notice,v,render,go}=host;
const E=esc,D=Dictation,A=Assessment;
const btn=(op,label,kind='light',id='')=>button('di-'+op,label,kind,id);
const person=sid=>student(s.members.get(sid));
const limits={mon:'复习旧错词，可同时加入全班新词。',wed:'按标签和词尾提示可能的词形问题。预览时请核对语境、提示和目标词形。',fri:'只推荐同一学生对同一目标词至少两次写错的记录。'};
let s;
function reset(cid){
 s={cid,owner:S,day:D.nextDay(),picked:new Map(),extra:'',all:false,query:''};
}
function visible(){
 const text=s.query.toLowerCase().trim(),out=[];
 s.groups.forEach((g,i)=>{
  const groupHit=[g.key,g.wrong,...g.sources].join(' ').toLowerCase().includes(text);
  const people=g.people.filter(a=>(s.all||D.suggested(s.day,g,a))&&(groupHit||student(a.s).toLowerCase().includes(text)));
  if(people.length)out.push({i,g,people});
 });
 return out;
}
function count(){
 const ids=new Set();
 let n=0;
 for(const set of s.picked.values())for(const sid of set){n++;ids.add(sid)}
 return '勾选 '+n+' 条写法 · '+ids.size+' 人';
}
function list(){
 const rows=visible();
 if(!rows.length)return `<div class="di-none"><b>${s.groups.length?'没有符合条件的写法':'还没有可分组的实际错写'}</b>
  <p>${s.groups.length?'可调整搜索或查看全部写法。':'可直接加入新词。已有错题时，在订正任务填写实际错写，或在答题卡补录词汇题原答。'}</p>
  ${s.groups.length?btn('all','查看全部写法'):button('tab','去订正检查','light','fix')}</div>`;
 return rows.map(({i,g,people})=>{
  const chosen=s.picked.get(g.id),complete=people.every(a=>chosen?.has(a.s.id));
  return `<div class="di-group" data-group="${i}">
   <div class="en-row"><label><input type="checkbox" data-chg="diGroup" data-i="${i}" ${complete?'checked':''}>
    <strong>${E(g.wrong)}</strong> <span class="en-small">目标</span> <b>${E(g.key||'待核对')}</b></label>
    ${g.forms?'<span class="en-chip">可能是词形问题</span>':''}<span class="en-small">${people.length} 人</span></div>
   <div class="di-people">${people.map(a=>{
    const note=a.slow?' · 复测通过，暂停推荐':a.passed?' · 复测通过，低频':a.probe==='retry'?' · 复测仍错':'';
    return `<label><input type="checkbox" data-chg="diPick" data-i="${i}" data-sid="${E(a.s.id)}" ${chosen?.has(a.s.id)?'checked':''}> ${E(student(a.s))}<span> · ${a.count} 次${note}</span></label>`;
   }).join('')}</div>
   <details><summary>查看来源（${g.sources.length}）</summary>${g.sources.map(x=>`<div class="en-small">${E(x)}</div>`).join('')}</details></div>`;
 }).join('');
}
function view(cid){
 if(!studentsOf(cid).length)return host.followTabs('dict')+empty('先添加本班学生','练习与错词都按本班学生分别记录。',button('roster','批量导入名单','primary'));
 if(s?.cid!==cid||s?.owner!==S)reset(cid);
 s.members=new Map(studentsOf(cid).map(x=>[x.id,x]));
 const bank=D.bank(cid),plans=D.plans(cid);
 s.groups=bank.groups;
 const picked=new Map();
 for(const g of s.groups)for(const a of g.people)if(s.picked.get(g.id)?.has(a.s.id)){
  if(!picked.has(g.id))picked.set(g.id,new Set());
  picked.get(g.id).add(a.s.id);
 }
 s.picked=picked;
 const days=Object.entries(D.days).map(([day,label])=>button('di-day',label.split(' · ').map(x=>'<span>'+E(x)+'</span>').join(''),s.day===day?'active':'',day,'aria-pressed="'+(s.day===day)+'"')).join('');
 return host.followTabs('dict',btn('history','练习单（'+plans.length+'）')+btn('fix','查看订正','link'))+`
 <div class="di-grid"><section class="en-card"><div class="di-days">${days}</div>
 <p class="en-small">${limits[s.day]}计次按同一学生和目标词汇总，含已核对原答和确认仍错的新答。</p>
 <div class="en-row di-tools"><input class="inp" type="search" aria-label="搜索词或学生" placeholder="词、题号或学生" data-inp="diQuery" value="${E(s.query)}">
  <label><input type="checkbox" data-chg="diAll" ${s.all?'checked':''}> 全部写法</label>
  ${btn('select','选中当前结果','link')}${btn('clear','清空','link')}</div>
 <div id="diList">${list()}</div>
 <p class="en-small">复测通过后暂停推荐 7 天，之后仅周一低频复习。可在「全部写法」手动选入。${bank.missing?'另有 '+bank.missing+' 条没有可分组的写法。':''}</p>
 </section>
 <aside class="en-card"><h2>本次练习</h2><p class="en-small" id="diCount" aria-live="polite">${count()}</p>
  ${field('全班加练 · 每行一个词或短语',`<textarea class="ta" rows="5" id="diExtra" data-inp="diExtra" placeholder="library&#10;She ___ (go) to school. → goes">${E(s.extra)}</textarea>`)}
  <p class="en-small">可用「提示 → 答案」。同一目标词自动合并，新增词面向全班 ${s.members.size} 人。</p>
  ${btn('preview','预览练习单','primary')}
  <p class="en-small">确认后保存本班练习单。默写结束再登记错词，只有写错的学生进入订正。</p>
  ${plans.length?`<div class="di-last"><b>最近练习</b><p>${E(plans[0].title)}</p>${btn('show','查看练习','light',plans[0].id)}${plans[0].closed?'':btn('record','登记错词','link',plans[0].id)}</div>`:''}
 </aside></div>`;
}
function redraw(){
 $('#diList').innerHTML=list();
 $('#diCount').textContent=count();
}
function pick(g,sid,yes){
 if(!s.picked.has(g.id))s.picked.set(g.id,new Set());
 const set=s.picked.get(g.id);
 if(yes)set.add(sid);else set.delete(sid);
 if(!set.size)s.picked.delete(g.id);
}
UI.inp.diExtra=el=>{s.extra=el.value};
UI.inp.diQuery=el=>{s.query=el.value;redraw()};
UI.chg.diAll=el=>{s.all=el.checked;redraw()};
UI.chg.diPick=el=>{
 pick(s.groups[+el.dataset.i],el.dataset.sid,el.checked);
 const group=el.closest('.di-group');
 group.querySelector('[data-chg=diGroup]').checked=!group.querySelector('[data-chg=diPick]:not(:checked)');
 $('#diCount').textContent=count();
};
UI.chg.diGroup=el=>{
 const {g,people}=visible().find(x=>x.i===+el.dataset.i);
 for(const a of people)pick(g,a.s.id,el.checked);
 redraw();
};
function audience(t){
 return `<details><summary>${t.sids.length===s.members.size?'全班 ':''}${t.sids.length} 人 · 核对名单</summary>
  <div class="en-small">${E(t.sids.map(person).join('、'))}</div></details>`;
}
function preview(){
 const items=s.preview=D.draft(s.cid,s.groups,s.picked,s.extra);
 const title=D.title(s.day);
 modal('预览练习单',`<div class="sc-facts"><strong>${items.length} 题 · ${new Set(items.flatMap(x=>x.sids)).size} 人</strong>
  <span>请逐题核对提示、答案和名单。此步不生成错题。</span></div>
  ${field('默写名称',`<input class="inp" id="diTitle" maxlength="80" value="${E(title)}">`)}
  ${items.map(t=>`<div class="di-preview"><div class="en-row"><b>第 ${t.no} 题</b>${audience(t)}</div>
   ${t.wrongs.length?`<p class="en-small">实际写法　${E(t.wrongs.join('、'))}　${E(t.source)}</p>`:''}
   <div class="en-grid">${field('口述提示或例句',`<input class="inp" id="diStem${t.no}" maxlength="500" value="${E(t.stem)}" placeholder="可留空，按题号口述">`)}
   ${field('目标词或短语',`<input class="inp" id="diKey${t.no}" maxlength="120" value="${E(t.key)}" placeholder="请核实后填写">`)}</div>
   ${!t.key?'<p class="sc-warn">原题缺少参考答案，请核实目标词。</p>':''}</div>`).join('')}`,btn('confirm','确认加入练习','primary'));
}
function actions(plan){
 if(!plan.closed)return btn('record','登记错词','primary',plan.id);
 if(!plan.taskId)return '<span class="en-small">已确认无错词</span>';
 return Corrections.tasks(s.cid).has(plan.taskId)?btn('task','查看本次订正','light',plan.id):'<span class="en-small">原订正任务已移除</span>';
}
function history(){
 modal('本班练习单',D.plans(s.cid).map(plan=>`<div class="cb-row">
  <div class="cb-main"><b>${E(plan.title)}</b><div class="en-small">${D.days[plan.day]} · ${plan.items.length} 题</div></div>
  <div class="en-row cb-actions">${btn('remove','移除','danger',plan.id)}${btn('show','查看','light',plan.id)}${actions(plan)}</div></div>`).join('')||'<p>本班还没有确认过的练习单。</p>','');
}
function show(plan){
 modal('教师练习单 · '+E(plan.title),`<p>${D.days[plan.day]} · ${plan.items.length} 题。含答案与学生名单，仅供教师核对。</p>
  ${plan.items.map(t=>`<div class="di-preview"><b>${t.no}. ${E(t.key)}</b>　${E(t.stem||'按题号口述')}${audience(t)}</div>`).join('')}`,
  btn('copy','复制教师词表','light',plan.id)+actions(plan));
}
function record(plan){
 if(plan.closed)throw Error('本轮已完成登记。');
 modal('登记错词 · '+E(plan.title),`<p>请对照全班默写结果，只填实际写错的词。留空不入订正。确认后本轮关闭，请一次核对完整。</p>
  ${plan.items.map((t,j)=>`<details class="di-preview" ${j===0?'open':''}><summary>第 ${t.no} 题　${E(t.key)} · ${t.sids.length} 人 <span id="diN${t.no}"></span></summary>
   <div class="di-inputs">${t.sids.map(sid=>field(E(person(sid)),`<input class="inp" maxlength="120" data-inp="diWrong" data-no="${t.no}" data-sid="${E(sid)}" placeholder="实际错写" autocomplete="off" spellcheck="false">`)).join('')}</div></details>`).join('')}`,
  btn('clean','全对，无需订正','light',plan.id)+btn('save','确认生成订正','primary',plan.id));
}
UI.inp.diWrong=el=>{
 const n=$$('input',el.closest('details')).filter(x=>x.value.trim()).length;
 $('#diN'+el.dataset.no).textContent=n?'已填 '+n+' 条':'';
};
function action(op,id,cid){
 if(!s||s.owner!==S||s.cid!==cid)throw Error('班级已变化，请重新进入循环默写。');
 const plan=D.plans(cid).find(x=>x.id===id);
 if(op==='fix')return go('fix');
 if(op==='day'){
  if(id===s.day)return;
  if(s.picked.size&&!confirm('切换练习类型将清空勾选，保留手填的新词。继续吗？'))return;
  s.day=id;s.picked.clear();s.query='';s.all=false;return render(true);
 }
 if(op==='clear'){s.picked.clear();return redraw()}
 if(op==='all'){s.all=true;s.query='';return render(true)}
 if(op==='select'){
  for(const {g,people} of visible())for(const a of people)pick(g,a.s.id,true);
  return redraw();
 }
 if(op==='history')return history();
 if(op==='preview')return preview();
 if(op==='confirm'){
  const fresh=D.draft(cid,D.bank(cid).groups,s.picked,s.extra);
  if(JSON.stringify(fresh)!==JSON.stringify(s.preview))throw Error('名单或错词已变化，请重新预览。');
  const items=fresh.map(t=>({...t,key:v('diKey'+t.no),stem:v('diStem'+t.no)}));
  const saved=D.confirmPlan(cid,s.day,v('diTitle'),items);
  s.picked.clear();s.extra='';s.preview=null;render(true);return show(saved);
 }
 if(!plan)throw Error('找不到本班练习单，请重新打开。');
 if(op==='show')return show(plan);
 if(op==='copy')return copyText(plan.items.map(t=>t.no+'. '+(t.stem?t.stem+' → ':'')+t.key).join('\n'));
 if(op==='remove'){
  if(!confirm('移除本次练习单？已生成的独立订正和复测记录将保留。'))return;
  A.commit(()=>S.en2.dictations=S.en2.dictations.filter(x=>x!==plan));
  render(true);return history();
 }
 if(op==='record')return record(plan);
 if(op==='task'){
  if(!Corrections.tasks(cid).has(plan.taskId))throw Error('原订正任务已移除。');
  A.commit(()=>S.en2.fixTask=plan.taskId);UI.closeModal();return go('fix');
 }
 if(op==='save'||op==='clean'){
  const answers=$$('[data-inp=diWrong]').filter(el=>el.value.trim()).map(el=>({sid:el.dataset.sid,no:+el.dataset.no,wrong:el.value.trim()}));
  if(op==='clean'){
   if(answers.length)throw Error('已填写错词，请先核对记录。');
   if(!confirm('已核对本轮全员全对，关闭练习单？'))return;
   A.commit(()=>plan.closed=true);UI.closeModal();notice('已记录本轮无错词。');return render(true);
  }
  const n=new Set(answers.map(x=>x.sid)).size;
  if(n&&!confirm('已核对 '+n+' 人、'+answers.length+' 条实际错写？确认后进入订正，其余留空的学生不催交。'))return;
  D.register(plan,answers);
  UI.closeModal();notice('已为 '+n+' 人登记 '+answers.length+' 条错词，原卷成绩未改动。');go('fix');
 }
}
return {view,action};
}
