/* 青笺 v2.1.1 · 任课教师入口。与原工作台共用 UI、学生、试卷与错题本。 */
var Desk=(function(){
'use strict';
const A=Assessment,R=Reports,E=esc,I=ICON;
let state={},owner,job,editSheet,preview=new Map();
const main=()=>UI.page==='english'||UI.page==='insights',cls=()=>curCls(),cid=()=>cls()?.id||'',roster=()=>studentsOf(cid());
const allPapers=()=>papersSorted().filter(p=>!S.demo||p.sub==='英语'||p.enOrder||p.id===state.pid);
const paper=()=>paperById(state.pid);
const button=(action,label,kind='light',id='',extra='')=>`<button type="button" data-act="en" data-do="${action}" data-id="${E(id)}" class="en-btn ${kind}" ${extra}>${label}</button>`;
const options=(pairs,cur)=>pairs.map(([v,l])=>`<option value="${E(v)}"${String(v)===String(cur)?' selected':''}>${E(l)}</option>`).join('');
const select=(name,pairs,cur,title)=>`<select class="sel" data-chg="en" data-k="${name}" aria-label="${title}">${options(pairs,cur)}</select>`;
const chip=(s,c='')=>`<span class="en-chip ${c}">${E(s)}</span>`;
const student=s=>[s.no,s.name].filter(Boolean).join(' ');
const field=(label,inner)=>`<label class="en-field"><b>${label}</b>${inner}</label>`;
const input=(id,value='',placeholder='',type='text')=>`<input class="inp" id="${id}" value="${E(value)}" type="${type}" placeholder="${E(placeholder)}">`;
const area=(id,value='',ph='',rows=3)=>`<textarea class="ta" id="${id}" rows="${rows}" placeholder="${E(ph)}">${E(value)}</textarea>`;
const v=id=>$('#'+id)?.value.trim()||'';
const cancel='<button class="btn btn-light" data-act="modal-close">取消</button>';
const modal=(title,body,foot,wide=true)=>UI.modal({title,body:body+'<div class="en-error" role="alert"></div>',foot:cancel+foot,wide,cls:'en-dialog',noFocus:true});
const empty=(title,hint,cta)=>`<div class="en-empty en-card"><h2>${title}</h2><p>${hint}</p>${cta}</div>`;
function notice(s,bad=false){state.msg=s;state.bad=bad}
function error(e){
 const s=String(e.message||e).split(S.settings.ai.key||'\0').join('***').replace(/sk-[\w.-]{4,}/ig,'[隐藏]').slice(0,250);
 // 保存失败会还原整个 S。重建清单，避免继续操作回滚前的学生和文件引用。
 if(main()&&owner!==S){
  const tab=state.tab;
  UI.closeModal();reset();state.tab=tab;notice(s,true);render(true);return;
 }
 const el=$('.en-error');if(el){el.textContent=s;el.scrollIntoView({block:'nearest'})}
 else{notice(s,true);render();UI.toast(s,4500)}
}
function tick(msg){const box=$('#enBusy');if(box)box.innerHTML=`<span class="spin"></span>${E(msg)}${button('stop','停止','link')}`}
async function run(msg,fn){
 if(job)return;
 job=new AbortController();
 const who=S,dialog=$('.en-dialog'),part=dialog?.querySelector('.modal-body'),cleanup=UI.modalCtx?.onClose;
 if(dialog){UI.modalCtx.onClose=()=>{job?.abort();cleanup?.()};dialog.querySelector('.modal-foot').inert=true;part.inert=true;dialog.insertAdjacentHTML('beforeend','<div id="enBusy"></div>')}
 else if($('#enRoot')){$('#enRoot').inert=true;$('#enRoot').insertAdjacentHTML('beforebegin','<div id="enBusy"></div>');$('#enScroll').scrollTop=0}
 tick(msg);
 try{
  await fn(job.signal);if(who!==S)return;
  if(dialog&&UI.modalCtx)UI.modalCtx.onClose=cleanup;
  UI.closeModal();render();
 }finally{
  job=null;
  $('#enBusy')?.remove();if(dialog){if(dialog.isConnected&&UI.modalCtx)UI.modalCtx.onClose=cleanup;dialog.querySelector('.modal-foot').inert=false;part.inert=false}
  if($('#enRoot'))$('#enRoot').inert=false;
 }
}
const service=()=>E(AIC.label())+' · 识图 '+E(AIC.vmodel());
const privacy=()=>`<div class="en-msg">${I.lock}<div>文字会替换已登记的姓名。图片和扫描页无法自动打码，请先遮挡姓名、联系方式等隐私。AI 将接收所选内容并可能计费。<br>${service()}　${button('settings','AI 设置','link')}</div></div>`;
const consent=label=>confirm(label+'\n服务商为 '+AIC.label()+'，视觉模型为 '+AIC.vmodel()+'。请确认图片、文本已去除不必要的个人信息。请求可能重试并计费。继续吗？');
const fixes=createCorrectionPanel({button,chip,field,options,student,modal,empty,input,area,v,notice,render,privacy,run,tick,consent,choose,running:()=>!!job});
const school=createSchoolImport({button,options,modal,notice,render,go,choose,student});
const followTabs=(tab,tools='')=>`<div class="en-row en-toolbar cb-tools"><div class="cb-tabs">
 ${button('tab','10 分钟面批',tab==='coach'?'active':'','coach')}
 ${button('tab','循环默写',tab==='dict'?'active':'','dict')}</div>${tools}</div>`;
const followHost={button,options,modal,student,empty,notice,go,render,field,v,error,followTabs};
const coach=createCoachPanel(followHost);
const dictation=createDictationPanel(followHost);
const lesson=createLessonPanel({button,options,modal,student,empty,notice,go,review,coach});
const cards=createCardPanel({button,options,student,modal,notice,render,area,field,input,empty,chip});
const tracking=createTrackingPanel({button,options,student,modal,notice,render,empty});
const course=createCoursePanel({button,options,student,modal,notice,render,go,field,input,v,empty,chip,locate});
function reset(){
 course.reset();
 owner=S;English.setup(S);preview.clear();editSheet=null;fixes.reset();cards.reset();
 state={pid:S.en2.pid||'',tab:'paper',sid:'',focus:'',range:'',practice:'paper',recipient:'',version:'student',filter:'',root:'',msg:'',bad:false};
}
function detach(pid,c){
 Course.detach(pid,c);
 Tracking.detach(pid,c);
 for(const m of S.marks)if(m.pid===pid&&(!c||c===m.cid)){delete m.school;delete m.cards;delete m.coach}
 Corrections.removeReceipts(v=>v.kind==='paper'&&v.scope===pid&&(!c||v.cid===c));
 Corrections.removeReceipts(v=>v.kind==='group'&&!S.marks.some(m=>m.cid===v.cid&&m.school?.groups.some(g=>g.id===v.scope)));
 if(S.en2)S.en2.pending=S.en2.pending.filter(x=>x.pid!==pid||c&&x.cid!==c);
 for(const q of S.ew||[])if(q.origin.startsWith(pid+'#')&&(!c||q.cid===c)){q.origin='';delete q.linked;for(const r of q.rows)delete r.correctionDraft}
}
function choose(p){
 S.en2.fixTask='';
 state.pid=p?.id||'';S.en2.pid=state.pid;state.filter='';state.recipient='';state.practice='paper';state.focus='';save(true);
}
function go(tab){
 state.tab=tab;
 if(tab==='stats'&&UI.page!=='insights')UI.go('insights');
 else if(tab!=='stats'&&UI.page!=='english')UI.go('english');
 else render();
}
function banner(p,board){
 if(state.tab==='track'||state.tab==='course')return '';
 const rosterCount=roster().length,n=p?.items.length||0,kp=p?.items.filter(q=>q.kp.length).length||0;
 const reviews=p?A.verified(p,cid()).length:0,wait=p?A.pending(p,cid()).length:0;
 const stats=state.tab==='stats',tree=state.tab==='tree',t=tree?English.tree():null;
 const row=board?board.metrics:stats?null:tree?[['一级领域',t.roots.length],['二级主题',t.groups.length],['三级考点',t.leaves.length]]:[['已标注',kp+'<small> / '+n+' 题</small>'],['待核对',wait+'<small> 份</small>'],['已归档',reviews+'<small> / '+rosterCount+' 人</small>']];
 const paperOpts=allPapers().map(q=>[q.id,q.title+(window.innerWidth<680?'':'　·　'+(q.date||''))]);
 return `<div class="en-banner"><div class="en-hero">
 <div class="en-kicker">${board?'ENGLISH　/　CORRECTIONS':tree?'ENGLISH　/　KNOWLEDGE':stats?'ENGLISH　/　PROGRESS':'ENGLISH　/　ASSESSMENT'} ${S.demo?'<span>示例数据</span><button class="en-leave" data-act="demo-clear">开始录入我的班级</button>':''}</div>
 ${board?board.picker:tree?'<h2>初中英语知识点树</h2>':stats?select('range',[['','全部英语试卷'],...paperOpts.filter(([id])=>/英语|english/i.test(paperById(id).sub)||paperById(id).enOrder)],state.range,'统计范围'):p?select('paper',paperOpts,p.id,'当前试卷'):'<h2>从第一份英语试卷开始</h2>'}
 ${stats?'<p>仅统计已核对作答，切换班级或试卷可查看对应数据。</p>':`<div class="en-metrics">${row.map(([s,v])=>`<div><span>${s}</span><strong>${v}</strong></div>`).join('')}</div>`}</div>
 <svg viewBox="0 0 310 150" aria-hidden="true" class="en-art"><path d="M0 124Q40 92 87 97T174 78T310 60V150H0Z" fill="var(--brand)" opacity=".08"/>
 <path d="M0 83C55 88 56 34 74 50S21 73 52 42S116 46 131 18" stroke="var(--brand)" stroke-width="1.5" stroke-dasharray="4 5" fill="none"/>
 <g stroke="var(--brand)" stroke-width="2" stroke-linejoin="round"><path d="m111 11 57-6-43 33 2-16Z" fill="#fff"/><path d="m127 22 41-17-34 22-9 11Z" fill="#a1cbb9"/>
 <rect x="47" y="121" width="99" height="14" rx="6" fill="#fffdf6"/><rect x="59" y="105" width="84" height="16" rx="6" fill="#f8bd68"/><path d="M66 100 74 68 123 78 118 106Z" fill="#fffdf6"/></g>
 <text x="80" y="94" font-size="21" font-family="Georgia" font-style="italic" fill="var(--brand)" transform="rotate(8 80 94)">Aa</text>
 <g fill="#000"><circle cx="200" cy="54" r="29"/><circle cx="214" cy="24" r="13"/><path d="M149 138Q153 85 199 85T248 138Z"/></g>
 <g stroke="var(--brand)" stroke-linejoin="round" stroke-width="2.5"><path d="m137 79 64 18 64-18-11 55-53 6-54-6Z" fill="var(--brand)"/><path d="M145 71Q173 70 201 92Q230 71 257 71L247 126Q223 123 201 135Q179 124 154 126Z" fill="#fffdf5"/><path d="M201 92V135M157 86Q175 87 191 98M160 97Q176 98 191 108M210 98Q227 86 244 86M210 108Q229 97 242 98" stroke-width="1.2"/><path d="M36 137H284"/></g>
 <g fill="#000"><circle cx="149" cy="113" r="10"/><circle cx="254" cy="113" r="10"/></g><path d="M267 24q1 11 12 12-11 1-12 12-1-11-12-12 11-1 12-12" fill="#e3a23d"/></svg></div>`;
}
function render(keep=false){
 if(!main())return;
 if(owner!==S)reset();
 if(UI.page==='insights')state.tab='stats';else if(state.tab==='stats')state.tab='paper';
 const old=$('#enScroll')?.scrollTop||0;
 const papers=allPapers();
 if(!paper())state.pid=(papers.find(p=>p.cids.includes(cid())&&p.sub==='英语')||papers[0])?.id||'';
 const p=paper(),tab=state.tab;
 if(tab!=='course'||!cls())course.reset();
 const board=tab==='fix'&&cls()?fixes.prepare(cid(),p,papers):null;
 let content='';
 if(tab==='tree')content=treeView();
 else if(!cls())content=empty('请先添加任教班级','班级和学生名单由全部功能共用。',button('classes','设置班级','primary'));
 else if(tab==='stats')content=R.analytics({cid:cid(),pid:state.range,sid:state.sid,k:state.focus,select,button});
 else if(tab==='track')content=tracking.view(cid());
 else if(tab==='course')content=course.view(cid());
 else if(tab==='practice')content=practiceView(p);
 else if(board)content=fixes.view();
 else if(tab==='coach')content=coach.view(p,cid());
 else if(tab==='dict')content=dictation.view(cid());
 else if(!p)content=empty('导入原卷和参考答案','可以选择 Word、PDF、照片或直接粘贴。试卷只需分析一次，其他班也能复用。',button('upload',I.up+' 导入试卷','primary')+button('manual','手动建卷'));
 else if(tab==='lesson')content=lesson.view(p,cid());
 else if(tab==='cards')content=cards.view(p,cid());
 else content=tab==='paper'?paperView(p):sheetView(p);
 $('#main').innerHTML=`<div class="scroll" id="enScroll"><div id="enRoot">
 <header class="en-row"><h1>${tab==='stats'||tab==='track'?'英语学情':'英语批改台'}</h1>${cls()?select('class',S.classes.map(c=>[c.id,c.name]),cid(),'任教班级'):''}<div class="en-grow"></div>
 ${select('skin',[['jade','浅青'],['sky','晴蓝'],['tea','暖杏']],S.en2.skin||'jade','界面配色')}
 ${button('settings',I.spark+(AIC.ready()?' AI 已配置':' 设置 AI'),'light')}
 ${cls()?button('sc-open',I.grid+' 导入学校考试','light')+button('upload',I.plus+' 导入试卷','primary'):''}</header>
 <nav class="en-tabs">${[
  ['paper','试卷标注',I.doc],['sheets','答卷核对',I.check],['cards','答题卡',I.doc],['lesson','讲评布置',I.grid],
  ['coach','面批与默写',I.users],['fix','AI 订正检查',I.spark],['stats','学情分析',I.chart],['track','跨卷跟踪',I.target],
  ['practice','个性化练习',I.edit],['course','教材听背',I.book],['tree','知识点树',I.kb]
 ].map(([k,label,ic])=>button('tab',ic+label,(tab==='dict'?'coach':tab)===k?'active':'',k)).join('')}</nav>
 ${state.msg?`<div class="en-msg ${state.bad?'bad':''}"><div class="en-grow">${E(state.msg)}</div>${button('hide','关闭','link')}</div>`:''}
 ${cls()&&!roster().length?`<div class="en-msg">${I.users} 当前班级还没有学生。${button('roster','批量导入名单 →','link')}</div>`:''}
 ${cls()&&tab!=='dict'?banner(p,board):''}${content}</div></div>`;
 if(keep)$('#enScroll').scrollTop=old;
 if(tab==='cards'&&$('#caRoot'))cards.mount();
 if(tab==='course'&&$('#crsRoot'))course.mount();
}
function paperView(p){
 const need=p.items.filter(q=>!q.kp.length).length;
 const items=p.items.map((q,i)=>({q,i})).filter(({q})=>!state.filter||!q.kp.length||!q.ans||!A.sufficient(q));
 return `<div class="en-row en-toolbar"><h2>逐题标注</h2>${chip(p.items.length+' 题 · '+paperTotal(p)+' 分','pale')}${select('filter',[['','全部试题'],['todo','缺少信息']],state.filter,'试题筛选')}<div class="en-grow"></div>${button('manual','手动建卷','link')}${button('editItem',I.plus+' 加题','light',p.items.length)}
 ${p.items.some(q=>!A.sufficient(q))?button('attach','补录原卷'):''}${need?button('fill',I.spark+' 补全知识点 ('+need+')'):''}${button('toReview','批量收答卷 '+I.fwd,'primary')}</div>
 ${items.map(({q,i})=>`<article class="en-card en-question" id="enItem${i}"><div class="en-number">${E(q.enNo||i+1)}</div><div class="en-grow">
 <div class="en-row">${chip(q.enType||qtName(q.type),'pale')}<span class="en-small">${QDIFF[q.diff]}　·　${q.score} 分</span><div class="en-grow"></div>${button('editItem',I.edit+' 编辑','link',i)}</div>
 <div class="en-stem">${E(q.stem||'缺少原题，请补充题干')}</div>${q.opts.length?`<div class="en-opts">${q.opts.map((o,j)=>`<span>${OPT_L[j]}. ${E(o)}</span>`).join('')}</div>`:''}
 <div class="en-row">${q.kp.map(k=>chip(k)).join('')||chip('考点待补充','warm')}<span class="en-answer">参考答案　<b>${E(A.fullKey(q)||'待补充')}</b></span></div>
 ${q.ana?`<details><summary>解题思路</summary><p>${E(q.ana)}</p></details>`:''}</div></article>`).join('')||empty('当前没有题目',state.filter?'已完成标注，可切换到全部试题。':'可手动添加第一道题。',state.filter?button('resetFilter','全部试题'):button('editItem','添加题目','primary',0))}`;
}
function files(id,title){
 return field(title,`<input type="file" multiple id="${id}" accept=".docx,.pdf,.txt,.xlsx,image/*" class="en-file">`);
}
function importDialog(){
 modal('导入试卷与参考答案',`<div class="en-grid">${field('试卷名称',input('enTitle','','默认使用文件名'))}${field('考试日期',input('enDate',todayStr(),'','date'))}
 <div>${files('enExam','原卷 · 可多选')}${area('enExamText','','或粘贴题目，每题以 1. 这样的题号开头',5)}</div>
 <div>${files('enKeys','参考答案 · 可多选')}${area('enKeyText','','或粘贴答案，如 1. B　2. A。原卷含答案可留空',5)}</div></div>
 <p class="en-small">支持 Word（.docx）、PDF、图片和文本。原卷在前，答案在后。建议一题一个编号。本地解析适用于排版规范的文字卷。</p>${privacy()}`,button('parse','本地解析')+button('analyze',I.spark+' AI 拆题与标注','primary'));
}
function editQuestion(p,i){
 const q=p.items[i]||normQ({type:'choice',sub:'英语',score:1}),t=English.tree();
 const opts=new Set(English.tags(q.kp,false,t));
 const checks=(name,selected)=>`<label class="en-pick"><input type="checkbox" value="${E(name)}" ${selected?'checked':''}>${E(name)}</label>`;
 modal('编辑试题与考点',`<div class="en-row en-fields">
 ${field('原题号',input('eqNo',q.enNo||i+1))}${field('教学题型',input('eqKind',q.enType||qtName(q.type)))}${field('判分方式','<select class="sel" id="eqType">'+options(QT.map(o=>[o.id,o.t]),q.type)+'</select>')}
 ${field('分值',input('eqScore',scoreText(q)))}${field('难度','<select class="sel" id="eqDiff">'+options([[1,'基础'],[2,'中档'],[3,'较难']],q.diff)+'</select>')}</div>
 ${field('题干与必要材料',area('eqStem',q.stem,'请保留阅读段落等作答所需材料'))}
 <div class="en-grid">${field('选项 · 每行一项',area('eqOpts',q.opts.join('\n')))}${field('参考答案 · 选择题只填字母',area('eqKey',q.ans))}</div>
 ${field('中文解题思路',area('eqAna',q.ana,'',2))}
 <div class="en-row"><b>知识点 · 可多选，最多 6 个</b><input class="inp" id="eqFind" data-inp="enFind" placeholder="搜索考点或别名"></div>
 <div class="en-picks" id="eqPicks">${[...opts].map(k=>checks(k,true)).join('')}${t.leaves.filter(n=>!opts.has(n.name)).map(n=>checks(n.name,false)).join('')}</div>
 <div class="en-grid">${field('新考点所属主题','<select id="eqGroup" class="sel">'+options(t.groups.map(n=>[n.id,kbNode(n.pid).name+' · '+n.name]),'')+'</select>')}${field('新建并选用（可留空）',input('eqNew'))}</div>`,
 (p.items[i]?button('dropQ','删除本题','danger',i):'')+button('saveQ','保存标注','primary',i));
}
function treeView(){
 const t=English.tree(),root=t.roots.find(n=>n.id===state.root)||t.roots[0];
 const edit=n=>button('editNode',I.edit,'link',n.id,'aria-label="编辑'+E(n.name)+'"');
 return `<div class="en-row en-toolbar"><h2>知识体系</h2><div class="en-grow"></div>${button('addNode','＋ 一级领域')}${button('kb','打开完整知识库 →','link')}</div>
 <div class="en-tree"><div class="en-card en-branches">${t.roots.map((n,i)=>button('root',`<small>${pad2(i+1)}</small> ${E(n.name)}`,n===root?'active':'',n.id)).join('')}</div>
 <div class="en-card">${root?`<div class="en-row"><h2>${E(root.name)}</h2>${edit(root)}<div class="en-grow"></div>${button('addNode','＋ 二级主题','light',root.id)}</div>
 <p class="en-small">点击下方考点可改名或添加别名。改名会同步更新相关题目。</p>
 ${kbKids(root.id).map(m=>`<section class="en-group"><div class="en-row"><h3>${E(m.name)}</h3>${edit(m)}${button('addNode','＋ 三级考点','link',m.id)}</div>
 ${kbKids(m.id).map(n=>button('editNode',E(n.name),'tagbtn',n.id,'title="'+E(n.alias.join('、'))+'"')).join('')}</section>`).join('')}`:'请添加一级领域。'}</div></div>`;
}
function sheetView(p){
 const ds=A.pending(p,cid()),m=A.marked(p,cid()),ss=roster();
 const old=ss.filter(s=>m[s.id]&&!m[s.id].rv&&!ds.some(d=>d.sid===s.id&&d.editing)),done=ss.filter(s=>m[s.id]?.rv);
 const row=(d,pending)=>{
  const s=ss.find(s=>s.id===d.sid),missing=p.items.filter((q,i)=>!Number.isFinite(d.g[i])).length;
  const conflict=pending&&d.sid&&(ds.filter(x=>x.sid===d.sid).length>1||m[d.sid]&&!d.editing);
  const peek=p.items.map((q,i)=>({q,i})).filter(({q,i})=>!Number.isFinite(d.g[i])||d.g[i]<q.score);
  const note=peek.slice(0,5).map(({q,i})=>(q.enNo||i+1)+'题 '+(d.a[i]||'—').slice(0,14)+(d.g[i]==null?' 待判':'')).join('　')+(peek.length>5?' 等 '+peek.length+' 题':'');
  const title=!s?'待认领':conflict?'已有答卷':missing?'缺 '+missing+' 项':pending?'待核对':d.rv?'已归档':'尚未归档';
  return `<div class="en-sheet"><div class="en-row">${s?stuAva(s,31):I.userplus}<div><b>${E(s?student(s):d.label||'未识别学生')}</b>${pending&&s&&d.label?'<small>'+E(d.label)+'</small>':''}${pending?'<small class="en-peek">'+E(note||'各题均满分')+'</small>':''}</div></div>
  ${chip(title,conflict||!s||missing?'warm':pending?'pale':'')}<span>${rowTotal(p,d)??'—'} / ${paperTotal(p)} 分</span><div>${button(pending?'review':'reopen',pending?'核对答卷':'查看与改判','link',pending?d.id:d.sid)}${pending?button('discard','移除','danger',d.id):''}</div></div>`;
 };
 return `<div class="en-row en-toolbar"><h2>待核对　${ds.length}</h2><div class="en-grow"></div>${button('legacy','原批改表','link')}${button('table',I.grid+' 粘贴答案表')}${button('sheets',I.up+' 批量上传答卷','primary')}</div>
 ${ds.length?`<div class="en-card"><div class="en-row"><p class="en-small en-grow">点击姓名旁的核对按钮，检查身份、答案与得分。已存在的成绩需单独确认覆盖。</p>${button('confirmAll','整批核对无误并归档','primary')}</div>${ds.map(d=>row(d,true)).join('')}</div>`:!done.length&&!old.length?empty('等待学生答卷','上传按学号命名的答卷，或下载模板填入答案。在老师核对前，成绩不会计入学情。',button('template',I.down+' 下载答题模板')):''}
 ${old.length?`<div class="en-card"><div class="en-row"><h2>原批改记录 · ${old.length} 人</h2>${button('archiveOld','确认完整记录并归档','light')}</div>${old.map(s=>row({...m[s.id],sid:s.id},false)).join('')}</div>`:''}
 ${done.length?`<div class="en-card"><div class="en-row"><h2>已核对 · ${done.length} 人</h2><div class="en-grow"></div>${button('syncOld','同步历史错题')}${button('checkFix',I.spark+' 检查订正') }${button('tab','去配练习 →','link','practice')}</div>${done.map(s=>row({...m[s.id],sid:s.id},false)).join('')}</div>`:''}`;
}
function review(p,d){
 editSheet=deepClone(d);
 const imgs=preview.get(d.id);
 const sopts=roster().map(s=>[s.id,student(s)]);
 modal('核对答卷',`<div class="en-row"><b>归属学生</b><select class="sel" id="enWho" ${d.editing?'disabled':''}>${options([['','请选择学生'],...sopts],d.sid)}</select>${chip(d.label||'本机记录','pale')}<div class="en-grow"></div><b id="enTotal">${rowTotal(p,d)??'—'} / ${paperTotal(p)} 分</b></div>
 ${imgs?`<details><summary>查看本次答卷原件</summary><div class="en-original">${imgs.images.map(u=>`<img src="${u}" alt="答卷">`).join('')}${E(imgs.body)}</div></details>`:''}
 <label class="chk" style="margin-top:12px"><input type="checkbox" data-chg="enFlagged">只看失分、未判和主观题</label>
 <p class="en-small">${d.school?'校方成绩 · 补录原答保留原分。如需改判，请单独修改分数。':'改答后会重新判分，也可以直接改分。'}没有看清的作答请核实后填写，教师观察只写有依据的内容。</p>
 ${p.items.map((q,i)=>`<div class="en-rev"><div class="en-small">第 ${E(q.enNo||i+1)} 题　·　${E(q.enType||qtName(q.type))}</div>
 <details><summary>${E(q.stem.slice(0,64)||'题干待补充')}</summary><div class="en-stem">${E(A.question(q))}</div></details><div class="en-answer">参考答案　${E(A.fullKey(q)||'待补充')}</div>
 <div class="en-row en-fields">${field('学生作答',`<textarea rows="1" class="ta" data-inp="enAnswer" data-i="${i}">${E(d.a[i])}</textarea>`)}${field('得分 / '+q.score,`<input class="inp" type="number" step="0.5" id="enG${i}" data-inp="enScore" data-i="${i}" value="${d.g[i]??''}" placeholder="待核实">`)}${field('教师观察',`<input class="inp" data-inp="enObs" data-i="${i}" value="${E(d.obs?.[i])}" placeholder="选填">`)}</div></div>`).join('')}`,
 (!d.editing?button('saveReview','暂存修改'):'')+button('confirmOne','核对无误并归档','primary'));
}
function practiceView(p){
 const sid=state.recipient,pid=state.practice==='paper'&&p?p.id:'',students=roster();
 const rows=R.records(cid(),pid,sid);
 const need=rows.filter(o=>!o.pair).length,todo=rows.filter(o=>o.pair&&!o.r.review).length;
 const index=new Map();
 for(const x of rows){if(!index.has(x.r.sid))index.set(x.r.sid,[]);index.get(x.r.sid).push(x)}
 const m=students.filter(s=>!sid||s.id===sid);
 return `<div class="en-card"><div class="en-row"><h2>按错因配题</h2><div class="en-grow"></div>
 ${p?select('practice',[['paper','当前试卷'],['all','全部错题']],state.practice,'练习范围'):''}
 ${select('recipient',[['','全班 · 每人一份'],...students.map(s=>[s.id,student(s)])],sid,'发放对象')}</div>
 <div class="en-row en-toolbar">${chip(rows.length+' 条个人错题')}${chip('待配题 '+need,need?'warm':'pale')}${chip('待核对 '+todo,todo?'warm':'pale')}<div class="en-grow"></div>${button('notebook','核对与修改','link',sid)}${need?button('generate',I.spark+' 补齐双题练习'):''}</div>
 <div class="en-msg"><div>每道错题配 1 道基础巩固和 1 道情境迁移。无个人错题的学生使用班级共练或原卷回顾。<br>学生版只含练习，教师版另起一页附答案和中文解析。请先核对 AI 草稿。</div></div>
 <div class="en-row">${select('version',[['student','学生版 · 无答案'],['teacher','教师版 · 答案解析']],state.version,'版本')}${button('download',I.down+(need?' 配题并':' ')+(sid?'导出 DOCX':'导出全班 ZIP'),'primary')}${button('print',I.print+' A4 打印')}</div></div>
 <div class="en-card"><h2>发放清单 · ${m.length} 人</h2>
 ${m.map(s=>{const data=index.get(s.id)||[];return `<div class="en-sheet"><b>${E(student(s))}</b>${chip(data.length?data.length+' 道错题':'班级共练',data.length?'':'pale')}<span>${data.length?(data.filter(x=>x.pair).length+' / '+data.length+' 组就绪'):'—'}</span>${button('notebook','打开个人题本 →','link',s.id)}</div>`}).join('')}</div>`;
}
function needRoster(p){
 if(!p?.items.length)throw Error('请先添加题目。');
 if(!roster().length)throw Error('先在学生名单中导入本班学生。');
}
function template(p){
 needRoster(p);
 const safe=s=>/^[=+\-@]/.test(s)?"'"+s:s;
 downloadFile('青笺-答卷模板.csv',toCSV([['学号','姓名',...p.items.map((q,i)=>safe(q.enNo||String(i+1)))],...roster().map(s=>[safe(s.no||''),safe(s.name),...p.items.map(()=>'')])]),'text/csv;charset=utf-8');
}
async function batch(p){
 const files=Array.from($('#enSheets').files),per=+v('enPer');
 if(!files.length)throw Error('请选择答卷文件。');
 if(files.length%per)throw Error('总文件数与每人份数不匹配，请检查所选文件。');
 if(!consent('按文件顺序每 '+per+' 个文件合为一人，共 '+files.length/per+' 份。发送答卷和判分所需内容，不发送班级名单或文件名。'))return;
 await run('读取答卷',async signal=>{
  let ok=0,dup=0,errors=[];
  for(let i=0;i<files.length&&!signal.aborted;i+=per){
   tick('正在识别答卷　'+(1+i/per)+' / '+files.length/per);
   try{
    const item=await A.readSheet(p,cid(),files.slice(i,i+per),signal);
    if(!item||!A.commit(()=>A.enqueue(p,item.d))){dup++;continue}
    preview.set(item.d.id,{images:item.images,body:item.body});ok++;
   }catch(e){
    if(signal.aborted)break;
    errors.push(files[i].name+' · '+(e.status?'接口请求失败 HTTP '+e.status:QJ.failMsg(e)));
    if([401,402,403,404].includes(e.status)||errors.length>=3)break;
   }
  }
  notice('已加入 '+ok+' 份，跳过重复 '+dup+' 份。'+(signal.aborted?'已停止。':'')+(errors.length?'未完成 '+(files.length/per-ok-dup)+' 份。'+errors.join(' / '):''),!!errors.length);
 });
}
async function practice(action,p){
 const pid=state.practice==='paper'&&p?p.id:'',sid=state.recipient,teacher=state.version==='teacher';
 if(!IMG.loaded)throw Error('正在读取本地练习，请稍等。');
 if(S.en2.pending.some(d=>d.cid===cid()&&(!pid||d.pid===pid)&&(!sid||d.sid===sid||!d.sid))&&!confirm('仍有待核对答卷。将仅使用已归档的错题，无个人错题的学生会收到班级共练。继续吗？'))return;
 const list=R.records(cid(),pid,sid),{groups,blocked}=R.generationPlan(list);
 if(blocked.length)throw Error('有 '+blocked.length+' 条错题缺少题干、答案或考点。请先补充，或在个人题本手动配题。');
 const online=groups.filter(g=>!g.cache).length;
 if(online&&!AIC.ready())throw Error('需要联网配题，请在 AI 设置中测试连接，或在个人错题本中手动配题。');
 if(online&&!consent('需生成 '+online+' 组双题练习，复用 '+(groups.length-online)+' 组。仅提交脱敏后的题目、参考答案、考点、实际作答与教师观察。'))return;
 await run('准备练习',async signal=>{
  if(groups.length)await R.generate(groups,signal,tick);
  if(action==='generate'){notice('练习已保存。请打开个人题本核对答案和中文解析。');return}
  const docs=R.documents(cid(),pid,sid,teacher);
  if(docs.some(d=>d.work.some(w=>!w.review))&&!confirm('包含尚未核对的 AI 练习。可以先打开个人错题本核对。继续生成供检查的文件吗？'))return;
  R.output(docs,action,!!sid);notice('已为 '+docs.length+' 位学生准备'+(teacher?'教师解析版':'学生无答案版')+'练习。');
 });
}
// 答案卡只有标准答案时，先按原题号对照原卷。拒绝错位或覆盖原成绩。
let attachment=null;
function attachDialog(p){
 const sources=S.papers.filter(x=>x!==p&&x.items.length===p.items.length&&x.items.every(A.sufficient));
 modal('为已批改的答案卡补录原卷',
  '<p>原记录缺少题干，单凭答案无法判断考点。选择相同题量的现有试卷，或上传对应原卷。保留原有答案、判分规则、成绩和已标考点。</p>'+
  (sources.length?field('复用已分析的试卷','<select class="sel" id="enSource">'+options([['','从文件或文字识别'],...sources.map(x=>[x.id,x.title])],'')+'</select>'):'')+
  files('enAttach','上传对应的原卷')+area('enAttachText','','也可以粘贴原卷文字')+privacy(),button('matchSource','按题号匹配','primary'));
}
async function matchSource(p){
 const other=paperById(v('enSource'));
 const fs=Array.from($('#enAttach').files),body=v('enAttachText');
 if(!other&&!fs.length&&!body)throw Error('请选择原卷。');
 if(!other&&!consent('仅发送原卷及对应题号和标准答案，不含学生作答和成绩。'))return;
 let plan,hash;
 await run('正在按题号核对原卷',async signal=>{
  let items=other?.items;
  if(!items){
   const a=await A.extract(fs,body);
   const b={body:p.items.map((q,i)=>(q.enNo||i+1)+'. '+q.ans).join('\n'),images:[]};
   hash=await A.digest([a.body.trim(),a.images,b.body.trim(),[]]);
   items=S.papers.find(x=>x.enHash===hash)?.items||await A.analyze(a,b,signal);
  }
  if(items.length!==p.items.length)throw Error('题量不符，识别到 '+items.length+' 题，答案卡有 '+p.items.length+' 题。未修改原卷。');
  const map=new Map(items.map((x,i)=>[x.enNo||String(i+1),x]));
  plan=p.items.map((q,i)=>{
   const no=q.enNo||String(i+1),src=map.get(no);
   if(!src||!A.sufficient(src))throw Error('原卷中缺少题号 '+no+' 或题干不完整。请先核对编号。');
   if(q.ans&&src.ans&&A.text(q.ans)!==A.text(src.ans))throw Error('第 '+no+' 题答案不一致。请先确认对应的试卷与答案。');
   return {no,src};
  });
 });
 attachment={p,plan,hash};
 modal('确认原卷与答案卡的对应关系','<p>请核对下列题号、标准答案与题干。只补缺的资料，原有判分不变。</p>'+plan.map(({no,src},i)=>`<div class="en-rev"><b>${E(no)}　${E(p.items[i].ans||'—')}</b>　${E(src.stem)}<div>${src.kp.map(k=>chip(k)).join(' ')}</div></div>`).join(''),button('applySource','补全题干和考点','primary'));
}
function applySource(p){
 if(p!==attachment?.p)throw Error('试卷已切换，请再试。');
 A.commit(()=>{
  attachment.plan.forEach(({src},i)=>{
   if(!A.sufficient(p.items[i]))Tracking.detach(p.id,'',i);
   const q=p.items[i];if(!A.sufficient(q)){q.stem=src.stem;q.opts=src.opts.slice();q.img=src.img||q.img;q.enType=src.enType||qtName(src.type)}
   if(!q.ana)q.ana=src.ana;
   if(!q.kp.length){q.kp=src.kp.slice();q.diff=src.diff}
  });
  if(attachment.hash)p.enHash=attachment.hash;
  p.enOrder=true;p.ut=Date.now();A.refresh(p);
 });
 attachment=null;UI.closeModal();notice('已补录原题，原有分数与答案保持不变。');render();
}
function saveQuestion(p,i){
 const old=p.items[i],type=v('eqType'),ans=v('eqKey').toUpperCase();
 if(!v('eqNo')||!v('eqStem'))throw Error('请填写原题号和题干。');
 if(ans&&((type==='choice'&&!/^[A-H]$/.test(ans))||(type==='multi'&&!/^[A-H ,、]+$/.test(ans))))throw Error('选择题答案请只填选项字母。');
 const kp=$$('#eqPicks input:checked').map(n=>n.value);
 const extra=v('eqNew');
 if(kp.length+!!extra>6)throw Error('最多选择 6 个知识点。');
 const q=normQ({...old,enNo:v('eqNo'),enType:v('eqKind')||qtName(type),sub:'英语',type,stem:v('eqStem'),ans:v('eqKey'),opts:v('eqOpts').split('\n').filter(Boolean),kp,diff:v('eqDiff'),ana:v('eqAna')});
 if(!applyScore(q,v('eqScore')))throw Error('请检查分值。');
 if(extra){if(!v('eqGroup'))throw Error('请先建立二级主题。');q.kp.push(extra)}
 if(!A.updateQuestion(p,i,q,extra,v('eqGroup')))return;
 UI.closeModal();render(true);
}
function locate(id,index){
 choose(paperById(id));go('paper');
 const item=$('#enItem'+index);item?.scrollIntoView({block:'center'});item?.classList.add('en-focus');
}
async function action(el){
 const {do:op,id}=el.dataset,p=paper(),n=+id;
 if(op==='stop'){job?.abort();return}
 if(job)return;
 notice('');
 if(op.startsWith('fix-'))return fixes.action(op.slice(4),id,el);
 if(op.startsWith('sc-'))return school.action(op.slice(3),p,cid());
 if(op.startsWith('lesson-'))return lesson.action(op.slice(7),id,p,cid());
 if(op.startsWith('co-'))return coach.action(op.slice(3),id,p,cid());
 if(op.startsWith('di-'))return dictation.action(op.slice(3),id,cid());
 if(op.startsWith('ca-'))return cards.action(op.slice(3),id,el);
 if(op.startsWith('tr-'))return tracking.action(op.slice(3),id,cid());
 if(op.startsWith('crs-'))return course.action(op.slice(4),id,cid(),el);
 switch(op){
 case 'checkFix':choose(p);return go('fix');
 case 'hide':case 'resetFilter':state.filter='';return render(true);
 case 'tab':return go(id);
 case 'toReview':return go('sheets');
 case 'settings':UI.closeModal();return UI.go('settings',{sec:'ai'});
 case 'classes':return UI.go('settings',{sec:'classes'});
 case 'roster':UI.go('students',{sec:cid()});UI.act['stu-import']();Stu.enReturn=true;return;
 case 'kb':return UI.go('kb');
 case 'notebook':return QJ.openFor(cid(),id);
 case 'legacy':QM.pid=p.id;QM.cid=cid();QM.imgs=[];QM.unk=[];return UI.go('qmark');
 case 'locate':return locate(id,el.dataset.index);
 case 'upload':return importDialog();
 case 'manual':return modal('手动建卷',field('试卷名称',input('enTitle'))+field('考试日期',input('enDate',todayStr(),'','date')),button('create','创建并录题','primary'),false);
 case 'create':{
  if(!v('enTitle'))throw Error('请填写试卷名称。');
  const pp=normPaper({title:v('enTitle'),kind:'quiz',date:v('enDate'),sub:'英语',enOrder:true,cids:[cid()]});
  A.commit(()=>S.papers.unshift(pp));choose(pp);go('paper');return editQuestion(pp,0);
 }
 case 'analyze':case 'parse':{
  const local=op==='parse';
  const fs=Array.from($('#enExam').files),ks=Array.from($('#enKeys').files);
  const args={local,cid:cid(),title:v('enTitle')||fs[0]?.name.replace(/\.[^.]+$/,''),date:v('enDate')||todayStr()};
  if(!local&&!consent('仅上传本次选择的试卷、参考答案与知识点目录，不附学生名单。'))return;
  await run('正在提取原卷与答案',async signal=>{
   const a=await A.extract(fs,v('enExamText')),b=await A.extract(ks,v('enKeyText'));
   tick(local?'正在本地拆题':'正在核对重复卷或分析试题…');
   const {p:pp,reused}=await A.importPaper({...args,a,b,signal});choose(pp);state.tab='paper';
   notice((reused?'已复用现有试卷。':'已导入 '+pp.items.length+' 道题。')+'请对照原卷核实题号、试题数量、分值与答案。');
  });
  return go('paper');
 }
 case 'attach':return attachDialog(p);
 case 'matchSource':return matchSource(p);
 case 'applySource':return applySource(p);
 case 'fill':{
  const missing=p.items.filter(q=>!q.kp.length);
  if(missing.every(q=>!A.sufficient(q)&&!q.qid))return attachDialog(p);
  if(!consent('只为缺少知识点的题目匹配目录。不会发送学生作答或已有成绩。'))return;
  return run('正在补全知识点',async signal=>{
   const count=await A.fill(p,signal);
   notice('已补全 '+count+' 题。仍有 '+(missing.length-count)+' 题缺少原题或无可靠匹配，请手动核实。');
  });
 }
 case 'editItem':return editQuestion(p,n);
 case 'saveQ':return saveQuestion(p,n);
 case 'dropQ':
  if(S.marks.some(m=>m.pid===p.id&&Object.keys(m.rows).length)||S.en2.pending.some(d=>d.pid===p.id))throw Error('本卷已有答卷，不能删除题目。');
  if(confirm('确定删除这一题吗？')){A.commit(()=>{Course.detach(p.id,'',n);p.items.splice(n,1)});UI.closeModal();render(true)}return;
 case 'root':state.root=id;return render(true);
 case 'editNode':case 'addNode':{
  const node=op==='editNode'?kbNode(id):null,par=node?node.pid:id;
  return modal(node?'编辑知识节点':'添加知识节点',field(par?'上级 · '+E(kbNode(par).name):'一级领域',input('enNode',node?.name))+
    field('别名 · 多个用逗号分隔',input('enAlias',node?.alias.join('，'))),
    (node?button('deleteNode','删除','danger',node.id):'')+button('saveNode','保存','primary',node?.id||'','data-pid="'+E(par)+'"'),false);
 }
 case 'saveNode':A.commit(()=>English.edit(id,el.dataset.pid,v('enNode'),v('enAlias')));UI.closeModal();return render(true);
 case 'deleteNode':if(confirm('仅能删除未被使用的空节点，继续吗？')){A.commit(()=>English.remove(id));UI.closeModal();render(true)}return;
 case 'table':
  needRoster(p);return modal('粘贴全班作答',`<p>从 Excel 复制“学号、姓名、各题答案”，保留表头。也可不带表头，按“学号、各题答案”排列。选择题只填字母，空白填“未作答”。</p>${area('enTable','','学号\t姓名\t'+p.items.map((q,i)=>q.enNo||i+1).join('\t'),8)}<p class="en-small">仅在本机判分，主观题由老师核分。导入后可逐份核对。</p>`,button('template','下载模板')+button('readTable','自动判分','primary'));
 case 'template':return template(p);
 case 'readTable':{
  const ds=A.table(p,cid(),$('#enTable').value),cnt=A.commit(()=>ds.filter(d=>A.enqueue(p,d)).length);
  UI.closeModal();notice('已加入 '+cnt+' 份，跳过重复 '+(ds.length-cnt)+' 份。');return render();
 }
 case 'sheets':
  needRoster(p);return modal('批量上传学生答卷',files('enSheets','每位学生一份 Word、PDF、文本或一组图片')+
  field('每人文件数，同一学生的文件请连续选择','<select id="enPer" class="sel">'+options([1,2,3,4,5,6].map(i=>[i,i+' 个文件']),'1')+'</select>')+
  '<p class="en-small">推荐用学号命名（如 01.jpg），姓名和文件名只用于本机匹配。图片代号与本机名单冲突、同名无法区分时需手动选择。每份 PDF 按一人处理。原件只在本次打开时供核对。</p>'+privacy(),button('batch','识别并批改','primary'));
 case 'batch':return batch(p);
 case 'review':return review(p,A.pending(p,cid()).find(d=>d.id===id));
 case 'reopen':return review(p,A.reopen(p,cid(),id));
 case 'discard':if(confirm('从待核对列表移除此份答卷？原有成绩不会改变。')){A.commit(()=>S.en2.pending=S.en2.pending.filter(d=>d.id!==id));preview.delete(id);render(true)}return;
 case 'saveReview':case 'confirmOne':{
  const d=editSheet;d.sid=v('enWho');
  const current=S.en2.pending.find(x=>x.id===d.id);
  if(op==='saveReview'){A.commit(()=>Object.assign(current,d));UI.closeModal();return render(true)}
  if(!d.editing&&A.marked(p,cid())[d.sid]&&!confirm('该学生已有成绩，确定采用这份答卷覆盖原成绩并更新错题吗？'))return;
  if(d.school&&d.editing){
   const old=A.marked(p,cid())[d.sid];
   const changes=SchoolImport.differences(p,old,d);
   p.items.forEach((q,i)=>{
    if(old.a[i]||!d.a[i])return;
    const v=S.ew.find(e=>e.cid===cid()&&e.origin===p.id+'#'+i)?.rows.find(r=>r.sid===d.sid);
    if(v?.wrong&&v.wrong!==d.a[i])changes.push('第 '+(q.enNo||i+1)+' 题与错题本原答「'+v.wrong+'」冲突，继续将替换旧原答并清除该题复查。');
   });
   if(changes.length&&!confirm('请核对本次变更：\n'+changes.join('\n')+'\n同分补录空缺原答保留复查。更正已有原答或改判可能清除相应复查或移除错题。确认继续？'))return;
  }
  A.confirmRows(p,cid(),[d]);preview.delete(d.id);
  UI.closeModal();notice('已归档，错题和学情已同步更新。');return render(true);
 }
 case 'archiveOld':case 'confirmAll':{
  const old=op==='archiveOld',m=A.marked(p,cid());
  const ds=old?roster().filter(s=>m[s.id]&&!m[s.id].rv&&!A.pending(p,cid()).some(d=>d.sid===s.id)&&rowDone(p,m[s.id])).map(s=>A.reopen(p,cid(),s.id)):A.pending(p,cid());
  if(!ds.length)throw Error('没有完整记录，请先核对缺失分数。');
  if(!old&&ds.some(d=>(m[d.sid]&&!d.editing)||!d.sid))throw Error('有待认领或已有成绩的学生，请先单独核对。');
  if(!confirm('确认已检查 '+ds.length+' 份完整答卷的学生、实际作答和得分？确认后自动归档并更新学情。'))return;
  A.confirmRows(p,cid(),ds);ds.forEach(d=>preview.delete(d.id));notice('已核对 '+ds.length+' 人。错题本和学情已同步。');return render();
 }
 case 'syncOld':A.commit(()=>A.refresh(p));notice('已将本卷已核对的历史记录同步到个人错题本。');return render();
 case 'generate':case 'download':case 'print':return practice(op,p);
 }
}
UI.chg.enFlagged=el=>$$('.en-rev').forEach((node,i)=>{const q=paper().items[i];node.hidden=el.checked&&isObj(q)&&editSheet.g[i]===q.score});
UI.inp.enAnswer=el=>{
 const i=+el.dataset.i,p=paper();
 editSheet.a[i]=el.value.trim();editSheet.hash='';
 if(editSheet.school)return;
 clearParts(editSheet,i);
 editSheet.g[i]=A.score(p,p.items[i],el.value);$('#enG'+i).value=editSheet.g[i]??'';
 $('#enTotal').textContent=(rowTotal(p,editSheet)??'—')+' / '+paperTotal(p)+' 分';
};
UI.inp.enScore=el=>{
 const i=+el.dataset.i,next=el.value===''?null:+el.value;
 if(next!==editSheet.g[i])clearParts(editSheet,i);
 editSheet.g[i]=next;
 $('#enTotal').textContent=(rowTotal(paper(),editSheet)??'—')+' / '+paperTotal(paper())+' 分';
};
UI.inp.enObs=el=>editSheet.obs[+el.dataset.i]=el.value.trim();
UI.inp.enFind=el=>{
 const term=English.key(el.value),t=English.tree();
 $$('#eqPicks label').forEach(l=>{
  const name=l.querySelector('input').value,node=t.lookup.get(English.key(name));
  l.hidden=!!term&&!(node?kbNames(node):[name]).some(x=>English.key(x).includes(term));
 });
};
UI.chg.en=el=>{
 if(job)return;
 const k=el.dataset.k,value=el.value;
 if(k==='class'){
  S.settings.cur=value;state.recipient=state.sid=state.range=state.focus='';
  const recent=allPapers().find(p=>p.cids.includes(value)&&p.sub==='英语');if(recent)choose(recent);
  save(true);
 }else if(k==='paper')choose(paperById(value));
 else if(k==='skin'){document.documentElement.dataset.skin=S.en2.skin=value;save(true)}
 else state[k]=value;
 notice('');render(!['class','paper','range'].includes(k));
};
for(const key of ['qp-unadd','qp-mv','qp-rm','qp-edit','qp-swap','qp-sec-score']){
 const original=UI.act[key];UI.act[key]=function(el,e){
  if(!Assessment.locked(curPaper(false)))return original(el,e);
  UI.confirm('这份英语卷已有答卷','请在英语批改台修改题目及评分。要改变题量或顺序，可以先复制一份。','复制为新卷',()=>UI.act['qp-dup']());
 };
}
const originalScore=UI.inp['qp-score'];
UI.inp['qp-score']=el=>{
 const p=curPaper(false);
 if(!A.locked(p))return originalScore(el);
 el.value=scoreText(p.items[+el.dataset.i]); UI.toast('请到英语批改台修改分值并重新核对。');
};
UI.act.en=el=>action(el).catch(error);
UI.act['en-legacy']=()=>{
 if(owner!==S)reset();if(clsById(QM.cid))S.settings.cur=QM.cid;
 choose(paperById(QM.pid));go('paper');
};
UI.register('english',{render:()=>render(),unmount:course.reset});
UI.register('insights',{render:()=>render()});
window.addEventListener('beforeunload',evt=>{if(job){evt.preventDefault();evt.returnValue=''}});
window.addEventListener('pagehide',()=>{if(S?.settings?.onboarded&&saveTimer)save(true)});
function seedDemo(){
 S.qjDemo=true;S.ew=[];S.settings.hr='';
 const c=curCls(),students=studentsOf(c.id);
 const exercises=[
  ['Lily usually ___ to school by bike.',['go','goes','went','going'],'B',['一般现在时','第三人称单数'],'usually 表示习惯，主语 Lily 是第三人称单数，go 变为 goes。'],
  ['Our English club meets ___ Friday afternoon.',['on','at','in','for'],'A',['时间介词'],'具体到某天的下午，时间前用 on。'],
  ['This book is ___ than the one I read last week.',['interesting','more interesting','most interesting'],'B',['形容词比较级'],'than 引出两者的比较，interesting 的比较级前加 more。'],
  ['We decided ___ the science museum this weekend.',['visit','visiting','to visit'],'C',['不定式作宾语'],'decide 后接 to do 表示决定做某事。'],
  ['Tom missed the first bus, so he walked to school. How did Tom get to school?',['By bus.','On foot.','By train.'],'B',['细节理解','定位关键词'],'文中 walked 与 on foot 表达相同的出行方式。']
 ];
 const pairs=[
  [['Ben ___ (walk) to school every morning.','walks','Ben 是第三人称单数，walk 加 s。'],['My sister often ___ (watch) a film after dinner.','watches','watch 以 ch 结尾，第三人称单数形式加 es。']],
  [['We have a meeting ___ Monday.','on','星期几前用 on。'],['The show starts ___ the evening of June 2.','on','明确日期的晚上用 on。']],
  [['This puzzle is ___ (difficult) than that one.','more difficult','两者比较用比较级，difficult 前加 more。'],['A train ticket is usually ___ (expensive) than a bus ticket.','more expensive','than 提示比较级，expensive 前加 more。']],
  [['They decided ___ (leave) early.','to leave','decide 后接动词不定式。'],['When it started to rain, we decided ___ (stay) indoors.','to stay','决定留在室内用 decide to stay。']],
  [['Mia rides her bike to school. How does she get there?','By bike.','rides her bike 表示骑车。'],['Leo usually takes a bus, but today he walked to the library. How did he get there today?','On foot.','注意 today，今天是步行到图书馆。']],
  [['Amy always ___ (read) before bed.','reads','此处 always 表示日常习惯。'],['Most days, Leo ___ (have) lunch at home.','has','most days 表示习惯，have 变为 has。']]
 ];
 const refs=new Map();
 for(let trial=0;trial<2;trial++){
  const raw=deepClone(exercises);if(!trial){raw[0][0]='Leo often ___ to the park on Sundays.';raw[1][0]='The music lesson starts ___ Tuesday morning.'}
  const day=new Date();day.setDate(day.getDate()-(trial?0:7));
  const p=normPaper({title:trial?'Unit 3 · 英语随堂小测':'Unit 2 · 周末英语练习',date:todayStr(day),kind:'quiz',sub:'英语',enOrder:true,cids:[c.id],items:raw.map(([stem,opts,ans,kp,ana],i)=>({stem,opts,ans,kp,ana,sub:'英语',type:'choice',score:2,enNo:String(i+1),enType:i===4?'阅读理解':'单项选择',diff:i<2?1:2}))});
  S.papers.unshift(p);S.en2.pid=p.id;
  const m=ensureMark(p.id,c.id);
  students.forEach((s,j)=>{
   const a=p.items.map((q,i)=>i===0&&j<=1?(j?'C':'A'):(j*7+i*3+trial)%11<([3,4,2,5,2][i]-trial)?(q.ans==='A'?'C':'A'):q.ans);
   const d=A.draft(p,c.id,s.id,a);
   m.rows[s.id]={a,g:d.g,rv:Date.now(),at:Date.now(),src:'hand'};
   A.sync(p,c.id,s.id,j<=1?{0:j?'学生解释时把习惯动作理解成过去经历':'学生口述时没有根据单数主语变化动词'}:{});
  });
  S.ew.filter(q=>q.origin.startsWith(p.id+'#')).forEach(q=>{
   const i=+q.origin.split('#')[1];
   q.rows.forEach((r,j)=>{
    const k=i===0&&r.wrong==='C'?5:i;
    if(!refs.has(k)){
     const ref=uid('ewset');refs.set(k,ref);
     IMG.put(ref,JSON.stringify({en2:true,why:k===5?'often 或 usually 提示此处描述习惯，用一般现在时。':raw[i][4],items:pairs[k].map(([text,answer,explain])=>({text,answer,explain}))}));
    }
    r.ref=refs.get(k);r.review=true;r.done=j%3===0;r.fix=r.done?'pass':j%4===0?'retry':'';
   });
  });
  if(trial)Corrections.seed(p,c.id);
 }
 reindex();
}
return {render,seedDemo,detach,running:()=>!!job};
})();
