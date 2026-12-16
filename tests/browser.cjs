const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
 p.on('pageerror',e=>{errors.push(e);console.log(e)});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 await p.goto(require('node:url').pathToFileURL(process.cwd()+'/index.html').href)
 p.setDefaultTimeout(4000)
 const a=act=>p.locator('[data-act="'+act+'"]:visible').last().click(), shot=name=>p.screenshot({path:require('node:os').tmpdir()+'/sendef-'+name+'.png'});
 await shot('home');
 await p.setViewportSize({width:390,height:844});await shot('phone');
 await p.setViewportSize({width:1280,height:840});
 await a('settings'); await p.selectOption('#speed','4'); await a('saveSettings')
 await a('go:1');await shot('fields');
 await p.locator('input[type=file]').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from('phone,public\n13800000000,"hello,there"')});
 await p.getByText('test.csv').waitFor();
 await a('next');await a('mask');
 async function download(act){
  const [d]=await Promise.all([p.waitForEvent('download'),a(act)]);
  return JSON.parse(fs.readFileSync(await d.path(),'utf8'))
 }
 assert.deepEqual(await download('saveMask'),[{phone:'***********',public:'hello,there'}])
 await a('next');await a('train');
 await p.locator('[data-act=exportTrain]').waitFor(); await shot('training')
 assert.equal((await download('exportTrain')).history.length,10)
 await a('go:2');await a('next');await a('next');await a('generate');
 await p.locator('[data-act=saveSamples]').waitFor()
 await a('next');await a('verify');await p.locator('[data-act=transfer]').waitFor();
 assert.equal((await download('saveReport')).total,50)
 await a('transfer');await a('next');await a('next');await a('train');
 await p.locator('[data-act=exportTrain]').waitFor()
 assert.deepEqual((await download('exportTrain')).config.counts,[1200,100])
 await a('go:4');assert.equal((await download('exportLogs')).length,9);
 await a('go:5');await a('add');await p.fill('#newUser','visitor');await a('addUser')
 await a('profile');await a('logout');await p.fill('#password','demo123');await p.click('form .primary');
 await p.locator('.hero').waitFor();assert.equal(errors.length,0);
 console.log('all browser flows passed')
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
