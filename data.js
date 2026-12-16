'use strict';
const DataKit = (() => {
  const sample = [
    {name:'示例甲',phone:'13800000001',email:'demo01@example.org',department:'研发部',budget:'42000'},
    {name:'示例乙',phone:'13900000002',email:'demo02@example.org',department:'项目部',budget:'36000'},
    {name:'示例丙',phone:'13700000003',email:'demo03@example.org',department:'运营部',budget:'18000'},
    {name:'示例丁',phone:'13600000004',email:'demo04@example.org',department:'设计部',budget:'21500'}
  ];
  function csv(text) {
    const rows = [];
    let quote = false, row = [], value = '';
    for(let i=0;i<text.length;i++){
      const c = text[i];
      if(c === '"'){
        if(quote && text[i+1] === '"'){ value += '"'; i++; }
        else if(quote || !value) quote = !quote;
        else throw Error('CSV 引号位置错误');
      } else if(!quote && (c === ',' || c === '\n')){
        row.push(value);
        value = '';
        if(c === '\n'){
          if(row.length>1 || row[0]) rows.push(row);
          row = [];
        }
      } else value += c;
    }
    if(quote) throw Error('CSV 引号未闭合');
    if(row.length || value) rows.push([...row,value]);
    const head = (rows.shift()||[]).map(k=>k.trim());
    if(new Set(head).size!==head.length || head.some(k=>!k)) throw Error('CSV 列名重复或为空');
    return rows.map(r=>{
      if(r.length!==head.length) throw Error('CSV 每行列数须与表头一致');
      return Object.fromEntries(head.map((k,i)=>[k,r[i]]));
    });
  }
  function parse(name,text){
    text = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    let rows;
    if(/\.csv$/i.test(name)) rows = csv(text);
    else if(/\.json$/i.test(name)){
      try{ rows=JSON.parse(text); } catch { throw Error('JSON 解析失败，请检查格式'); }
      if(!Array.isArray(rows)) rows=[rows];
    } else if(/\.txt$/i.test(name)) rows = text.split('\n').filter(l=>l.trim()).map(text=>({text}));
    else throw Error('请选择 TXT、CSV 或 JSON 文件');
    if(!rows.length || rows.length>10000) throw Error('请提供 1 至 10000 条记录');
    const keys=Object.keys(rows[0]||{});
    if(!keys.length || keys.length>100 || keys.some(k=>!k.trim())) throw Error('需要 1 至 100 个非空字段');
    return rows.map(row=>{
      if(!row || typeof row!=='object' || Array.isArray(row) || Object.keys(row).length!==keys.length ||
        keys.some(k=> !Object.hasOwn(row,k) || (row[k]!==null && typeof row[k]==='object')))
        throw Error('请使用字段一致的单层对象，嵌套数据暂不支持');
      return Object.fromEntries(keys.map(k=>[k,String(row[k]??'')]));
    });
  }
  function detect(rows,extra=''){
    const words=extra.toLowerCase().split(/[,，\s]+/).filter(Boolean);
    return Object.keys(rows[0]).filter(key=>
      /姓名|人名|手机|电话|证件|身份证|邮箱|地址|薪资|收入|预算|机密|密码|name|phone|mobile|email|address|salary|budget|id_?card|password|secret|revenue/i.test(key) ||
      words.some(w=>key.toLowerCase().includes(w)) ||
      rows.some(r=>/1[3-9]\d{9}|\S+@\S+\.\S+|\d{17}[\dXx]/.test(r[key]))
    );
  }
  function mask(rows,keys,mode){
    return rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,v])=>{
      if(!keys.includes(key)||!v) return [key,v];
      const chars=Array.from(v), n=chars.length;
      if(mode==='模糊化') return [key,'[已隐藏]'];
      if(mode==='部分隐藏' && n>=3) {
        const keep=n>=8 ? 2:1;
        return [key,chars.slice(0,keep).join('')+'*'.repeat(n-2*keep)+chars.slice(-keep).join('')];
      }
      return [key,'*'.repeat(n)];
    })));
  }
  return {sample,parse,detect,mask};
})();
if(typeof module!=='undefined') module.exports=DataKit;
