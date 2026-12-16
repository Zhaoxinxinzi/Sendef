'use strict';
// Module numbers 1–3 are reserved for the client workflows.
const meta={
  0:['仪表盘','安全训练全局概览'],
  4:['运行日志','本标签页的任务记录'],
  5:['用户管理','本地演示账号'],
  6:['客户端','模拟节点连接与资源配置'],
  7:['训练任务','任务进度与结果管理'],
  8:['评估记录','按训练任务查看每轮模拟指标'],
  9:['模型库','演示用基座模型'],
  10:['数据集','本地示例与当前导入数据'],
  11:['系统设置','演示训练默认参数']
};
const models=[['Llama-2-7B','7B'],['Gemma-2B','2B'],['GPT-2','124M']];
if(!models.some(r=>r[0]===config.model)) models.push([config.model,'自定义']);
const nodes=[['client_01','在线','A100',1],['client_02','在线','V100',2],['client_03','离线','A100',3]];
const queries={},filters={};
let evaluation=0,logLevel='全部级别';
const initialHistory=[
  {epoch:1,acc:61.3,hide:81.2,loss:1.02,seconds:26},
  {epoch:2,acc:73.6,hide:87.4,loss:0.81,seconds:25},
  {epoch:3,acc:79.2,hide:90.3,loss:0.62,seconds:24},
  {epoch:4,acc:85.1,hide:94.6,loss:0.45,seconds:26},
  {epoch:5,acc:90.8,hide:96.7,loss:0.32,seconds:23},
  {epoch:6,acc:94.3,hide:98.7,loss:0.21,seconds:24}
];
if(tasks.includes(seedTasks[0])){
  seedTasks[0][5]={simulation:true,total:6,status:'已完成',config:{model:models[0][0],records:1280},history:initialHistory};
}
function persist(){
  const completed=tasks.filter(t=>!['运行中','已暂停'].includes(t[2])).slice(0,100);
  try { sessionStorage.setItem('sendef.timeline',JSON.stringify(completed)); }
  catch { notify('浏览器存储不可用，记录仅在当前页面保留'); }
}
function saveGuests(){ FedAuth.setGuests(users.slice(1).map(u=>u.name)); }
function roundTable(rows){
  return table(['轮次','准确率','隐藏率','损失','耗时'],rows.map(r=>[r.epoch,r.acc+'%',r.hide+'%',r.loss,r.seconds+' s']));
}
function exportHtml(run){
  const doc=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>敏感信息隐藏的攻防对抗系统 模拟训练报告</title>
    <style>body{max-width:880px;margin:40px auto;padding:20px;font:15px/1.7 system-ui;color:#162139}table{width:100%;border-collapse:collapse}td,th{padding:10px;text-align:left;border-bottom:1px solid #ddd}th{background:#f2f2ff}pre{background:#f5f5fa;padding:16px;white-space:pre-wrap}</style>
    <h1>敏感信息隐藏的攻防对抗系统 模拟训练报告</h1><p>仅用于流程演示。以下指标由预设公式或示例数据生成，未运行真实模型。</p>
    <h2>任务配置</h2><pre>${esc(JSON.stringify(run.config,null,2))}</pre>
    <p>${esc(run.status)} · ${run.history.length} / ${run.total} 轮</p>
    <style>.chart{display:block;max-width:610px;fill:#3e4555;font:12px system-ui}.legend{color:#805ada}.legend b{color:#007850}</style>
    <h2>逐轮结果</h2>${curve(run.history)}${roundTable(run.history)}</html>`;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'}));
  a.download='敏感信息隐藏的攻防对抗系统-模拟训练报告.html'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function pauseButton(){ return btn('pause',job.paused?'继续':'暂停',job.paused?'play':'pause'); }
function matches(row,status){
  const filter=filters[page];
  return (!filter||filter.startsWith('全部')||filter===status) &&
    row.join(' ').toLowerCase().includes((queries[page]||'').toLowerCase());
}
function toolbar(label,choices=[],actions=''){
  return `<div class="toolbar"><div class="toolbar-left">
    <input id="query" type="search" placeholder="搜索${label}" value="${esc(queries[page]||'')}">
    ${choices.length?`<select aria-label="筛选" id="filter">${options(choices,filters[page])}</select>`:''}
    </div><div class="toolbar-right">${actions}</div></div>`;
}
const listCard=content=>`<div class="card">${content}</div>`;
function curve(history){
  const line=k=>history.map((r,i)=>[42+i*448/Math.max(1,history.length-1),175-1.55*r[k]].join(',')).join(' ');
  return `<svg viewBox="0 0 520 212" class="chart">
    ${[0,25,50,75,100].map(v=>`<path d="M42 ${175-v*1.55}H498" stroke="#ffffff20"/><text x="2" y="${179-v*1.55}">${v}%</text>`).join('')}
    ${['acc','hide'].map((k,i)=>`<g stroke="${i?'#2ee9a6':'#ae97ff'}"><polyline points="${line(k)}" stroke-width="3" fill="none"/>${history.map((r,j)=>`<circle cx="${42+j*448/Math.max(1,history.length-1)}" cy="${175-1.55*r[k]}" r="3" fill="#19182e"><title>第 ${r.epoch} 轮 · ${r[k]}%</title></circle>`).join('')}</g>`).join('')}
    <text x="40" y="202">第 1 轮</text>${history.length>1?`<text x="450" y="202">第 ${history.length} 轮</text>`:''}</svg>
    <div class="legend"><span>● 验证集准确率</span>　<b>● 敏感信息隐藏率</b></div>`;
}
function dashboard(){
  const latest=tasks.find(t=>t[5]?.history.length);
  const history=latest?.[5].history||[];
  const last=history.at(-1);
  const stats=[
    ['在线客户端',nodes.filter(r=>r[1]==='在线').length+' / '+nodes.length,'模拟节点'],
    ['进行中任务',job&&!job.paused?1:0,job?.task[0]||'当前无运行任务'],
    ['最新准确率',last?last.acc+'%':'—','最近一次有评估记录的训练'],
    ['敏感信息隐藏率',last?last.hide+'%':'—','与最新准确率来自同一轮']
  ];
  return `<div class="stat-grid">${stats.map(([k,v,n])=>`<div class="stat-card"><div class="stat-label">${k}</div><div class="stat-value">${v}</div><div class="stat-meta">${n}</div></div>`).join('')}</div>
    <div class="panel-grid"><div class="card"><div class="card-hd"><div><h3 class="card-title">训练评估</h3><p class="card-sub">${esc(latest?.[0]||'暂无评估记录')}</p></div>${btn('go:8','评估记录 →','','ghost')}</div>
    <div class="card-bd">${curve(history)}</div></div>
    <div class="card"><div class="card-hd"><h3 class="card-title">最近动态</h3></div><div class="card-bd"><ul class="timeline">
    ${tasks.slice(0,4).map(t=>`<li class="timeline-item"><div class="timeline-dot success"></div><div class="timeline-body"><strong>${esc(t[0])}</strong><span>${esc(t[4])}</span></div><span class="timeline-time">${t[3].slice(11)}</span></li>`).join('')}</ul></div></div></div>
    <div class="card"><div class="card-hd"><h3 class="card-title">最近任务</h3>${btn('go:7','查看全部 →','','ghost')}</div>${jobsTable(tasks.slice(0,5))}</div>`;
}
function jobsTable(rows){
  return table(['任务名称','所属模块','模型','进度','状态','创建时间','操作'],rows.map(t=>[
    esc(t[0]),titles[t[1]],esc(t[5]?.config.model||'—'),job?.task===t?job.percent+'%':t[5]?t[5].history.length+' / '+t[5].total:'—',
    badge(t[2],t[2]==='已完成'?'done':'running'),t[3],btn('task:'+tasks.indexOf(t),'详情','','link-btn accent')+
      (job?.task===t?' '+pauseButton()+' '+btn('stop','停止'):'')
  ]));
}
function runs(){return tasks.filter(t=>t[5]?.history.length)}
function evaluationView(){
  const list=runs();
  if(!list.length) return panel('评估记录','暂无评估记录，请先在客户端进行训练演示。');
  if(!list[evaluation]) evaluation=0;
  const run=list[evaluation][5];
  return `<div class="toolbar"><select id="run" aria-label="选择任务">${list.map((t,i)=>`<option value="${i}" ${i===evaluation?'selected':''}>${esc(t[0])} · ${t[3]}</option>`).join('')}</select>
    ${btn('report','导出模拟报告','download','primary')}</div>${listCard(roundTable(run.history))}`;
}
function resources(){
  if(page===6) return nodes;
  if(page===9) return models;
  return [[source,data.length,'掩码训练'],...sets.map(([name,n],i)=>[name,n,i?'对抗样本':'干净样本']),['图文示例库',samples.length,'多模态验证']];
}
function resourceView(){
  const list=resources();
  const head=page===6?['客户端','状态','模拟 GPU','模块']:page===9?['基座模型','参数规模','训练记录数']:['数据集','条目数','用途'];
  const rows=list.flatMap((r,i)=>{
    if(!matches(r,r[1])) return [];
    const row=r.map(esc);
    if(page===6) row[3]=titles[r[3]];
    if(page===9) row.push(tasks.filter(t=>t[5]?.config.model===r[0]).length);
    row.push(btn('resource:'+i,'详情','','link-btn accent')+(page===6?' '+btn('toggle:'+i,r[1]==='在线'?'断开':'连接','','ghost'):''));
    return [row];
  });
  return toolbar(head[0],page===6?['全部状态','在线','离线']:[],btn('refresh','刷新','refresh-cw')+
    (page===10?btn('import','导入数据集','plus','primary'):btn('newResource',page===6?'添加客户端':'注册模型','plus','primary')))+listCard(table([...head,'操作'],rows));
}
function level(t){return t[2]==='已停止'?'WARN':'INFO'}
function filtered(){
  return tasks.filter(t=>matches(t.slice(0,5),titles[t[1]])&&(logLevel==='全部级别'||level(t)===logLevel));
}
function consoleContent(){
  switch(page){
    case 0:return dashboard();
    case 4:return toolbar('日志',['全部模块',...titles.slice(1,4)],`<select aria-label="日志级别" id="logLevel">${options(['全部级别','INFO','WARN'],logLevel)}</select>`+btn('refresh','刷新','refresh-cw')+btn('exportLogs','导出日志','download','primary'))+
      listCard(`<div class="log-viewer">${filtered().map(t=>`<p>${t[3]}　[${t[2]==='已停止'?'WARN':'INFO'}]　${esc(t[0])}　${esc(t[4])}</p>`).join('')||'没有匹配的日志'}</div>`);
    case 5:return toolbar('用户名',[],btn('add','新增访客','plus','primary',user.role!=='管理员'))+
      listCard(table(['用户名','角色','状态','操作'],users.flatMap((u,i)=>matches([u.name])?[[esc(u.name),u.role,u.name===user.user?'当前用户':'可用',btn('remove:'+i,'移除','','ghost',!i||user.role!=='管理员')]]:[])));
    case 7:return toolbar('任务',['全部状态','运行中','已暂停','已完成','已停止'],btn('go:1','新建任务','plus','primary'))+
      listCard(jobsTable(tasks.filter(t=>matches([...t.slice(0,5),titles[t[1]],t[5]?.config.model],t[2]))));
    case 8:return evaluationView();
    case 11:return panel('演示训练默认参数',`<form id="settings"><div class="form-grid">
      ${[['speed','播放速度',[0.5,1,2,4]],['model','基座模型',models.map(r=>r[0])],['lr','学习率',['1e-5','2e-5','5e-5','1e-4']],['batch','批次大小'],['epochs','训练轮数']].map(([key,label,list])=>`<div class="field"><label for="${key}">${label}</label>${list?`<select name="${key}" id="${key}">${options(list,config[key])}</select>`:`<input type="number" id="${key}" name="${key}" required min="1" max="${key==='batch'?1024:100}" value="${config[key]}">`}</div>`).join('')}
      </div><p class="hint">设置保存在本机浏览器。播放速度对下一次演示生效，训练配置在重置或重新打开客户端时生效。</p></form>
      ${btn('saveSettings','保存','','primary')} ${btn('resetSettings','恢复默认')}`);
    default:return resourceView();
  }
}
function renderConsole(){
  const [title,desc]=meta[page];
  $('#pageTitle').textContent=title;
  $('#pageDesc').textContent=desc;
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===routes[page]));
  const focused=document.activeElement?.id==='query', pos=focused?$('#query').selectionStart:0;
  $('#consoleBody').innerHTML=consoleContent();
  if(focused){$('#query').focus();$('#query').setSelectionRange(pos,pos);}
}
function consoleAction(act,i){
  switch(act){
    case 'refresh':renderConsole();notify('已刷新');break;
    case 'exportLogs':save('敏感信息隐藏的攻防对抗系统-运行日志',filtered().map(([task,n,status,time,detail])=>({task,module:titles[n],status,time,detail})));break;
    case 'report':exportHtml(runs()[evaluation][5]);break;
    case 'task':{
      const [name,n,status,time,detail,run]=tasks[i];
      popup('任务详情',`<h3>${esc(name)}</h3><p>${titles[n]} · ${status}<br>${time}</p><p>${esc(detail)}</p>
       ${run?`<pre>${esc(JSON.stringify(run.config,null,2))}</pre>`:''}
       ${btn('go:'+n,'进入模块','arrow-right','primary')} ${run?.history.length?btn('review:'+i,'查看评估记录'):''}`);break;
    }
    case 'review':evaluation=runs().indexOf(tasks[i]);go(8);break;
    case 'resource':popup(meta[page][0]+'详情',`<pre>${esc(JSON.stringify(resources()[i],null,2))}</pre>`);break;
    case 'toggle':nodes[i][1]=nodes[i][1]==='在线'?'离线':'在线';render();break;
    case 'newResource':popup(page===6?'添加模拟客户端':'注册演示模型',`<label>名称<input id="name" type="text" maxlength="36" required></label>
       <label>${page===6?'模拟 GPU':'参数规模'}<input id="spec" type="text" maxlength="24" value="${page===6?'A100':'7B'}" required></label><p>仅登记在当前页面，刷新后清除。</p>${btn('create','确认','','primary')}`);break;
    case 'create':{
      const name=$('#name').value.trim(), spec=$('#spec').value.trim();
      if(!name||!spec||name===manualModel||resources().some(r=>r[0]===name)){
        $('#name').setCustomValidity('请填写完整且使用不同的名称');$('#name').reportValidity();return true;
      }
      if(page===6) nodes.push([name,'在线',spec,1]);else models.push([name,spec]);
      dialog.close();render();break;
    }
    case 'saveSettings':case 'resetSettings':{
      if(act==='saveSettings'&&!$('#settings').reportValidity()) return true;
      const v=act==='resetSettings'?defaults:Object.fromEntries(new FormData($('#settings')));
      Object.assign(config,v,{epochs:+v.epochs,speed:+v.speed,batch:+v.batch});
      speed=config.speed;localStorage.setItem('sendef.settings',JSON.stringify(config));render();notify('设置已保存');break;
    }
    case 'pause':
      if(job){
        job.paused=!job.paused;job.task[2]=job.paused?'已暂停':'运行中';
        if(job.task[5]) job.task[5].status=job.task[2];
        render();
      }break;
    case 'stop':
      if(job){
        clearInterval(timer);job.task[2]='已停止';
        if(job.task[5]) job.task[5].status='已停止';
        job.task[4]='已停止于 '+job.percent+'%';job=null;persist();render();
      }break;
    default:return false;
  }
  return true;
}
document.addEventListener('input',e=>{
  if(['name','newUser'].includes(e.target.id)) e.target.setCustomValidity('');
  if(e.target.id==='query'){queries[page]=e.target.value;renderConsole();}
});
document.addEventListener('change',e=>{
  if(e.target.id==='logLevel'){logLevel=e.target.value;renderConsole();}
  if(e.target.id==='filter'){filters[page]=e.target.value;renderConsole();}
  if(e.target.id==='run'){evaluation=+e.target.value;renderConsole();}
});
if(user){
  $('#userName').textContent=user.name;
  $('#userAvatar').textContent=user.name.slice(0,1);
  $('#logoutBtn').onclick=FedAuth.logout;
  document.addEventListener('click',e=>{
    if(e.target===$('#sidebar')) $('#sidebar').classList.remove('open');
  });
  $('#menuToggle').onclick=()=>$('#sidebar').classList.toggle('open');
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>go(routes.indexOf(b.dataset.view)));
  window.addEventListener('hashchange',route);
  route();
}
