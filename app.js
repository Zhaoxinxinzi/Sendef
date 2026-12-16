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
const palette=['cyan','cyan','purple','green','blue'];
const stages=[[],['敏感数据筛选与过滤','敏感信息掩码处理','掩码数据集训练'],['多模态数据导入','安全策略匹配','样本生成演示','兼容性验证'],['样本数据导入','训练框架构建','监督微调与评估']];
const stamp=()=>new Date().toLocaleString('sv-SE',{hour12:false});
// Static examples are independent of the current session.
const seedTasks=[
  ['客户服务语料脱敏训练',1,'已完成','2026-04-21 10:24:36','1,280 条样本 · 模拟隐藏率 98.7%'],
  ['图文样本兼容性验证',2,'已完成','2026-04-21 09:48:12','240 条示例 · 模拟通过率 92.5%'],
  ['语义对齐模型微调',3,'已完成','2026-04-20 17:32:08','10 轮 · 模拟验证集准确率 94.3%'],
  ['问答数据掩码处理',1,'已完成','2026-04-20 16:04:52','800 条样本 · 示例记录']
];
let tasks=seedTasks.slice(), users=[{name:'admin',role:'管理员',password:'demo123'},{name:'viewer',role:'访客',password:'demo123'}];
let page=0, step=0, user=users[0], speed=1, job=null, timer, toastTimer;
let data=DataKit.sample, source='train_demo.json', selected=DataKit.detect(data), masked=null, rule='', mode='字符替换';
let samples=[['文本','示例客服工单'],['图像','示例票据图片']], policy='隐私保护示例策略', generated=0, report=null;
let training=[null,null,null,null], sets=[['clean_demo.json',1200],['review_demo.json',240]];
let opts={framework:'PyTorch',batch:32,lr:'2e-5',epochs:10,level:'中',count:100,media:'图文',layer:'最后 4 层',loss:'交叉熵',balance:60,rounds:10};
let script='内置演示脚本', query='', logFilter='全部模块';
const brand=`<div class="brand"><img src="assets/logo.svg" alt="">SenDef</div>`;
function notify(msg){
  $('#toast').textContent=msg; $('#toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500);
}
function popup(title,body){
  dialog.innerHTML=`<div class="row between"><h2>${title}</h2>${tools('close','关闭','x')}</div>${body}`;
  if(!dialog.open) dialog.showModal();
}
function shell(){
  $('header').innerHTML=`${tools('menu','展开导航','menu')}${brand}<b class="platform">敏感信息隐藏的攻防对抗软件</b>${badge('演示环境','demo')}
    <div class="spacer"></div><span class="clock">${icon('clock-3',16)}<time></time></span>${tools('settings','系统设置','settings')}
    <button class="profile" data-act="profile"><i>${icon('user-round',18)}</i>${esc(user.name)}${icon('chevron-down',15)}</button>`;
  $('aside').innerHTML=`<nav>${titles.map((t,i)=>`${['系统导航','核心功能','','','系统管理',''][i]?`<small>${['系统导航','核心功能','','','系统管理',''][i]}</small>`:''}
    <button data-act="go:${i}">${icon(symbols[i],18)}${t}</button>`).join('')}</nav>
    <div class="resources"><h4>${icon('activity',16)}资源监控<small>模拟</small></h4>
    ${[['GPU 显存','49.6 / 80 GB',62],['内存','15.2 / 32 GB',47.5],['CPU 占用','34%',34]].map(([k,v,p])=>`<div class="row between">${k}<span>${v}</span></div><progress max="100" value="${p}"></progress>`).join('')}</div>`;
  tick(); statusBar();
}
function tick(){if($('time')) $('time').textContent=stamp()}
setInterval(tick,1000);
function statusBar(){
  $('footer').innerHTML=`<span><i class="dot"></i>系统运行正常</span><span class="footer-job">${job?esc(job.task[0])+' '+job.percent+'%':'当前无运行任务'}</span><div class="spacer"></div><button data-act="go:4">${icon('scroll-text',14)}运行日志</button><span>SenDef v1.0.0</span>`;
}
function go(p,s=0){
  dialog.close(); document.body.classList.remove('open');
  page=p; step=s; window.scrollTo(0,0); render();
}
function render(){
  document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i===page));
  main.innerHTML=page===0?home():page===4?logs():page===5?accounts():workspace();
  if(job) main.querySelectorAll('select,input,button:not([data-act=stop])').forEach(el=>el.disabled=true);
  statusBar();
}
function spark(values,i){
  const pts=values.map((y,k)=>[k*8,42-y]);
  let d='M'+pts[0];
  for(let k=1;k<pts.length;k++) d+=` C${pts[k][0]-4},${pts[k-1][1]} ${pts[k][0]-4},${pts[k][1]} ${pts[k]}`;
  return `<svg class="spark" viewBox="0 0 104 46" preserveAspectRatio="none"><defs><linearGradient id="s${i}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".4"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path fill="url(#s${i})" d="${d}V46H0Z"/><path d="${d}" stroke-width="2" fill="none" stroke="currentColor"/></svg>`;
}
function art(n){
  const shape=['',
    [2,-12,-26].map((y,i)=>`<g transform="translate(0 ${y})"><path d="M-35 0v7L0 25 35 7V0" fill="url(#b1)" stroke="currentColor"/><path d="M0 -18 35 0 0 18 -35 0Z" fill="url(#a1)" stroke="#83f8ff"/><path d="M0 18v7" stroke="currentColor"/></g>`).join(''),
    `<path d="M0 -42 34 -23V16L0 35 -34 16V-23Z" fill="url(#b2)" stroke="currentColor"/><path d="M0 -42 34 -23 0 -4 -34 -23Z" fill="url(#a2)" stroke="#d0c0ff"/><path d="M0 -4V35L-34 16V-23Z" fill="url(#a2)" opacity=".5"/><path d="M0 -5V35M0 -5 34 -23M0 -5 -34 -23M-17 -13V6L0 16 17 6V-13M-17 -13 0 -23 17 -13" stroke="#dfd3ff" fill="none"/>${[[0,-42],[34,-23],[0,-5],[-34,-23],[0,35],[34,16],[-34,16]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="#f6ebff"/>`).join('')}`,
    `<g transform="skewY(-9)"><path d="M0 -42Q17 -30 32 -30V-7Q32 18 0 35Q-32 18 -32 -7V-30Q-17 -30 0 -42Z" fill="url(#b3)" stroke="currentColor" stroke-width="3"/><path d="M0 -36Q12 -27 27 -26V-7Q26 15 0 29Q-26 15 -27 -7V-26Q-12 -27 0 -36Z" fill="url(#a3)" stroke="#a6ffeb"/><g stroke="white" stroke-width="3" fill="none"><rect x="-11" y="-8" width="22" height="18" rx="3"/><path d="M-7 -9v-4a7 7 0 0 1 14 0v4M0 -2v6"/></g></g>`][n];
  return `<svg class="art" viewBox="-70 -60 140 120"><defs><linearGradient id="a${n}" x2=".65" y2="1"><stop stop-color="white"/><stop offset=".4" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".28"/></linearGradient><linearGradient id="b${n}"><stop stop-color="currentColor"/><stop offset=".52" stop-color="#153560"/><stop offset="1" stop-color="currentColor" stop-opacity=".45"/></linearGradient></defs>
  <g stroke="currentColor" fill="none"><path opacity=".25" d="M-60 14L0 -16 60 14 0 44Z M-47 30V-20L0 -48 47 -20V30" stroke-dasharray="3 5"/><path opacity=".4" d="M-49 21 0 -4 49 21 0 47Z"/></g><circle cx="-49" cy="21" r="2" fill="currentColor"/><circle cx="49" cy="-19" r="2" fill="currentColor"/>${shape}</svg>`;
}
function home(){
  const metrics=[
    ['database','已处理数据量','1,284','万条','cyan',[8,12,9,14,20,15,18,25,22,25,33,29,33,39]],
    ['shield-check','敏感信息隐藏率','98.7','%','green',[8,13,18,13,19,17,25,29,24,28,33,30,35,38]],
    ['boxes','对抗样本总量','56.2','万条','purple',[6,11,9,18,13,16,24,20,26,24,33,29,32,39]],
    ['target','防御成功率','94.3','%','blue',[8,13,11,16,24,18,22,20,29,26,32,30,37,36]]
  ];
  return `<section class="hero">
    <h1>敏感信息隐藏的攻防对抗软件</h1>
    <p>面向大模型的敏感信息保护、对抗样本验证与安全训练平台</p>
    ${btn('guide','使用指南','book-open','guide')}
  </section>
  <div class="metrics" aria-label="静态模拟指标">${metrics.map(([ic,label,val,unit,c,line],i)=>`<section class="metric ${c}"><h4><i>${icon(ic,18)}</i>${label}</h4><div class="number">${val}<small>${unit}</small></div>${spark(line,i)}</section>`).join('')}</div>
  <h2 class="strip">核心功能</h2>
  <div class="modules">${[1,2,3].map(n=>`<button class="module ${palette[n]}" data-act="go:${n}">${art(n)}<strong>${titles[n]}</strong><p>${['','敏感字段识别、数据掩码与安全训练','多模态样本分析与安全策略验证','协同训练与模型防御效果评估'][n]}</p><span>进入模块 ${icon('arrow-right',16)}</span></button>`).join('')}</div>
  <section class="recent"><div class="row between"><h2 class="strip">最近任务</h2>${btn('go:4','查看全部 '+icon('chevron-right',15),'','link')}</div>${taskTable(tasks.slice(0,4))}</section>`;
}
function table(head,rows){
  return `<div class="scroll"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${head.length}">没有匹配记录</td></tr>`}</tbody></table></div>`;
}
function taskTable(list){
  return table(['任务名称','所属模块','任务状态','创建时间','操作'],list.map(t=>[
    `<span class="task ${palette[t[1]]}">${icon(symbols[t[1]],16)}${esc(t[0])}</span>`,titles[t[1]],badge('● '+t[2],t[2]==='已完成'?'ok':''),t[3],btn('task:'+tasks.indexOf(t),'查看详情','','link')]));
}
function filtered(){return tasks.filter(t=>(logFilter==='全部模块'||titles[t[1]]===logFilter)&&t[0].includes(query))}
function logs(){
  return `<div class="row between"><h1>日志查看</h1>${btn('exportLogs','导出日志','download')}</div>
  <section class="panel"><div class="row controls"><input id="q" value="${esc(query)}" placeholder="搜索任务名称"><select id="filter">${options(['全部模块',...titles.slice(1,4)],logFilter)}</select>${btn('search','查询','search','primary')}</div>${taskTable(filtered())}</section>`;
}
function accounts(){
  return `<div class="row between"><h1>用户管理</h1>${btn('add','新增用户','plus','primary',user.role!=='管理员')}</div><p>本次演示中的账号仅在当前页面内有效。管理员可新增和移除访客。</p>
  <section class="panel">${table(['用户名','角色','状态','操作'],users.map((u,i)=>[esc(u.name),u.role,badge(u===user?'当前用户':'可用','ok'),btn('remove:'+i,'移除','trash-2','',!i||user.role!=='管理员')]))}</section>`;
}


function options(list,v){return list.map(s=>`<option ${String(s)===String(v)?'selected':''}>${esc(s)}</option>`).join('')}
function field(k,label,values,min=1,max=100){
  return `<label>${label}${values?`<select data-key="${k}">${options(values,opts[k])}</select>`:`<input data-key="${k}" type="number" min="${min}" max="${max}" value="${opts[k]}">`}</label>`;
}
function panel(title,body){return `<section class="panel"><h3 class="strip">${title}</h3>${body}</section>`}
function drop(k,label,file,accept='.txt,.csv,.json',multiple=false){
  return `<label class="drop" data-upload="${k}">${icon('cloud-upload',30)}<b>${label}</b><small>${accept.toUpperCase().replaceAll(',',' / ')} · 合计 ≤ 5 MB</small><input type="file" data-file="${k}" accept="${accept}" ${multiple?'multiple':''}></label><div class="file">${icon('file-text')}${esc(file)}</div>`;
}
const next=(text='下一步')=>btn('next',text+' '+icon('arrow-right',16),'','primary');
function workspace(){
  const body=page===1?maskView():page===2?multiView():defenseView();
  return `<div class="crumb">${btn('go:0','系统首页','','link')}/ ${titles[page]}</div>
    <div class="row between"><h1>${titles[page]}</h1>${btn('guide','使用指南','book-open')}</div>
    <p>${hints[page]}</p>
    <section class="steps">${stages[page].map((s,i)=>`<button data-act="stage:${i}" class="${i===step?'chosen':''}"><i>${i+1}</i>${s}</button>`).join('')}</section>
    ${body}
    <div class="actions">${step?btn('prev','上一步','arrow-left'):btn('go:0','返回首页','arrow-left')}<div class="spacer"></div>${step<stages[page].length-1?next():''}</div>`;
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
  return `<div class="cols train">${panel('训练参数配置',`<fieldset ${job?'disabled':''}>${config}${btn('train','开始训练','play','primary')}</fieldset><div id="stop">${job?btn('stop','停止演示','square'):''}</div>`)}
    ${panel('训练监控 · 模拟数据',`<div id="live">${trainingView(n)}</div>`)}</div>`;
}
function trainingView(n){
  const run=training[n], history=run?.history||[], last=history.at(-1);
  const total=run?.total??(n===1?opts.epochs:opts.rounds);
  const points=k=>history.map((r,i)=>[10+480*(i+1)/total,147-136*r[k]/100].join(',')).join(' ');
  return `<div class="row between">Epoch　${history.length} / ${total}${badge(run?.status||'等待训练')}</div>${progress(100*history.length/total)}
    <div class="stats">${stat('验证集准确率',last?last.acc+'%':'—')}${stat('敏感信息隐藏率',last?last.hide+'%':'—')}${stat('训练损失',last?.loss??'—')}${stat('每轮耗时',last?last.seconds+' s':'—')}</div>
    <p><b class="cyan">● 准确率</b>　<b class="purple">● 隐藏率</b>　纵轴 0–100% · 横轴训练轮次</p>
    <svg viewBox="0 0 500 160" class="chart">${[11,45,79,113,147].map(y=>`<path d="M10 ${y}h480" stroke="#243654"/>`).join('')}
      ${['acc','hide'].map((k,i)=>`<polyline fill="none" stroke="${i?'#b38bff':'#13d7fc'}" stroke-width="3" points="10,147 ${points(k)}"/>`).join('')}</svg>
    <pre>${history.slice(-3).map((r,i)=>`Epoch ${r.epoch}   Loss ${r.loss}   Accuracy ${r.acc}%`).join('\n')||'等待启动，训练曲线为预设模拟结果'}</pre>
    ${run?.status==='已完成'?btn('exportTrain','导出模拟评估报告','download'):''}`;
}


function save(filename,value){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  a.download=filename+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function record(title,n,detail,status='已完成'){
  const t=[title,n,status,stamp(),detail];
  tasks.unshift(t);return t;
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
  const total=train?(n===1?opts.epochs:opts.rounds):10;
  const title=train?(n===1?'掩码数据集训练':'语义对齐微调'):(kind==='generate'?'生成样本记录':'兼容性验证');
  const task=record(title+'（模拟）',n,'演示任务进行中','运行中');
  job={kind,task,percent:0};
  if(train) training[n]={simulation:true,total,history:[],config:n===1?
    {framework:opts.framework,batch:opts.batch,lr:opts.lr,records:masked.length}:
    {layer:opts.layer,loss:opts.loss,balance:opts.balance,counts:sets.map(a=>a[1])},status:'运行中'};
  let i=0;
  render();
  timer=setInterval(()=>{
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
      job=null; render();notify(title+'完成');
    }else{
      $('#live').innerHTML=train?trainingView(n):progress(job.percent);
      statusBar();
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
      if(job||!user||!main.querySelector('[data-file="'+k+'"]')) return;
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
  if(d.file){upload(d.file,[...el.files]);el.value='';}
  if(d.col!==undefined){
    const key=Object.keys(data[0])[+d.col];
    selected=el.checked?[...selected,key]:selected.filter(k=>k!==key);
    masked=training[1]=null;
  }
  if(d.key&&!job&&el.checkValidity()&&el.value){
    opts[d.key]=el.type==='number'?+el.value:el.value;
    if(page===2){report=null;if(step===2) generated=null;}
    else training[page]=null;
    if($('#framework')) $('#framework').innerHTML=framework();
    if($('#live')) $('#live').innerHTML=page===2?(step===2?generation():validation()):trainingView(page);
  }
});
function loginView(){
  dialog.close();document.body.className='login';user=null;
  example(DataKit.sample,'train_demo.json');samples=[['文本','示例客服工单'],['图像','示例票据图片']];
  sets=[['clean_demo.json',1200],['review_demo.json',240]];generated=report=null;training.fill(null);
  script='内置演示脚本';policy='隐私保护示例策略';tasks=seedTasks.slice();query='';logFilter='全部模块';
  let remembered='';
  try{remembered=localStorage.getItem('sendef-demo-user')||''}catch{}
  main.innerHTML=`<div class="welcome">${brand}<h1>敏感信息隐藏的攻防对抗软件</h1><img src="assets/security.svg" alt=""></div>
  <form class="panel" id="login"><h1>系统登录</h1><p>本地演示账号 admin / demo123</p><label>用户名<input id="username" required value="${esc(remembered||'admin')}"></label>
  <label>密码<input required type="password" id="password" autocomplete="off" placeholder="请输入演示密码"></label>
  <div class="row between"><label class="check"><input id="remember" type="checkbox" ${remembered?'checked':''}>记住用户名</label><button type="button" class="link" data-act="reset">重置演示密码</button></div>
  <button class="primary">登录</button><p>SenDef v1.0.0 · 仅供演示</p></form>`;
}
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id!=='login') return;
  const found=users.find(u=>u.name===$('#username').value.trim()&&u.password===$('#password').value);
  if(!found) return notify('用户名或演示密码不正确');
  user=found;
  try{localStorage.setItem('sendef-demo-user',$('#remember').checked?user.name:'')}catch{}
  document.body.className='';shell();go(0);
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const [act,arg]=b.dataset.act.split(':'), i=Number(arg);
  if(job&&!['stop','close','guide'].includes(act)) return notify('演示任务运行中，请等待完成或停止任务');
  switch(act){
    case 'menu':document.body.classList.toggle('open');break;
    case 'go':query='';logFilter='全部模块';go(i);break;
    case 'prev':go(page,step-1);break;
    case 'next':changeStage(step+1);break;
    case 'stage':changeStage(i);break;
    case 'close':dialog.close();break;
    case 'guide':popup('使用指南',`<p>首页统计、趋势、资源占用与历史任务均为固定示例，新增任务可在日志中查看。请仅使用虚构数据。</p>${[1,2,3].map(n=>`<h3>${n}. ${titles[n]}</h3><p>${stages[n].join(' → ')}</p>`).join('')}<p>掩码在浏览器内处理，需复核选中字段。训练和验证为模拟过程，不执行脚本或模型调用。刷新或退出会清除导入数据与新增任务。</p>${btn('close','知道了','','primary')}`);break;
    case 'settings':popup('系统设置',`<label>模拟任务播放速度<select id="speed">${options([0.5,1,2,4],speed)}</select></label><p>1 为标准速度。首页展示固定示例，系统时间取自本机。</p>${btn('saveSettings','保存设置','save','primary')}`);break;
    case 'saveSettings':speed=+$('#speed').value;dialog.close();notify('设置已保存');break;
    case 'profile':popup('当前用户',`<p>${esc(user.name)} · ${user.role}</p><p>退出后将清空本次导入和新增任务。演示管理员 admin，密码 demo123。</p>${btn('logout','退出登录','log-out')}`);break;
    case 'logout':loginView();break;
    case 'reset':$('#username').value='admin';$('#password').value='demo123';notify('已填入默认管理员演示账号和密码');break;
    case 'add':popup('新增访客',`<label>用户名<input id="newUser" maxlength="24"></label><p>仅用于当前页面演示，统一密码 demo123。</p>${btn('addUser','确认添加','plus','primary')}`);break;
    case 'addUser':{
      const name=$('#newUser').value.trim();
      if(!name||users.some(u=>u.name===name)) return $('#newUser').setCustomValidity('请输入未使用的用户名'),$('#newUser').reportValidity();
      users.push({name,role:'访客',password:'demo123'});dialog.close();render();break;
    }
    case 'remove':if(i&&user.role==='管理员') users.splice(i,1);render();break;
    case 'search':query=$('#q').value.trim();logFilter=$('#filter').value;render();break;
    case 'exportLogs':save('sendef-logs',filtered().map(([task,n,status,time,detail])=>({task,module:titles[n],status,time,detail})));break;
    case 'task':{
      const [name,n,status,time,detail]=tasks[i];
      popup('任务详情',`<h3>${esc(name)}</h3><p>${titles[n]} · ${status}<br>${time}</p><p>${esc(detail)}</p>${btn('go:'+n,'进入模块','arrow-right','primary')}`);break;
    }
    case 'example':example(DataKit.sample,'train_demo.json');render();break;
    case 'detect':rule=$('#rule').value;selected=DataKit.detect(data,rule);masked=training[1]=null;render();break;
    case 'mode':mode=['字符替换','模糊化','部分隐藏'][i];masked=training[1]=null;render();break;
    case 'mask':masked=DataKit.mask(data,selected,mode);record('敏感信息掩码',1,data.length+' 条记录 · '+selected.length+' 个字段 · '+mode);render();notify('掩码完成，请复核后导出');break;
    case 'saveMask':save('masked',masked);break;
    case 'edit':popup('编辑样本备注',`<label>文件名 / 备注<input id="note" maxlength="100" value="${esc(samples[i][1])}"></label>${btn('update:'+i,'保存','save','primary')}`);break;
    case 'update':samples[i][1]=$('#note').value.trim()||samples[i][1];dialog.close();render();break;
    case 'generate':case 'train':case 'verify':start(act);break;
    case 'stop':clearInterval(timer);job.task[2]=training[page].status='已停止';job.task[4]='已停止于 '+job.percent+'%';job=null;render();break;
    case 'saveSamples':save('demo-samples',generated);break;
    case 'saveReport':save('demo-validation',report);break;
    case 'exportTrain':save('demo-training',training[page]);break;
    case 'transfer':case 'useGenerated':sets[1]=['模拟样本记录',generated.length];training[3]=null;go(3);break;
  }
});
shell();render();
