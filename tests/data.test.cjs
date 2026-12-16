const test=require('node:test');
const assert=require('node:assert/strict');
const {parse,mask,detect,sample}=require('../data.js');

test('UTF-8 CSV supports BOM, commas, newlines and doubled quotes',()=>{
  const rows=parse('sample.csv','\uFEFFname,remark\r\nA,"hello,\n""world"""');
  assert.deepEqual(rows,[{name:'A',remark:'hello,\n"world"'}]);
});
test('TXT skips blank lines and masks the whole selected field',()=>{
  const rows=parse('sample.txt','\nContact demo@example.org\n\nsecond line');
  assert.deepEqual(detect(rows),['text']);
  assert.deepEqual(mask(rows,['text'],'模糊化'),[{text:'[已隐藏]'},{text:'[已隐藏]'}]);
});
test('JSON normalizes scalar values and accepts keyword overrides',()=>{
  const rows=parse('sample.json','{"dept":12,"note":null,"other":true}');
  assert.deepEqual(rows,[{dept:'12',note:'',other:'true'}]);
  assert.deepEqual(detect(rows,'Dept'),['dept']);
});
test('partial masking preserves unselected fields without mutating source',()=>{
  const rows=mask(sample,['phone'],'部分隐藏');
  assert.equal(rows[0].phone,'13*******01');
  assert.equal(rows[0].email,sample[0].email);
  assert.equal(sample[0].phone,'13800000001');
  assert.equal(mask([{x:'甲乙'}],['x'],'部分隐藏')[0].x,'**');
});
test('rejects malformed, ambiguous and inconsistent records',()=>{
  for(const s of ['a,b\n1','a,a\n1,2','a\n"bad','a,b\n1,2,3'])assert.throws(()=>parse('bad.csv',s));
  for(const s of ['[]','[{"a":1},{"b":2}]','{"a":{}}','null','[1]','invalid'])assert.throws(()=>parse('bad.json',s));
  assert.throws(()=>parse('bad.txt','\n'));
  assert.throws(()=>parse('bad.xls','test'));
});
