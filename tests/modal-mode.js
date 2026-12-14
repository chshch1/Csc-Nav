// 第四轮回归：弹窗内点空白不该触发校验红字；提交仍强制校验
const fs=require('fs'), path=require('path');
const { JSDOM }=require('jsdom');
const DIR = path.resolve(__dirname, '..');
const results=[]; const check=(n,ok,e)=>{results.push(ok);console.log((ok?'PASS ':'FAIL ')+n+(e?'  -> '+e:''));};
const dom=new JSDOM(fs.readFileSync(path.join(DIR,'index.html'),'utf8'),{url:'https://localhost/index.html',runScripts:'dangerously',pretendToBeVisual:true});
const {window}=dom;
['js/sortable.min.js','js/lang.js','js/main.js'].forEach(f=>{
  let code=fs.readFileSync(path.join(DIR,f),'utf8');
  if(f.endsWith('lang.js')) code=code.replace('const LANG_DATA','window.LANG_DATA');
  window.eval(code);
});
setTimeout(async()=>{
  const doc=window.document, q=s=>doc.querySelector(s), wait=ms=>new Promise(r=>setTimeout(r,ms));
  const errState=id=>{const e=doc.getElementById(id); return e? (e.style.display==='block'&&e.textContent.trim()? '有红字:'+e.textContent : '无') : '无';};
  const border=id=>doc.getElementById(id).style.borderColor||'(空)';

  // 场景一：创建文件夹弹窗，空白处点击（=名称输入框失焦）
  q('#ctrlAddFolderBtn').click(); await wait(200);
  check('创建文件夹模式隐藏网址字段', q('#addUrlGroup').style.display==='none', q('#addUrlGroup').style.display);
  check('创建文件夹模式不显示模式切换复选框', q('#addFolderCheckboxGroup').style.display==='none', q('#addFolderCheckboxGroup').style.display);
  check('创建文件夹标题正确', /创建文件夹|Create Folder/i.test(q('#addModal .modal-header h3').textContent), q('#addModal .modal-header h3').textContent);
  q('#addName').dispatchEvent(new window.FocusEvent('blur',{bubbles:false}));
  await wait(80);
  check('创建文件夹弹窗点空白不报「请输入名称」', errState('addNameError')==='无', errState('addNameError'));
  check('名称框不变红', !/239, 68, 68/.test(border('addName')), border('addName'));

  // 场景二：空表单点确定仍要校验
  q('#confirmAddBtn').click(); await wait(120);
  check('空文件夹名点确定仍提示必填', errState('addNameError').startsWith('有红字'), errState('addNameError'));

  // 场景三：填了会建文件夹
  q('#addName').value='回归目录';
  q('#addName').dispatchEvent(new window.Event('input',{bubbles:true}));
  const before=JSON.parse(window.localStorage.getItem('bookList')||'[]').length;
  q('#confirmAddBtn').click(); await wait(150);
  const after=JSON.parse(window.localStorage.getItem('bookList')||'[]');
  check('填名后可建文件夹', after.length===before+1 && after.some(i=>i.name==='回归目录'&&i.type==='folder'), before+' → '+after.length);

  // 场景四：添加卡片弹窗点空白，两个字段都不报错
  q('#cancelAddBtn').click(); await wait(100);
  q('#ctrlAddBtn').click(); await wait(200);
  q('#addName').dispatchEvent(new window.FocusEvent('blur'));
  q('#addUrl').dispatchEvent(new window.FocusEvent('blur'));
  await wait(80);
  check('添加弹窗点空白不报名称', errState('addNameError')==='无', errState('addNameError'));
  check('添加弹窗点空白不报网址', errState('addUrlError')==='无', errState('addUrlError'));

  // 场景五：输入非法网址失焦留红字
  q('#addUrl').value='abc';
  q('#addUrl').dispatchEvent(new window.Event('input',{bubbles:true}));
  q('#addUrl').dispatchEvent(new window.FocusEvent('blur'));
  await wait(80);
  check('非法网址失焦给出提示', errState('addUrlError').startsWith('有红字'), errState('addUrlError'));

  // 场景六：改成合法值失焦后不留绿框
  q('#addUrl').value='https://ok.com';
  q('#addUrl').dispatchEvent(new window.Event('input',{bubbles:true}));
  q('#addUrl').dispatchEvent(new window.FocusEvent('blur'));
  await wait(80);
  check('合法网址失焦后无残留提示', errState('addUrlError')==='无' && border('addUrl')==='(空)', errState('addUrlError')+' / '+border('addUrl'));

  // 场景六点五：添加弹窗里切换「创建文件夹」→ 标题与网址栏同步，且不误报
  q('#cancelAddBtn').click(); await wait(120);
  q('#ctrlAddBtn').click(); await wait(200);
  const chk=doc.getElementById('addIsFolder');
  chk.checked=false;
  chk.dispatchEvent(new window.Event('change',{bubbles:true}));
  await wait(120);
  check('取消勾选后网址栏出现', doc.getElementById('addUrlGroup').style.display==='block', doc.getElementById('addUrlGroup').style.display);
  check('取消勾选后标题回到「添加卡片」', /添加卡片|Add Card/i.test(q('#addModal .modal-header h3').textContent), q('#addModal .modal-header h3').textContent);
  check('取消勾选不立刻报「请输入网址」', errState('addUrlError')==='无', errState('addUrlError'));
  chk.checked=true;
  chk.dispatchEvent(new window.Event('change',{bubbles:true}));
  await wait(120);
  check('重新勾选后网址栏隐藏且无残留报错', doc.getElementById('addUrlGroup').style.display==='none' && errState('addUrlError')==='无', doc.getElementById('addUrlGroup').style.display+' / '+errState('addUrlError'));
  check('重新勾选后标题为「创建文件夹」', /创建文件夹|Create Folder/i.test(q('#addModal .modal-header h3').textContent), q('#addModal .modal-header h3').textContent);

  // 场景七：修改弹窗预填值点空白不刷绿/红
  q('#cancelAddBtn').click(); await wait(100);
  q('#ctrlEditBtn').click(); await wait(100);
  const first=doc.querySelector('.url-card');
  first.click(); await wait(200);
  const editOpen=doc.getElementById('editModal').style.display==='flex';
  doc.getElementById('editName').dispatchEvent(new window.FocusEvent('blur'));
  await wait(80);
  check('修改弹窗预填值失焦不刷色', !editOpen || border('editName')==='(空)', (editOpen?'已打开，边框=':'未打开，跳过') + border('editName'));

  console.log('\n合计: '+results.filter(Boolean).length+'/'+results.length+' 通过');
  process.exit(results.every(Boolean)?0:1);
},400);
