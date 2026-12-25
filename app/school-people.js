/* 准考证号仅用于连接本场考试的两表。绑定工作台学生时另行核对班级和姓名。 */
var SchoolPeople=(function(){
'use strict';
const {compact}=SchoolSheets;
function group(rows,key){
 const map=new Map();
 for(const row of rows){
  const id=key(row);
  if(!id)continue;
  if(!map.has(id))map.set(id,[]);
  map.get(id).push(row);
 }
 return map;
}
function join(score,pick,cid,p){
 const sc=group(score.data,x=>x.exam),pc=group(pick.data,x=>x.exam);
 const cards=group(score.data,x=>x.card),students=studentsOf(cid),cls=compact(clsById(cid).name);
 const old=p?Assessment.marked(p,cid):{};
 const bound=group(students,s=>old[s.id]?.school?.exam);
 const names=group(students,s=>compact(s.name)),codes=group(students,s=>compact(s.no));
 const sameName=group(score.data,r=>compact(r.name));
 const pairs=[];
 for(const a of score.data){
  const {exam,card}=a,possible=pc.get(exam)||[],b=possible.length===1?possible[0]:null;
  const result={a,b,exam,card,name:a.name||b?.name||'',sid:'',errors:[],warnings:[]};
  const {errors,warnings}=result;
  pairs.push(result);
  if(!exam)errors.push('缺少准考证号');
  else if(sc.get(exam).length>1||possible.length>1)errors.push('准考证号重复，请先更正原表');
  else if(!b)errors.push('缺少填涂记录');
  if(a.absent||b?.absent)errors.push('缺考');
  if(!b||errors.length)continue;
  if(!a.name||!b.name||compact(a.name)!==compact(b.name))warnings.push('两表姓名待核');
  if([a.cls,b.cls].some(v=>v&&compact(v)!==cls))warnings.push('班级不符');
  if(card&&cards.get(card).length>1)warnings.push('自定义考号重复');
  if(card&&b.card&&card!==b.card)warnings.push('卡面编号不符');
  const name=compact(result.name),byName=names.get(name)||[],byExam=bound.get(exam)||[],byNo=codes.get(exam)||[];
  if(byName.length>1||sameName.get(name)?.length>1)warnings.push('重名');
  if(!byName.length)warnings.push('本班无同名学生');
  const candidate=byName[0];
  if(byExam.length&&(byExam.length!==1||byExam[0]!==candidate))warnings.push('与上次绑定冲突');
  if(byNo.length&&(byNo.length!==1||byNo[0]!==candidate))warnings.push('与本班学号冲突');
  if(candidate&&old[candidate.id]?.school?.exam&&old[candidate.id].school.exam!==exam)warnings.push('准考证号已变更');
  if(!warnings.length)result.sid=candidate.id;
 }
 for(const b of pick.data)if(!sc.has(b.exam)){
  pairs.push({b,name:b.name,exam:b.exam,card:b.card,sid:'',errors:[b.exam?'缺少得分记录':'填涂表缺准考证号'],warnings:[]});
 }
 return pairs;
}
return {join};
})();
