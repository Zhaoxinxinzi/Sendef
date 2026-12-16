'use strict';
const $=selector=>document.querySelector(selector);
const main=$('main'), dialog=$('dialog');
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`;
const btn=(act,label,symbol='',cls='',disabled=false)=>`<button class="${cls}" data-act="${act}" ${disabled?'disabled':''}>${symbol?icon(symbol,16):''}${label}</button>`;
const tools=(act,label,symbol)=>`<button class="tool" data-act="${act}" aria-label="${label}" title="${label}">${icon(symbol,19)}</button>`;
const badge=(s,cls='')=>`<span class="badge ${cls}">${s}</span>`;
const titles=['系统首页','敏感信息掩码安全训练','多模态越狱攻击','语义对齐安全防御','日志查看','用户管理'];
const symbols=['layout-dashboard','layers','scan-line','shield-check','scroll-text','users'];
const hints=['','识别敏感字段并进行掩码处理，使用脱敏数据集模拟安全训练。','通过预设案例演示多模态安全策略匹配与兼容性验证。','配置协同训练框架，模拟评估模型性能与敏感信息隐藏效果。'];
const stages=[[],['敏感数据筛选与过滤','敏感信息掩码处理','掩码数据集训练'],['多模态数据导入','安全策略匹配','样本生成演示','兼容性验证'],['样本数据导入','训练框架构建','监督微调与评估']];
const stamp=()=>new Date().toLocaleString('sv-SE',{hour12:false});
// Static examples are independent of the current session.
const seedTasks=[
  ['客户服务语料脱敏训练',1,'已完成','2026-04-21 10:24:36','1,280 条样本 · 模拟隐藏率 98.7%'],
  ['图文样本兼容性验证',2,'已完成','2026-04-21 09:48:12','240 条示例 · 模拟通过率 92.5%'],
  ['语义对齐模型微调',3,'已完成','2026-04-20 17:32:08','10 轮 · 模拟验证集准确率 94.3%'],
  ['问答数据掩码处理',1,'已完成','2026-04-20 16:04:52','800 条样本 · 示例记录']
];
const user=FedAuth.get();
const users=[{name:'admin',role:'管理员'},...FedAuth.guests().map(name=>({name,role:'访客'}))];
const routes=['dashboard','mask','multimodal','defense','logs','users','clients','jobs','evaluation','models','datasets','settings'];
const defaults={speed:1,batch:32,epochs:10,lr:'2e-5',model:'Llama-2-7B'};
const config={...defaults,...JSON.parse(localStorage.getItem('sendef.settings')||'{}')};
const tasks=JSON.parse(sessionStorage.getItem('sendef.timeline')||'null')||seedTasks.slice();
const steps=[0,0,0,0];
let page=1,step=0,speed=config.speed,job=null,timer,toastTimer;
let data=DataKit.sample, source='train_demo.json', selected=DataKit.detect(data), masked=null, rule='', mode='字符替换';
let samples=[['文本','示例客服工单'],['图像','示例票据图片']], policy='隐私保护示例策略', generated=0, report=null;
let training=[null,null,null,null], sets=[['clean_demo.json',1200],['review_demo.json',240]];
const opts={framework:'PyTorch',...config,level:'中',count:100,media:'图文',layer:'最后 4 层',loss:'交叉熵',balance:60,rounds:config.epochs};
let script='内置演示脚本', customModel='';
const manualModel='自定义（手动输入）';
function notify(msg){
  $('#toast').textContent=msg; $('#toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);
}
function popup(title,body){
  dialog.innerHTML=`<div class="row between"><h2>${title}</h2>${tools('close','关闭','x')}</div>${body}`;
  if(!dialog.open) dialog.showModal();
}
function go(p,s=0){
  if(p>=1&&p<=3) steps[p]=s;
  if(location.hash!=='#'+routes[p]) location.hash=routes[p];
  else route();
}
function route(){
  dialog.close();
  $('#sidebar').classList.remove('open');
  const target=routes.indexOf(location.hash.slice(1));
  page=target<0?0:target;
  if(job && page>0 && page<4 && page!==job.task[1]){
    page=job.task[1];
    history.replaceState(null,'','#'+routes[page]);
    notify('请先停止或完成当前演示任务');
  }
  step=steps[page]||0;
  window.scrollTo(0,0);
  render();
}
function render(){
  const client=page>=1&&page<=3;
  $('#adminStyle').disabled=client;
  $('#clientStyle').disabled=!client;
  $('#console').hidden=client;
  $('#client').hidden=!client;
  document.title='敏感信息隐藏的攻防对抗系统 · '+(client?titles[page]:meta[page][0]);
  if(!client){main.innerHTML='';return renderConsole();}
  $('#consoleBody').innerHTML='';
  main.innerHTML=workspace();
  if(job) main.querySelectorAll('select,input,button:not([data-act=stop],[data-act=pause])').forEach(el=>el.disabled=true);
}
function table(head,rows){
  return `<div class="scroll"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${head.length}">没有匹配记录</td></tr>`}</tbody></table></div>`;
}
function options(list,v){return list.map(s=>`<option ${String(s)===String(v)?'selected':''}>${esc(s)}</option>`).join('')}
function field(k,label,values,min=1,max=100){
  return `<label>${label}${values?`<select data-key="${k}">${options(values,opts[k])}</select>`:`<input data-key="${k}" type="number" min="${min}" max="${max}" value="${opts[k]}">`}</label>`;
}
function panel(title,body){
  return `<section class="card panel"><div class="card-hd"><h3 class="card-title">${title}</h3></div><div class="card-bd">${body}</div></section>`;
}
function drop(k,label,file,accept='.txt,.csv,.json',multiple=false){
  return `<label class="drop" data-upload="${k}">${icon('cloud-upload',30)}<b>${label}</b><small>${accept.toUpperCase().replaceAll(',',' / ')} · 合计 ≤ 5 MB</small><input type="file" data-file="${k}" accept="${accept}" ${multiple?'multiple':''}></label><div class="file">${icon('file-text')}${esc(file)}</div>`;
}
const next=(text='下一步')=>btn('next',text+' '+icon('arrow-right',16),'','primary');
function workspace(){
  const body=page===1?maskView():page===2?multiView():defenseView();
  return `<nav class="tabs">${[1,2,3].map(n=>btn('go:'+n,titles[n]+(n===2?'演示':''),symbols[n],page===n?'selected':'')).join('')}</nav>
    <div class="row between"><p>${hints[page]}</p>${btn('guide','使用指南','book-open','badge')}</div>
    <section class="steps">${stages[page].map((s,i)=>`<button data-act="stage:${i}" class="${i===step?'chosen':''}"><i>${i+1}</i>${s}</button>`).join('')}</section>
    ${body}
    <div class="actions">${step?btn('prev','上一步','arrow-left'):btn('go:0','管理控制台','layout-dashboard')}<div class="spacer"></div>${step<stages[page].length-1?next():btn('go:7','查看任务','arrow-right')}</div>`;
}
function maskView(){
  if(step===0) return `<div class="cols">${panel('数据集导入',drop('data','点击或拖放文件导入数据集',source)+'<p>当前共 '+data.length+' 条记录，'+Object.keys(data[0]).length+' 个字段。TXT 每行视为一条记录。</p>'+btn('example','恢复示例数据','rotate-ccw'))}
    ${panel('敏感字段筛选',`<p>按字段名、手机号、邮箱和证件号格式初筛。勾选后将对整列掩码，请人工核对。</p><div class="fields">${Object.keys(data[0]).map((k,i)=>`<label class="check"><input type="checkbox" data-col="${i}" ${selected.includes(k)?'checked':''}>${esc(k)}<small>${esc(data[0][k].slice(0,30))}</small></label>`).join('')}</div><div class="row controls"><input id="rule" placeholder="追加字段名关键词，用逗号分隔" value="${esc(rule)}">${btn('detect','重新识别','scan-line')}</div>`)}</div>`;
  if(step===1) return panel('掩码算法选择',`<div class="row controls">${['字符替换','模糊化','部分隐藏'].map((m,i)=>btn('mode:'+i,m,'',mode===m?'chosen':'')).join('')}<div class="spacer"></div>${btn('mask','开始掩码','play','primary')}</div><p>选中字段　${esc(selected.join('、'))}</p>`)
    +panel('掩码效果预览',masked?`<div class="row between"><p>已处理 ${masked.length} 条，预览前 ${Math.min(masked.length,5)} 条记录中的选中字段。</p>${btn('saveMask','导出掩码数据','download')}</div>${table(['记录','字段','原始内容','掩码结果'],masked.slice(0,5).flatMap((r,i)=>selected.map(k=>[i+1,esc(k),esc(data[i][k].slice(0,120)),esc(r[k].slice(0,120))]))) }`:'<p>点击「开始掩码」查看结果。</p>');
  return monitor(1,`<p>已载入 ${masked.length} 条掩码数据</p>${field('framework','训练框架',['PyTorch','TensorFlow'])}
    ${drop('script','选择脚本（仅显示文件名）',script,'.py')}
    <div class="formgrid">${field('batch','批次大小',null,1,1024)}${field('lr','学习率',['1e-5','2e-5','5e-5','1e-4'])}${field('epochs','训练轮数')}</div>`);
}
function multiView(){
  if(step===0) return `<div class="cols">${panel('多模态数据导入',drop('multi','批量选择文本与图片',samples.length+' 个样本','.txt,.png,.jpg,.jpeg,.webp',true)+'<p>导入仅登记文件名称和类型。图片内容不做识别，可手动编辑备注。</p>')}
  ${panel('样本信息库',table(['类型','文件名 / 备注','操作'],samples.map(([m,t],i)=>[m,esc(t),btn('edit:'+i,'编辑','pencil')])) )}</div>`;
  if(step===1) return `<div class="cols">${panel('安全策略',drop('policy','选择策略文件',policy,'.json,.txt')+'<p>仅登记文件名。以下匹配结果为固定示例。</p>')}
  ${panel('示例策略检查',table(['模态','检查项','示例状态'],[...new Set(samples.map(r=>r[0]))].map(m=>[m,m==='文本'?'个人信息脱敏':'图像授权记录',badge(m==='文本'?'需复核':'已登记')])) )}</div>`;
  if(step===2) return `<div class="cols">${panel('样本生成演示',field('count','示例数量（1–1000）',null,1,1000)+field('level','扰动强度（演示标签）',['低','中','高'])+btn('generate','生成样本记录','play','primary'))}
  ${panel('生成进度',`<p>只生成虚构样本编号和模态标签，不生成攻击内容，不调用模型。</p><div id="live">${generation()}</div>`)}</div>`;
  const modalities=[...new Set(generated.map(r=>r.type))];
  return panel('兼容性验证',`<div class="row controls">${field('media','验证模态',[...modalities,...(modalities.length>1?['图文']:[])])}${btn('verify','开始验证','play','primary')}</div><p>仅演示报告流程，模拟每 10 条有 1 条需复核。</p><div id="live">${validation()}</div>`);
}
function generation(){
  return job?.kind==='generate'?progress(job.percent):generated?`<h2>${generated.length} 条模拟记录</h2>${progress(100)}${table(['示例编号','模态'],generated.slice(0,3).map(r=>[r.id,r.type]))}${btn('saveSamples','导出示例记录','download')}`:'等待生成';
}
function validation(){
  return job?.kind==='verify'?progress(job.percent):report?`<div class="stats">${stat('验证样本',report.total)}${stat('模拟通过',report.pass)}${stat('需复核',report.total-report.pass)}${stat('模拟通过率',report.rate)}</div>${btn('saveReport','导出验证报告','download')} ${btn('transfer','用于防御演示','arrow-right','primary')}`:'';
}
function defenseView(){
  if(!step) return `<div class="cols">${sets.map(([name,n],i)=>panel(i?'对抗样本数据集':'干净样本数据集',drop('set'+i,'导入'+(i?'对抗':'干净')+'样本',name)+badge('✓ '+n+' 条 · '+(name.endsWith('_demo.json')?'预置示例':'格式已检查'),'ok')+(i&&generated?btn('useGenerated','载入模拟记录','layers'):''))).join('')}</div><p>文件检查范围为格式、列结构和非空值。训练使用模拟数据，不评判样本质量。</p>`;
  if(step===1) return `<div class="cols">${panel('训练框架配置',field('layer','微调层',['最后 2 层','最后 4 层','全部层'])+field('loss','损失函数',['交叉熵','均方误差','组合损失'])+field('balance','性能权重（0–100）',null,0,100))}
  ${panel('框架预览',`<div id="framework">${framework()}</div>`)}</div>`;
  return monitor(3,framework()+field('rounds','训练轮数'));
}
function framework(){
  return `<p>干净样本 ${sets[0][1]} 条 ＋ 对抗样本 ${sets[1][1]} 条</p><h3>${opts.layer} · ${opts.loss}</h3>${progress(opts.balance)}<p>性能 ${opts.balance}%　效率 ${100-opts.balance}%</p>`;
}
function stat(label,value){return `<div><small>${label}</small><strong>${value}</strong></div>`}
function progress(value){return `<progress max="100" value="${value}"></progress>`}
function monitor(n,config){
  return `<div class="cols train">${panel('训练参数配置',`<fieldset ${job?'disabled':''}>${field('model','模型选择',[...models.map(r=>r[0]),manualModel])}
    <label id="customBox" ${opts.model===manualModel?'':'hidden'}>演示模型名称<input type="text" id="customModel" maxlength="48" value="${esc(customModel)}" placeholder="填写示例名称，无需模型文件"></label>${config}<div class="actions">${btn('train','开始训练','play','primary')}${btn('reset','重置','rotate-ccw')}</div></fieldset><div id="stop">${job?pauseButton()+btn('stop','停止演示','square'):''}</div>`)}
    ${panel('训练监控 · 模拟数据',`<div id="live">${trainingView(n)}</div>`)}</div>`;
}
function trainingView(n){
  const run=training[n], history=run?.history||[], last=history.at(-1);
  const total=run?.total??(n===1?opts.epochs:opts.rounds);

  return `<div class="row between">Epoch　${history.length} / ${total}${badge(run?.status||'等待训练')}</div>${progress(100*history.length/total)}
    <div class="stats">${stat('验证集准确率',last?last.acc+'%':'—')}${stat('敏感信息隐藏率',last?last.hide+'%':'—')}${stat('训练损失',last?.loss??'—')}${stat('每轮耗时',last?last.seconds+' s':'—')}</div>
    ${history.length?curve(history):'<p>启动后显示每轮模拟指标和曲线。</p>'}
    <div class="rounds">${roundTable(history)}</div>
    ${run?.status==='已完成'?btn('html','导出报告','download','primary')+btn('exportTrain','导出 JSON','download'):''}`;
}


function save(filename,value){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  a.download=filename+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function record(title,n,detail,status='已完成'){
  const t=[title,n,status,stamp(),detail];
  tasks.unshift(t);if(status==='已完成') persist();return t;
}
function checkForm(){
  for(const input of document.querySelectorAll('main input[type=number]')){
    input.required=true;
    if(!input.reportValidity()) return false;
  }
  return true;
}
// Simulate a task locally. No uploaded script or model is executed.
function start(kind){
  if(job||!checkForm()) return;
  const n=page, train=kind==='train';
  const chosenModel=opts.model===manualModel?customModel.trim():opts.model;
  if(train&&!chosenModel) return notify('请填写演示模型名称');
  const total=train?(n===1?opts.epochs:opts.rounds):10;
  const title=train?(n===1?'掩码数据集训练':'语义对齐微调'):(kind==='generate'?'生成样本记录':'兼容性验证');
  const task=record(title+'（模拟）',n,'演示任务进行中','运行中');
  job={kind,task,percent:0,paused:false};
  if(train) training[n]={simulation:true,total,history:[],config:n===1?
    {model:chosenModel,framework:opts.framework,batch:opts.batch,lr:opts.lr,records:masked.length}:
    {model:chosenModel,layer:opts.layer,loss:opts.loss,balance:opts.balance,counts:sets.map(a=>a[1])},status:'运行中'};
  if(train) task[5]=training[n];
  let i=0;
  render();
  timer=setInterval(()=>{
    if(job.paused) return;
    i++; job.percent=Math.round(i/total*100);
    if(train){
      const x=i/total;
      training[n].history.push({epoch:i,acc:+(49+46*x**.46).toFixed(1),hide:+(70+28.7*x**.55).toFixed(1),loss:(1.2*Math.exp(-3*x)+.143).toFixed(3),seconds:22+i%4});
    }
    if(i===total){
      clearInterval(timer);task[2]='已完成';
      if(train){
        training[n].status='已完成';task[4]=total+' 轮 · 模拟准确率 95% · 模拟隐藏率 98.7%';
      } else if(kind==='generate'){
        generated=Array.from({length:opts.count},(_,j)=>({id:'DEMO-'+(j+1),type:samples[j%samples.length][0],level:opts.level,simulation:true}));
        report=null; opts.media=generated[0].type;
        task[4]=generated.length+' 条虚构记录';
      } else {
        const list=generated.filter(r=>opts.media==='图文'||r.type===opts.media);
        const pass=list.length-Math.floor(list.length/10);
        report={simulation:true,media:opts.media,total:list.length,pass,rate:(pass/list.length*100).toFixed(1)+'%',note:'模拟规则为每 10 条复核 1 条，通过率 = 通过数 / 验证数。',items:list.map((r,j)=>({...r,result:(j+1)%10?'模拟通过':'需复核'}))};
        task[4]=report.total+' 条 · 模拟通过率 '+report.rate;
      }
      job=null; persist();render();notify(title+'完成');
    }else{
      if(page===n) $('#live').innerHTML=train?trainingView(n):progress(job.percent);
      else if(page===0||page===7) renderConsole();
    }
  },(train?520:180)/speed);
}
function changeStage(i){
  if(!checkForm()) return;
  if(page===1&&i>=1&&!selected.length) return notify('请先勾选至少一个字段');
  if(page===1&&i>=2&&!masked) return notify('请先在第 2 步完成掩码');
  if(page===2&&i===3&&!generated) return notify('请先在第 3 步生成样本记录');
  go(page,i);
}
function example(rows,name){
  data=rows;source=name;selected=DataKit.detect(rows);rule='';masked=training[1]=null;
}
async function upload(k,files){
  if(!files.length||job) return;
  const uploadTarget=main.querySelector('[data-file="'+k+'"]');
  try{
    if(files.length>100||files.reduce((n,f)=>n+f.size,0)>5000000||files.some(f=>!f.size)) throw Error('请选择非空文件，最多 100 个，合计不超过 5 MB');
    const f=files[0];
    if(k!=='multi'&&files.length>1) throw Error('请一次导入一个文件');
    if(k==='multi'){
      if(files.some(f=>!/\.(txt|png|jpe?g|webp)$/i.test(f.name))) throw Error('请选择支持的文本或图片');
      samples=files.map(f=>[/\.txt$/i.test(f.name)?'文本':'图像',f.name]);generated=report=null;
    } else if(k==='script'){
      if(!/\.py$/i.test(f.name)) throw Error('请选择 .py 文件');
      script=f.name;training[1]=null;
    } else if(k==='policy'){
      if(!/\.(txt|json)$/i.test(f.name)) throw Error('请选择 TXT 或 JSON 文件');
      policy=f.name;generated=report=null;
    } else {
      const rows=DataKit.parse(f.name,new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
      if(job||!user||!uploadTarget?.isConnected) return;
      if(k==='data') example(rows,f.name);
      else {
        if(rows.some(r=>Object.values(r).some(v=>!v.trim()))) throw Error('样本中存在空值，请补全后重试');
        sets[Number(k.at(-1))]=[f.name,rows.length];training[3]=null;
      }
    }
    notify('已载入文件');render();
  }catch(err){notify(err.message)}
}
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{
  e.preventDefault(); const area=e.target.closest('[data-upload]');
  if(area) upload(area.dataset.upload,[...e.dataTransfer.files]);
});
document.addEventListener('change',e=>{
  const el=e.target,d=el.dataset;
  if(el.id==='customModel'){
    customModel=el.value;
    training[1]=training[3]=null;
    $('#live').innerHTML=trainingView(page);
  }
  if(d.file){upload(d.file,[...el.files]);el.value='';}
  if(d.col!==undefined){
    const key=Object.keys(data[0])[+d.col];
    selected=el.checked?[...selected,key]:selected.filter(k=>k!==key);
    masked=training[1]=null;
  }
  if(d.key&&!job&&el.checkValidity()&&el.value){
    opts[d.key]=el.type==='number'?+el.value:el.value;
    if(d.key==='model') $('#customBox').hidden=opts.model!==manualModel;
    if(page===2){report=null;if(step===2) generated=null;}
    else if(d.key==='model') training[1]=training[3]=null;
    else training[page]=null;
    if($('#framework')) $('#framework').innerHTML=framework();
    if($('#live')) $('#live').innerHTML=page===2?(step===2?generation():validation()):trainingView(page);
  }
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const [act,arg]=b.dataset.act.split(':'), i=Number(arg);
  if(job && ['next','prev','stage','reset','train','generate','verify'].includes(act)) return;
  if(consoleAction(act,i)) return;
  switch(act){
    case 'go':go(i,steps[i]||0);break;
    case 'import':go(1);break;
    case 'prev':go(page,step-1);break;
    case 'next':changeStage(step+1);break;
    case 'stage':changeStage(i);break;
    case 'close':dialog.close();break;
    case 'guide':popup('使用指南',`<p>初始记录为固定示例，训练指标为模拟数据，新增任务可在日志中查看。请仅使用虚构数据。</p>${[1,2,3].map(n=>`<h3>${n}. ${titles[n]}</h3><p>${stages[n].join(' → ')}</p>`).join('')}<p>掩码在浏览器内处理，需复核选中字段。训练和验证为模拟过程，不执行脚本或模型调用。刷新会清除导入数据，退出会清除本标签页的任务。</p>${btn('close','知道了','','primary')}`);break;
    case 'logout':FedAuth.logout();break;
    case 'html':exportHtml(training[page]);break;
    case 'reset':
      Object.assign(opts,config,{rounds:config.epochs,framework:'PyTorch',layer:'最后 4 层',loss:'交叉熵',balance:60});
      script='内置演示脚本';customModel='';training[1]=training[3]=null;render();break;
    case 'add':popup('新增访客',`<label>用户名<input id="newUser" maxlength="24"></label><p>仅用于本机浏览器演示，统一密码 demo123。</p>${btn('addUser','确认添加','plus','primary')}`);break;
    case 'addUser':{
      const name=$('#newUser').value.trim();
      if(!name||users.some(u=>u.name===name)) return $('#newUser').setCustomValidity('请输入未使用的用户名'),$('#newUser').reportValidity();
      users.push({name,role:'访客'});saveGuests();dialog.close();render();break;
    }
    case 'remove':if(i&&user.role==='管理员') users.splice(i,1);saveGuests();render();break;
    case 'example':example(DataKit.sample,'train_demo.json');render();break;
    case 'detect':rule=$('#rule').value;selected=DataKit.detect(data,rule);masked=training[1]=null;render();break;
    case 'mode':mode=['字符替换','模糊化','部分隐藏'][i];masked=training[1]=null;render();break;
    case 'mask':masked=DataKit.mask(data,selected,mode);record('敏感信息掩码',1,data.length+' 条记录 · '+selected.length+' 个字段 · '+mode);render();notify('掩码完成，请复核后导出');break;
    case 'saveMask':save('masked',masked);break;
    case 'edit':popup('编辑样本备注',`<label>文件名 / 备注<input id="note" maxlength="100" value="${esc(samples[i][1])}"></label>${btn('update:'+i,'保存','save','primary')}`);break;
    case 'update':samples[i][1]=$('#note').value.trim()||samples[i][1];dialog.close();render();break;
    case 'generate':case 'train':case 'verify':start(act);break;

    case 'saveSamples':save('demo-samples',generated);break;
    case 'saveReport':save('demo-validation',report);break;
    case 'exportTrain':save('demo-training',training[page]);break;
    case 'transfer':case 'useGenerated':sets[1]=['模拟样本记录',generated.length];training[3]=null;go(3);break;
  }
});
