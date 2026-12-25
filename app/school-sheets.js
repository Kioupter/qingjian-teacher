/* 青笺 v2.2 · 校方明细表。原文件和整行数据仅留在导入窗口中。 */
var SchoolSheets=(function(){
'use strict';
const text=v=>English.str(v).normalize('NFKC').trim();
const compact=v=>text(v).replace(/\s/g,'');
function column(i){
 let name='';
 for(++i;i>0;i=Math.floor((i-1)/26))name=String.fromCharCode(65+(i-1)%26)+name;
 return name;
}
const patterns={
 exam:/^(?:准考证号(?:码)?|准考号|考生号|考试号|考号|准考证|考生考号|考生编号)$/,
 card:/^(?:自定义考号|自定义准考证号|填涂号|卡面考号|自编考号)$/,
 name:/^(?:学生姓名|考生姓名|姓名)$/,cls:/^(?:行政班级?|班级(?:名称)?|班名|班别|教学班)$/,
 total:/^(?:总分|总成绩|成绩|卷面分|得分|总得分|实得分|原始分)$/,
 obj:/^(?:客观题?|选择题)(?:得分|总分|分数|成绩|分)?$/,
 sub:/^(?:主观题?|非选择题)(?:得分|总分|分数|成绩|分)?$/,
 absent:/^(?:缺考|是否缺考|状态|考试状态|备注)$/
};
function question(value){
 const s=compact(value).replace(/[—–~至]/g,'-').replace(/^(?:第|小题|题号|Q)+/i,'')
  .replace(/\(\d+(?:\.\d+)?分\)$/,'').replace(/(?:题|得分|答案|填涂|分数)+$/,'');
 const m=s.match(/^(\d{1,4})(?:-(\d{1,4}))?(?:\((\d{1,2})\))?$/);
 if(!m||!+m[1])return '';
 return String(+m[1])+(m[2]?'-'+Number(m[2]):'')+(m[3]?'('+Number(m[3])+')':'');
}
function inspect(sheet){
 const rows=sheet.read(),result={name:sheet.name,rows,role:'',cols:{},questions:new Map(),data:[]};
 for(const [head,header] of rows.slice(0,25).entries()){
  const cols={},questions=new Map(),duplicates=[];
  header.forEach((value,i)=>{
   const h=compact(value).replace(/^英语[:\-]?/,'').replace(/\((?:满分)?[\d.]+分?\)$/,'');
   for(const [k,rx] of Object.entries(patterns))if(rx.test(h)&&(cols[k]==null||h==='准考证号'))cols[k]=i;
   const no=question(value);
   if(no){if(questions.has(no))duplicates.push(no);questions.set(no,i)}
  });
  if(cols.exam==null||cols.name==null||!questions.size)continue;
  const role=cols.total!=null&&cols.sub!=null&&cols.obj!=null?'score':cols.obj!=null?'pick':'';
  if(!role)continue;
  const data=[];
  let standard;
  for(const row of rows.slice(head+1)){
   const exam=compact(row[cols.exam]),name=text(row[cols.name]);
   const prefix=row.slice(0,Math.min(...questions.values())).map(compact);
   if(prefix.some(v=>/^(?:标准答案|正确答案|答案|参考答案)[:：]?$/.test(v))||
      (!exam&&!name&&role==='pick'&&[...questions.values()].some(i=>/^[A-H]+$/i.test(compact(row[i]))))){
    if(!standard)standard=row;
    continue;
   }
   if((!exam&&!name)||prefix.some(v=>/^(?:本班|全班|全年级|学校|全校|年级|班级|班|校)?(?:平均分?|均分|平均成绩|最高分|最低分|得分率|满分|合计|统计|人数|标准差|优秀率|及格率|难度|区分度|总人数)(?:\(%\))?$/.test(v)))continue;
   if(!/^\d/.test(exam)&&/^(?:年级|班级|全校|本班|全班).*(?:分|率|统计|平均|人数)$/.test(exam||name))continue;
   const absent=prefix.some(v=>/^(?:缺考|缺席|未参考|未考)$/.test(v))||/^(是|1|Y)$/i.test(compact(row[cols.absent]));
   data.push({exam,name,card:compact(row[cols.card]),cls:text(row[cols.cls]),absent,row,line:row.sheetRow});
  }
  Object.assign(result,{cols,questions,duplicates,role,data,standard,header:header.sheetRow});
  break;
 }
 return result;
}
async function read(file){
 if(!file||!(/\.xlsx$/i.test(file.name)))throw Error('请选择校方导出的 XLSX 明细表。');
 try{
  const tables=xlsxSheets(await readU8(file)).map(inspect);
  if(tables.length)return tables;
 }catch(_){}
 throw Error('工作簿无法读取。请将文件另存为未加密的 XLSX，再重新选择。');
}
function select(tables,role){
 const matches=tables.map((t,i)=>({t,i})).filter(({t})=>t.role===role&&t.data.length);
 if(matches.length===1)return matches[0].i;
 const named=matches.filter(({t})=>(role==='pick'?/填涂|作答明细/:/得分明细|分数明细/).test(t.name));
 return named.length===1?named[0].i:-1;
}
return {text,compact,question,column,inspect,read,select};
})();
