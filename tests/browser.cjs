const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path'),os=require('node:os');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
    p.on('pageerror',e=>{errors.push(e);console.error(e)});
    p.setDefaultTimeout(4500);
    const click=sel=>p.locator(sel).first().click();
    const a=act=>click('[data-act="'+act+'"]:visible');
    const view=name=>click('[data-view="'+name+'"]');
    const link=href=>click('a[href="'+href+'"]:visible');
    const shot=async name=>{
      await p.waitForTimeout(180);
      await p.screenshot({path:path.join(os.tmpdir(),'SensHideDef-'+name+'.png')});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
    };
    async function download(act){
      const [d]=await Promise.all([p.waitForEvent('download'),a(act)]);
      const text=fs.readFileSync(await d.path(),'utf8');
      return d.suggestedFilename().endsWith('.json')?JSON.parse(text):text;
    }
    await p.goto(process.env.DEMO_URL||require('node:url').pathToFileURL(process.cwd()+'/index.html').href);
    await p.fill('#password','admin123');await click('#loginForm button');
    await p.waitForURL('**/systems.html');await shot('systems');
    assert.match(await p.locator('a[href="placeholder.html"] h3').innerText(),/SensHideDef$/);
    await link('secfed.html');await link('admin.html#jobs');
    await p.locator('#view-jobs.active').waitFor();
    await link('ui_demo.html');await p.fill('#rounds','1');await click('#btnGenerate');
    await p.locator('#btnExport:enabled').waitFor();
    await link('systems.html');await link('placeholder.html');await shot('portal');
    await link('sendef.html#dashboard');await shot('dashboard');
    for(const v of ['clients','models','datasets','jobs','evaluation','logs','users','settings']){
      await view(v);await p.locator('[data-view="'+v+'"].active').waitFor();
    }
    await p.selectOption('#speed','4');await a('saveSettings');
    await link('#mask');await shot('fields');
    assert.match(await p.title(),/^SensHideDef/);
    await p.locator('input[type=file]:visible').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from('phone,public\n13800000000,"hello,there"')});
    await p.getByText('test.csv').waitFor();
    await a('next');await a('mask');
    assert.deepEqual(await download('saveMask'),[{phone:'***********',public:'hello,there'}]);
    await a('next');
    await p.selectOption('[data-key=model]','自定义（手动输入）');
    await p.fill('#customModel','Demo-Model');await a('train');await a('pause');await link('#dashboard');
    await view('jobs');await a('pause');await link('#mask');
    await p.locator('[data-act=exportTrain]').waitFor();await shot('training');
    assert.equal((await download('exportTrain')).history.length,10);
    const html=await download('html');
    assert.match(html,/SensHideDef 模拟训练报告/);
    assert.match(html,/Demo-Model/);
    assert.match(html,/<polyline/);
    await a('reset');
    await a('go:2');await a('next');await a('next');await a('generate');
    await p.locator('[data-act=saveSamples]').waitFor();
    await a('next');await a('verify');await p.locator('[data-act=transfer]').waitFor();
    assert.equal((await download('saveReport')).total,50);
    await a('transfer');await a('next');await a('next');await a('train');
    await p.locator('[data-act=exportTrain]').waitFor();
    assert.deepEqual((await download('exportTrain')).config.counts,[1200,100]);
    await link('#dashboard');await view('logs');assert.equal((await download('exportLogs')).length,9);
    await view('users');await a('add');await p.fill('#newUser','visitor');await a('addUser');
    await link('placeholder.html');await link('sendef.html#evaluation');
    assert.match(await download('report'),/1200/);
    await p.setViewportSize({width:390,height:844});await shot('mobile-evaluation');
    await click('#menuToggle');await view('dashboard');await shot('mobile-dashboard');
    await click('#menuToggle');await link('#mask');await shot('mobile-client');
    await a('logout');await p.waitForURL('**/login.html');
    await p.fill('#username','visitor');await p.fill('#password','demo123');await click('#loginForm button');
    await p.waitForURL('**/systems.html');await link('placeholder.html');await shot('mobile-portal');
    await link('sendef.html#logs');assert.equal((await download('exportLogs')).length,4);
    assert.equal(errors.length,0);
    console.log('Both systems and all SensHideDef workflows passed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
