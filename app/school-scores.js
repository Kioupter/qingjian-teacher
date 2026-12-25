/* 青笺 v2.2 · 学校分数是原始证据，字迹未转录时也保留。 */
var SchoolScores=(function(){
'use strict';
const {text,compact,column}=SchoolSheets;
const fail=msg=>{throw Error(msg)};
const equal=(a,b)=>Math.abs(a-b)<1e-6;
const answer=v=>compact(v).toUpperCase().replace(/[\s,、]/g,'');
function standard(pick,no){
 return answer(pick.standard?.[pick.questions.get(String(no))]);
}
function layout(score,pick){
 if(score?.role!=='score'||pick?.role!=='pick')fail('请分别选择含准考证号、姓名、总分及客主观分的得分表，和含准考证号、姓名、客观分的填涂表。');
 for(const t of [score,pick]){
  if(t.duplicates.length)fail(t.name+' 有重复题号 '+t.duplicates.join('、')+'，请先核对表头。');
  if(!t.data.length)fail(t.name+' 没有可核对的学生行。');
 }
 const items=new Map(),rollups=[];
 function add(no,col){
  if(items.has(no))fail('得分表中的第 '+no+' 题映射不唯一。');
  items.set(no,{no,col,pick:pick.questions.get(no),parts:[]});
 }
 for(const [id,col] of score.questions){
  if(/^\d+$/.test(id))add(id,col);
  const r=id.match(/^(\d+)-(\d+)$/);
  if(r){
   const count=Number(r[2])-Number(r[1])+1;
   if(count<2||count>200)fail('请核对题号范围 '+id);
   const members=Array.from({length:count},(_,i)=>String(+r[1]+i));
   rollups.push({id,col,members});
   members.forEach((no,i)=>{
    const child=score.questions.get(id+'('+(i+1)+')');
    if(child!=null)add(no,child);
   });
  }
 }
 for(const [id,col] of score.questions){
  const r=id.match(/^(\d+)\((\d+)\)$/);
  if(!r)continue;
  const item=items.get(r[1]);
  if(!item||!+r[2]||+r[2]>20)fail('找不到 '+id+' 的总项，请核对得分表。');
  item.parts[+r[2]-1]=col;
 }
 for(const r of rollups)if(r.members.some(no=>!items.has(no)))fail('缺少 '+r.id+' 的阅读分项。');
 for(const [no,item] of items){
  if(Array.from(item.parts).includes(undefined))fail('第 '+no+' 题分项不连续。');
  item.key=standard(pick,no);
 }
 if(items.size+rollups.length+[...items.values()].reduce((a,x)=>a+x.parts.length,0)!==score.questions.size)
  fail('总项与分项不能一一对应，请核对得分表。');
 for(const no of pick.questions.keys())if(!items.has(no))fail('填涂表中的第 '+no+' 题没有对应的得分列。');
 const sample=items.size===85&&pick.questions.size===52&&Array.from({length:85},(_,i)=>{
  const m=items.get(String(i+1));
  return m&&(m.pick!=null)===(i<52);
 }).every(Boolean);
 return {items,rollups,sample};
}
// 仅当题序和客观题范围都一致时提供这份可核对的本地模板。无原文时不推测题意。
function template(layout,cid,title,keys={}){
 if(!layout.sample)fail('当前题号与 85 题模板不符，请选择已核对的试卷。');
 if(!text(title))fail('请填写本次考试名称。');
 const items=Array.from({length:85},(_,i)=>{
  const n=i+1,choice=n<=52;
  const score=n<=30?1:n<=47?2:n<=81?1:[2,2,3,25][n-82];
  const ans=choice?layout.items.get(String(n)).key:text(keys[n]);
  return {enNo:String(n),stem:'待补充 · 第 '+n+' 题',type:choice?'choice':n<=81?'blank':n<85?'read':'write',
   score,ans,sub:'英语',parts:n===85?[5,20]:undefined};
 });
 return normPaper({title:text(title),sub:'英语',kind:'exam',enOrder:true,cids:[cid],date:todayStr(),items});
}
function mapPaper(p,layout){
 if(!p||!p.items.length||p.items.length!==layout.items.size)fail('试卷题数与得分表不符。请核对原卷，或选择适用的本地模板。');
 const seen=new Set();
 return p.items.map((q,i)=>{
  const no=SchoolSheets.question(q.enNo||String(i+1)),m=layout.items.get(no);
  if(!m||seen.has(no))fail('原卷第 '+(i+1)+' 项的题号缺失、重复或不对应。请先在试卷标注中核对，避免覆盖其他题。');
  seen.add(no);
  const choice=m.pick!=null;
  if(choice!==['choice','multi'].includes(q.type))fail('第 '+no+' 题的题型与填涂表不一致。');
  if(choice&&m.key&&q.ans&&answer(q.ans)!==m.key)fail('第 '+no+' 题标准答案冲突，原卷 '+q.ans+'，填涂表 '+m.key+'。请先核实。');
  const key=answer(q.ans||m.key);
  if(choice&&!/^[A-H]+$/.test(key))fail('第 '+no+' 题缺少可用于核分的标准答案，请先核对原卷或填涂表。');
  const caps=q.parts?.length?q.parts:(layout.sample&&no==='85'?[5,20]:[]);
  if(m.parts.length&&caps.length&&caps.length!==m.parts.length)fail('第 '+no+' 题分项数不符。');
  return {...m,key,choice,q,i,caps};
 });
}
function check(pair,score,pick,layout,mapping,p){
 if(pair.errors.length)return;
 const {a,b,errors}=pair,g=[],answers=[],parts={};
 function get(src,col,name,max){
  const s=compact(src.row[col]),value=/^\d+(\.\d+)?$/.test(s)?Number(s):NaN;
  if(!Number.isFinite(value)||value>max+1e-6){
   errors.push(name+'（'+column(col)+src.line+'）'+(!s?'缺分':'分值异常'));
   return null;
  }
  return value;
 }
 function verify(got,want,where){
  if(got!=null&&want!=null&&!equal(got,want))errors.push(where+' 为 '+fmtNum(got)+'，回算 '+fmtNum(want));
 }
 let objective=0,subjective=0;
 const points=new Map();
 for(const {no,col,pick:pc,choice,q,i,key,parts:children,caps} of mapping){
  const label='第 '+no+' 题',address=column(col)+a.line;
  const value=get(a,col,label,q.score);
  g.push(value);points.set(no,value);
  if(children.length){
   const list=children.map((c,k)=>get(a,c,label+'分项 '+(k+1),caps[k]??q.score));
   parts[i]=list;
   if(!list.includes(null))verify(value,sum(list),label+'合计 '+address);
  }
  if(!choice){answers.push('');subjective+=value;continue}
  const raw=answer(b.row[pc]);
  const unselected=/^(未选|未作答|未填涂|空白|未涂|[-*])$/.test(raw);
  answers.push(unselected?'未选':raw);
  if(!unselected&&(!/^[A-H]+$/.test(raw)||(q.type==='choice'&&raw.length!==1))){
   errors.push(label+'填涂 '+column(pc)+b.line+' 缺失或无效，请区分缺失和未选');
  }else{
   const predicted=unselected?0:scoreA(p,{...q,ans:key},raw);
   verify(value,predicted,label+'得分 '+address+' / 填涂 '+column(pc)+b.line);
  }
  objective+=value;
 }
 for(const {col,id,members} of layout.rollups){
  const values=members.map(n=>points.get(n));
  if(!values.includes(null))verify(get(a,col,id,Infinity),sum(values),id+' 合计 '+column(col)+a.line);
 }
 const c=score.cols,total=get(a,c.total,'总分',paperTotal(p)),obj=get(a,c.obj,'客观分',paperTotal(p)),sub=get(a,c.sub,'主观分',paperTotal(p));
 const pickObj=get(b,pick.cols.obj,'填涂表客观分',paperTotal(p));
 if(!g.includes(null)){
  verify(obj,objective,'客观分 '+column(c.obj)+a.line);
  verify(sub,subjective,'主观分 '+column(c.sub)+a.line);
  verify(pickObj,objective,'填涂表客观分 '+column(pick.cols.obj)+b.line);
  verify(total,objective+subjective,'总分 '+column(c.total)+a.line);
  if(obj!=null&&sub!=null)verify(total,obj+sub,'客主观分合计');
 }
 Object.assign(pair,{g,aValues:answers,parts,total,obj,sub});
}
return {layout,template,mapPaper,check};
})();
