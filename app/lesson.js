/* 青笺 v2.2 · 从整班讲评进入选题布置。筛选与勾选只在当前班级、试卷内有效。 */
function createLessonPanel(host){
'use strict';
const {button,options,modal,student,empty,notice,go,review}=host;
const E=esc,A=Assessment,C=Corrections;
const btn=(op,label,kind='light',id='')=>button('lesson-'+op,label,kind,id);
const percent=n=>n==null?'—':Number(n).toFixed(2)+'%';
let state;
function view(p,cid){
 if(state?.p!==p||state?.cid!==cid||state.owner!==S)
  state={p,cid,owner:S,selected:new Set(),order:'low',filter:'',compare:{}};
 const info=markOf(p.id,cid)?.school;
 const data=state.data=Reports.byQuestion(cid,p);
 if(!data.some(x=>x.n))return empty('还没有可讲评的成绩','先导入学校成绩或核对本班答卷。',button('sc-open','导入学校考试','primary')+button('tab','去答卷核对','light','sheets'));
 const wrong=sum(data.map(x=>x.wrong)),below=sum(data.map(x=>x.n-x.full));
 return `<div class="en-row en-toolbar ls-tools"><h2>按题讲评</h2><span class="en-small">${data.length} 题 · 未满分 ${below} 人次 · 计错 ${wrong} 人次</span>
  <div class="en-grow"></div>${info?.undo?button('sc-undo','撤销上次导入','link'):''}
  <label class="en-btn light ls-upload">年级对照<input aria-label="选择年级对照表" type="file" accept=".xls,.xlsx" data-chg="lessonGrade" multiple></label>
  ${info?.groups.length?button('tab','查看订正（'+info.groups.length+' 批）','light','fix'):''}</div>
  <section class="en-card ls-panel">
   <div class="en-row ls-controls">
    <select class="sel" data-chg="lessonOrder" aria-label="题目排序">${options([['low','得分率从低到高'],['no','按题号'],['wrong','错题人数从多到少']],state.order)}</select>
    <input class="inp" type="search" placeholder="题号或题干" aria-label="查找题目" data-inp="lessonQuery" value="${E(state.filter)}">
    <div class="en-grow"></div><span id="lsCount" aria-live="polite">${summary()}</span>
    ${btn('coach','10 分钟面批')}${btn('assign','预览布置','primary')}</div>
   <p class="en-small" id="lsGrade">${E(state.hint||'可选小题分析、作答详情 XLS 或 XLSX。对照仅供本次查看，缺少年级数据时留空。')}</p>
   <div class="en-small ls-swipe">左右滑动表格查看分布，点题号查看原答。</div>
   <div id="lsRows">${table()}</div>
   <p class="en-small">仅统计已核对的原卷。选择题以填涂为准，手写原答需对照原件补录。勾选后只布置按判错规则计错且尚未布置的题。</p>
  </section>`;
}
function summary(){
 const {cid,p,selected}=state,plan=C.plan(cid,p,selected);
 return selected.size?`已选 ${selected.size} 题 · 新增 <b>${plan.people} 人 / ${plan.count} 条</b> ${btn('clear','清空','link')}`:'勾选本次订正题目';
}
function spread(x){
 if(!x.choice)return x.missing?'原答待补 '+x.missing+' 人':'已录原答 '+x.n+' 人';
 const counts=Array.from(x.answers).sort(([a],[b])=>a.localeCompare(b));
 return counts.map(([a,count])=>`<span class="${a===x.q.ans?'ls-key':''}">${E(a)} <b>${count}</b></span>`).join(' ')+(x.missing?' 待补 '+x.missing:'');
}
function table(){
 const {data,order,filter,selected,compare}=state;
 const items=data.filter(x=>!filter||x.no.includes(filter)||x.q.stem.toLowerCase().includes(filter.toLowerCase()));
 if(order==='low')items.sort((a,b)=>(a.rate??101)-(b.rate??101));
 if(order==='wrong')items.sort((a,b)=>b.wrong-a.wrong);
 if(!items.length)return '<p>没有匹配题目，请调整搜索条件。</p>';
 return `<table class="sc-table ls-table"><thead><tr><th>选题</th><th>班级得分率</th><th>年级</th><th>选项分布 / 原答</th><th>零分</th><th>部分分</th><th>满分</th><th>计错</th></tr></thead>
 <tbody>${items.map(x=>`<tr data-question="${x.i+1}">
  <td><label><input type="checkbox" data-chg="lessonPick" data-i="${x.i}" aria-label="选择第 ${E(x.no)} 题" ${selected.has(x.i)?'checked':''} ${x.wrong?'':'disabled'}></label>
   ${btn('detail','第 '+E(x.no)+' 题','link',x.i)}</td>
  <td><b>${percent(x.rate)}</b><i><i style="width:${Math.max(0,Math.min(100,x.rate||0))}%"></i></i></td>
  <td>${percent(compare[x.no]?.rate)}</td>
  <td class="ls-options">${spread(x)}</td>
  <td>${x.zero}</td><td>${x.partial}</td><td>${x.full}</td><td><b>${x.wrong}</b></td>
 </tr>`).join('')}</tbody></table>`;
}
function redraw(){ $('#lsRows').innerHTML=table() }
UI.chg.lessonOrder=el=>{state.order=el.value;redraw()};
UI.inp.lessonQuery=el=>{state.filter=el.value.trim();redraw()};
UI.chg.lessonPick=el=>{
 const i=+el.dataset.i;
 if(el.checked)state.selected.add(i);else state.selected.delete(i);
 $('#lsCount').innerHTML=summary();
};
UI.chg.lessonGrade=async el=>{
 if(!el.files.length)return;
 const s=state;
 try{
  const {compare,hint}=await SchoolGrade.read(Array.from(el.files),s.data);
  s.compare=compare;s.hint=hint;
 }catch(e){s.compare={};s.hint=e.message}
 if(s===state&&el.isConnected){$('#lsGrade').textContent=s.hint;redraw();el.value=''}
};
function detail(x){
 state.focus=x.i;
 const clips=Course.units(state.cid).flatMap(u=>u.clips).filter(c=>c.pid===state.p.id&&c.i===x.i&&Course.binding(S,state.cid,c));
 const {q,no,rows,zero,partial,full}=x,compare=state.compare[no];
 const ref=compare?.details?.length?'年级作答 · '+compare.details.join('　'):'';
 const list=rows.slice().sort((a,b)=>a.g-b.g||byNo(a.s,b.s));
 modal('第 '+no+' 题 · '+qtName(q.type),`<div class="en-stem">${E(A.question(q))}</div><p>参考答案　${E(A.fullKey(q)||'待补充')}</p>
  <div class="sc-facts"><strong>本班 ${percent(x.rate)}</strong><span>年级 ${percent(compare?.rate)}</span><span>零分 ${zero} 人</span><span>部分分 ${partial} 人</span><span>满分 ${full} 人</span></div>
  <p class="ls-options">${spread(x)}</p>${ref?'<p>'+E(ref)+'</p>':''}
  <div class="sc-scroll"><table class="sc-table"><thead><tr><th>学生</th><th>原答</th><th>得分 / ${q.score}</th><th>核对</th></tr></thead><tbody>
  ${list.map(({s,g,answer,parts})=>`<tr><td>${E(student(s))}</td><td>${E(answer||'待补录')}</td><td>${g}${parts?'<small>'+E(no==='85'&&parts.length===2&&q.score===25?'写字 '+parts[0]+' · 内容 '+parts[1]:'分项 '+parts.join(' + '))+'</small>':''}</td>
   <td>${btn('answer',answer?'查看答卷':'补录原答','link',s.id)}</td></tr>`).join('')}</tbody></table></div>`,
  clips.map((c,i)=>button('crs-open','复听片段'+(clips.length>1?' '+(i+1):''),'light',c.id,'title="'+E(c.title)+'"')).join('')+btn('locate','查看原题','primary',x.i));
}
function preview(){
 const {p,cid,selected,data}=state,plan=state.plan=C.plan(cid,p,selected);
 const nos=indices=>indices.map(i=>data[i].no).join('、');
 const list=studentsOf(cid).filter(s=>plan.rows[s.id]);
 modal('预览本次订正',`<p>${E(clsById(cid).name)} · ${E(p.title)}</p>
  <div class="sc-facts" id="lsPreview"><strong>新增 ${plan.people} 人 · ${plan.count} 条</strong><span>${E([...plan.counts].map(([i,n])=>'第 '+data[i].no+' 题 '+n+' 人').join('　'))}</span></div>
  <p>${!selected.size?'请先勾选需要订正的题目。':!plan.count?'所选题目没有尚未布置的错题。':'确认后纳入本批收件与催交清单，不会发送消息或修改成绩。'}</p>
  ${!list.length?'':`<div class="sc-scroll"><table class="sc-table"><thead><tr><th>学生</th><th>个人错题号</th><th>数量</th></tr></thead><tbody>
  ${list.map(s=>`<tr><td>${E(student(s))}</td><td>${E(nos(plan.rows[s.id]))}</td><td>${plan.rows[s.id].length}</td></tr>`).join('')}</tbody></table></div>`}`,
  plan.count?btn('confirm','确认布置','primary'):'');
}
function action(op,id,p,cid){
 if(state?.p!==p||state.cid!==cid||state.owner!==S)throw Error('班级或试卷已变化，请重新进入讲评。');
 if(op==='clear'){state.selected.clear();redraw();$('#lsCount').innerHTML=summary()}
 if(op==='detail')detail(state.data[+id]);
 if(op==='answer'){
  review(p,A.reopen(p,cid,id));
  const field=$('[data-inp="enAnswer"][data-i="'+state.focus+'"]');
  field?.focus();field?.scrollIntoView({block:'center'});
 }
 if(op==='locate'){
  UI.closeModal();go('paper');
  const el=$('#enItem'+(+id));el?.scrollIntoView({block:'center'});el?.classList.add('en-focus');
 }
 if(op==='assign')preview();
 if(op==='coach')host.coach.fromLesson(p,cid,state.selected);
 if(op==='confirm'){
  const {plan,selected}=state;
  C.assign(cid,p,selected,plan);
  selected.clear();UI.closeModal();notice('已布置 '+plan.people+' 人、'+plan.count+' 条订正。');go('fix');
 }
}
return {view,action};
}
