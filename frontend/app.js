const $=s=>document.querySelector(s)
const api='/api/cms/v1/boards/'
const SVG='http://www.w3.org/2000/svg'
function node(tag,text,cls){
 const el=document.createElement(tag)
 if(text)el.textContent=text
 if(cls)el.className=cls
 return el
}
const media=key=>'/media/'+key.split('/').map(encodeURIComponent).join('/')
// 기본으로 들어 있는 링크에 대표 이미지가 없을 때만 쓰는 사진
const seedImages={'one-day':'/class.webp'}
async function load(board){
 const res=await fetch(api+board+'/posts?pageSize=50')
 if(!res.ok)throw Error(board)
 return (await res.json()).data
}
function icon(paths,cls){
 const svg=document.createElementNS(SVG,'svg')
 svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('aria-hidden','true')
 if(cls)svg.setAttribute('class',cls)
 for(const [tag,attrs] of paths){
  const el=document.createElementNS(SVG,tag)
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
  svg.append(el)
 }
 return svg
}
const icons={
 instagram:[['rect',{x:3.5,y:3.5,width:17,height:17,rx:5}],['circle',{cx:12,cy:12,r:4}],['circle',{cx:17.2,cy:6.8,r:.6,class:'dot'}]],
 youtube:[['rect',{x:2.5,y:5.5,width:19,height:13,rx:4}],['path',{d:'M10 9.2v5.6l4.8-2.8z',class:'dot'}]],
 kakao:[['path',{d:'M12 4.5c-4.7 0-8.5 2.9-8.5 6.5 0 2.3 1.6 4.4 4 5.5l-.9 3.4 3.8-2.5c.5.1 1.1.1 1.6.1 4.7 0 8.5-2.9 8.5-6.5S16.7 4.5 12 4.5z'}]],
 blog:[['path',{d:'M5 19h3.5L19 8.5 15.5 5 5 15.5zM13.5 7l3.5 3.5'}]],
 threads:[['path',{d:'M16.5 11.2c-.4-2.4-2-3.7-4.4-3.7-2.6 0-4.3 1.9-4.3 4.6 0 2.8 1.8 4.6 4.4 4.6 2.2 0 3.6-1.1 3.6-2.8 0-1.6-1.3-2.5-3.3-2.5-1.7 0-2.9.8-2.9 2s1 1.8 2.3 1.8M12 3.5c5 0 8 3.3 8 8.5s-3 8.5-8 8.5-8-3.3-8-8.5 3-8.5 8-8.5'}]],
 x:[['path',{d:'M5 5l14 14M19 5 5 19'}]],
 link:[['path',{d:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'}]],
}
function snsIcon(url){
 let host=''
 try{host=new URL(url).hostname.replace(/^www\./,'')}catch{}
 if(host.endsWith('instagram.com'))return icons.instagram
 if(host.endsWith('youtube.com')||host==='youtu.be')return icons.youtube
 if(host.endsWith('kakao.com'))return icons.kakao
 if(host.startsWith('blog.')||host.endsWith('tistory.com')||host.endsWith('brunch.co.kr'))return icons.blog
 if(host.endsWith('threads.net')||host.endsWith('threads.com'))return icons.threads
 if(host==='x.com'||host.endsWith('twitter.com'))return icons.x
 return icons.link
}
const chevron=()=>icon([['path',{d:'m9 6 6 6-6 6'}]],'chev')

let toastTimer
function toast(text){
 const el=$('#toast')
 el.textContent=text
 el.classList.add('show')
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>el.classList.remove('show'),2200)
}
$('#share').onclick=async()=>{
 const data={title:document.title,url:location.href}
 if(navigator.share){
  try{await navigator.share(data)}catch(error){if(error.name!=='AbortError')toast('공유하지 못했습니다. 주소를 직접 복사해 주세요.')}
  return
 }
 try{await navigator.clipboard.writeText(location.href);toast('페이지 주소를 복사했어요.')}
 catch{toast('주소를 복사하지 못했습니다. 주소창에서 직접 복사해 주세요.')}
}

load('profile').then(([item])=>{
 if(!item)return
 $('#name').textContent=item.title
 $('#copy').textContent='© '+item.title
 if(item.category)$('#role').textContent=item.category
 if(item.excerpt)$('#bio').textContent=item.excerpt
 if(item.imageKey){$('#avatar').src=media(item.imageKey);$('#avatar').alt=item.imageAlt||item.title}
 document.title=item.title
}).catch(()=>{})


load('notice').then(([item])=>{
 if(!item)return
 const button=$('#notice')
 button.querySelector('strong').textContent=item.title
 button.hidden=false
 button.onclick=async()=>{
  const dialog=$('#notice-dialog'),body=$('#notice-dialog div')
  $('#dialog-title').textContent=item.title
  body.textContent=item.excerpt||'불러오는 중…'
  dialog.showModal()
  try{
   const res=await fetch(api+'notice/posts/'+encodeURIComponent(item.slug))
   const data=(await res.json()).data
   const doc=new DOMParser().parseFromString(data.bodyHtml,'text/html')
   body.replaceChildren(...[...doc.body.querySelectorAll('p,li')].map(p=>node('p',p.textContent)).filter(p=>p.textContent.trim()))
   if(!body.childElementCount)body.textContent=item.excerpt
  }catch{body.textContent=item.excerpt}
 }
}).catch(()=>{})
for(const dialog of document.querySelectorAll('dialog')){
 dialog.querySelector('.close').onclick=()=>dialog.close()
 dialog.addEventListener('click',event=>{if(event.target===event.currentTarget)event.currentTarget.close()})
}

// ── 페이지 안에서 처리하는 예약·신청서·스토어 ──
const cms='/api/cms/v1/'
const preview=document.documentElement.hasAttribute('data-preview')
const money=n=>Number(n).toLocaleString('ko-KR')+'원'
const productImages={mug:'/p0.webp',plates:'/p1.webp',vase:'/p2.webp','one-day':'/class.webp'}
const productImage=p=>p.imageKey?media(p.imageKey):productImages[p.slug]||''
const plain=html=>new DOMParser().parseFromString(html||'','text/html').body.textContent.replace(/\s+/g,' ').trim()
async function getJson(path){
 const res=await fetch(cms+path)
 if(!res.ok)throw Error(path)
 return (await res.json()).data
}
function sheet(title,...children){
 $('#sheet-title').textContent=title
 $('#sheet-body').replaceChildren(...children)
 if(!$('#sheet').open)$('#sheet').showModal()
 $('#sheet').scrollTop=0
}
const sheetError=text=>sheet('잠시 후 다시 시도해 주세요',node('p',text||'지금은 정보를 불러올 수 없습니다.','sheet-note'))
function field(label,el,hint){
 const box=node('label','','field')
 box.append(node('span',label),el)
 if(hint)box.append(node('small',hint))
 return box
}
function input(name,type,required,attrs={}){
 const el=node(type==='textarea'?'textarea':'input')
 el.name=name
 if(el.tagName==='INPUT')el.type=type
 el.required=required
 Object.assign(el,attrs)
 return el
}
function select(name,options,required){
 const el=node('select')
 el.name=name;el.required=required
 for(const [value,label] of options)el.add(new Option(label,value))
 return el
}
function consentBox(text){
 const box=node('label','','consent'),check=input('consent','checkbox',true)
 box.append(check,node('span',text))
 return box
}
const submitButton=text=>{const b=node('button',text,'solid');b.type='submit';return b}

// 예약: 날짜·회차·인원을 고르고 예약금을 계좌로 입금하면 확정된다.
async function openBooking(slug){
 sheet('예약',node('p','예약 정보를 불러오고 있습니다.','sheet-note'))
 let data
 try{data=await getJson('bookings')}catch{return sheetError()}
 const product=data.products.find(p=>p.slug===slug)||data.products[0]
 if(!product)return sheetError('예약할 수 있는 클래스가 없습니다.')
 const {settings,today}=data
 const head=node('div','','booking-head')
 const src=productImage(product)
 if(src){const img=node('img');img.src=src;img.alt='';img.width=800;img.height=400;head.append(img)}
 head.append(node('p',product.summary,'sheet-note'))
 const facts=node('ul','','facts')
 facts.append(node('li','1'+product.unitLabel+' '+money(product.price)))
 if(product.deposit)facts.append(node('li','예약금 '+money(product.deposit)+' / 1'+product.unitLabel))
 if(product.durationMinutes)facts.append(node('li',Math.round(product.durationMinutes/60*10)/10+'시간'))
 head.append(facts)
 if(!settings.open){
  sheet(product.title,head,node('p','지금은 온라인 예약을 받지 않습니다. 공지를 확인해 주세요.','sheet-note'))
  return
 }
 const cal=node('div','','calendar'),monthLabel=node('strong'),prev=node('button','‹'),next=node('button','›'),days=node('div','','days')
 prev.type=next.type='button';prev.ariaLabel='이전 달';next.ariaLabel='다음 달'
 const nav=node('div','','month');nav.append(prev,monthLabel,next)
 cal.append(nav,days)
 const form=node('form','','sheet-form'),chosen=node('p','','chosen'),result=node('p','','result')
 result.setAttribute('role','status')
 form.hidden=true
 const time=select('time',[],true),qty=select('quantity',[],true)
 // 체험판은 실제 개인정보를 받지 않는다(서버가 체험 고객으로 접수).
 const person=preview?[]:[field('예약자 성함',input('name','text',true,{autocomplete:'name',maxLength:80})),
  field('연락처',input('phone','tel',true,{autocomplete:'tel',placeholder:'010-0000-0000'})),
  field('입금자명',input('depositor','text',false,{maxLength:80}),'예약자와 다를 때만 적어 주세요.')]
 form.append(chosen,field('시간',time),field('인원',qty),...person,consentBox(settings.consentText),submitButton('예약 신청하기'),result)
 sheet(product.title,head,cal,form)
 let month=today.slice(0,7),selected=null,req=0,key=crypto.randomUUID()
 const shift=n=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5)-1+n,1)).toISOString().slice(0,7)
 const last=new Date(Date.parse(today)+product.bookAheadDays*86400000).toISOString().slice(0,7)
 function pick(day,button){
  selected=day
  for(const b of days.querySelectorAll('button'))b.setAttribute('aria-pressed',b===button)
  const open=day.slots.filter(s=>s.state==='open')
  time.replaceChildren(...open.map(s=>new Option(s.time+' · 남은 자리 '+s.remaining+product.unitLabel,s.time)))
  const fill=()=>{
   const slot=open.find(s=>s.time===time.value)
   const max=Math.min(product.maxParty,slot?slot.remaining:product.maxParty)
   qty.replaceChildren(...Array.from({length:Math.max(0,max-product.minParty+1)},(_,i)=>{const n=product.minParty+i;return new Option(n+product.unitLabel,n)}))
  }
  time.onchange=fill;fill()
  chosen.textContent=day.date.replace(/-/g,'.')+' 예약'
  result.textContent=''
  form.hidden=false
  form.scrollIntoView({block:'nearest',behavior:'smooth'})
 }
 async function draw(){
  const n=++req
  monthLabel.textContent=month.replace('-','년 ')+'월'
  prev.disabled=month<=today.slice(0,7);next.disabled=shift(1)>last
  let list
  try{list=(await getJson('bookings/products/'+encodeURIComponent(product.slug)+'/availability?month='+month)).days}catch{days.replaceChildren(node('p','날짜를 불러오지 못했습니다.','sheet-note'));return}
  if(n!==req)return
  days.replaceChildren(...'일월화수목금토'.split('').map(d=>node('span',d,'dow')))
  for(let i=0;i<new Date(month+'-01T00:00:00Z').getUTCDay();i++)days.append(node('span'))
  for(const day of list){
   const b=node('button',String(Number(day.date.slice(-2))))
   b.type='button'
   b.disabled=day.state!=='open'
   b.setAttribute('aria-pressed',selected?.date===day.date)
   b.ariaLabel=day.date+(b.disabled?' 예약 불가':' 예약 가능')
   b.onclick=()=>pick(day,b)
   days.append(b)
  }
 }
 prev.onclick=()=>{month=shift(-1);draw()}
 next.onclick=()=>{month=shift(1);draw()}
 form.oninput=()=>{key=crypto.randomUUID()}
 form.onsubmit=async e=>{
  e.preventDefault()
  if(!form.checkValidity()){result.textContent='모든 항목을 입력하고 안내에 동의해 주세요.';return}
  const btn=form.querySelector('button[type=submit]'),values=Object.fromEntries(new FormData(form))
  btn.disabled=true;result.textContent='보내는 중입니다.'
  try{
   const res=await fetch(cms+'bookings',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({
    product:product.slug,version:product.version,date:selected.date,time:values.time,quantity:Number(values.quantity),consent:true,
    customer:{name:values.name,phone:values.phone,depositor:values.depositor}})})
   const body=await res.json().catch(()=>({}))
   if(!res.ok||!body.ok){
    result.textContent=body.error==='slot_unavailable'||body.error==='capacity_exceeded'?'방금 자리가 찼습니다. 다른 시간을 골라 주세요.':'예약이 접수되지 않았습니다. 입력 내용을 확인해 주세요.'
    if(res.status===409)draw()
    return
   }
   const done=node('div','','done')
   done.append(node('strong','예약 신청을 받았습니다'))
   if(preview)done.append(node('p','체험판이라 실제 예약과 입금은 진행되지 않습니다.'))
   else{
    done.append(node('p','예약번호 '+body.number))
    if(body.amount)done.append(node('p','예약금 '+money(body.amount)+'을 '+settings.bank.name+' '+settings.bank.account+' ('+settings.bank.holder+')로 입금하시면 예약이 확정됩니다.'))
   }
   sheet(product.title,done)
  }catch{result.textContent='전송 여부를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.'}
  finally{btn.disabled=false}
 }
 draw()
}

// 신청서: 관리자 신청서 관리에서 만든 항목을 그대로 보여 준다.
async function openForm(slug){
 sheet('신청',node('p','신청서를 불러오고 있습니다.','sheet-note'))
 let data
 try{data=await getJson('forms/'+encodeURIComponent(slug||'regular'))}catch{return sheetError()}
 if(data.state!=='open')return sheet(data.title,node('p','지금은 신청을 받지 않습니다.','sheet-note'))
 const form=node('form','','sheet-form'),result=node('p','','result')
 result.setAttribute('role','status')
 for(const f of data.fields){
  const el=f.type==='select'?select(f.key,[['','선택해 주세요'],...f.options.map(o=>[o,o])],f.required):input(f.key,f.type,f.required)
  if(f.type==='tel')el.autocomplete='tel'
  form.append(field(f.label+(f.required?'':' (선택)'),el))
 }
 form.append(consentBox(data.consentText),submitButton('보내기'),result)
 sheet(data.title,...(data.description?[node('p',data.description,'sheet-note')]:[]),form)
 let key=crypto.randomUUID()
 form.oninput=()=>{key=crypto.randomUUID()}
 form.onsubmit=async e=>{
  e.preventDefault()
  if(!form.checkValidity()){result.textContent='필수 항목을 입력하고 안내에 동의해 주세요.';return}
  const btn=form.querySelector('button[type=submit]'),values=Object.fromEntries(new FormData(form))
  delete values.consent
  btn.disabled=true;result.textContent='보내는 중입니다.'
  try{
   const res=await fetch(cms+'forms/'+encodeURIComponent(data.slug)+'/submissions',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({version:data.version,consent:true,values})})
   if(!res.ok||!(await res.json()).ok)throw Error()
   $('#sheet').close()
   toast('신청을 보냈습니다. 확인 후 연락드릴게요.')
  }catch{result.textContent='보내지 못했습니다. 입력 내용을 확인하고 다시 시도해 주세요.'}
  finally{btn.disabled=false}
 }
}

// 스토어: 판매 관리의 배송 상품을 보여 주고, 구매는 사이트 장바구니에서 마친다.
let productsCache
const loadProducts=()=>productsCache||=getJson('products').then(list=>list.filter(p=>p.requiresShipping))
function productTile(p){
 const b=node('button','','tile'),img=node('img')
 b.type='button'
 img.src=productImage(p);img.alt='';img.width=480;img.height=480;img.loading='lazy'
 b.append(img,node('strong',p.name),node('span',p.availableQuantity?money(p.price):'품절'))
 b.onclick=()=>openProduct(p)
 return b
}
async function openStore(){
 sheet('작품 구매',node('p','작품을 불러오고 있습니다.','sheet-note'))
 let list
 try{list=await loadProducts()}catch{return sheetError()}
 if(!list.length)return sheet('작품 구매',node('p','지금 판매 중인 작품이 없습니다.','sheet-note'))
 const grid=node('div','','store')
 grid.append(...list.map(productTile))
 sheet('작품 구매',grid)
}
// 결제수단이 없거나 운영 전이면 주문 버튼 대신 안내를 보여 준다.
async function storeOpen(){
 const res=await fetch('/api/store-status')
 if(!res.ok)throw Error()
 return (await res.json()).data.open
}
async function openProduct(p){
 const box=node('div','','product'),img=node('img')
 img.src=productImage(p);img.alt=p.name;img.width=800;img.height=800
 box.append(img,node('p',money(p.price),'price'),node('p',plain(p.description),'sheet-note'))
 const max=Math.min(10,p.availableQuantity)
 if(!max){box.append(node('p','품절되었습니다.','result'));return sheet(p.name,box)}
 let open
 try{open=await storeOpen()}catch{return sheetError()}
 if(!open){box.append(node('p','지금은 온라인 주문을 받지 않습니다. 공지를 확인해 주세요.','result'));return sheet(p.name,box)}
 const form=node('form','','sheet-form'),qty=select('quantity',Array.from({length:max},(_,i)=>[i+1,(i+1)+'개']),true),result=node('p','','result')
 result.setAttribute('role','status')
 const id=input('productId','hidden',false);id.value=p.id
 form.append(id,field('수량',qty),submitButton(preview?'주문하기':'장바구니에 담고 주문하기'),result)
 if(!preview){form.method='post';form.action='/cart/items'}
 else form.onsubmit=async e=>{
  e.preventDefault()
  const btn=form.querySelector('button[type=submit]')
  btn.disabled=true
  try{
   const res=await fetch('/api/preview/order',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:JSON.stringify({items:[{productId:p.id,quantity:Number(qty.value)}]})})
   if(!res.ok||!(await res.json()).ok)throw Error()
   $('#sheet').close()
   toast('주문을 받았습니다. 체험판이라 결제와 배송은 진행되지 않습니다.')
  }catch{result.textContent='주문하지 못했습니다. 수량을 확인해 주세요.'}
  finally{btn.disabled=false}
 }
 box.append(form)
 sheet(p.name,box)
}

const actions={'예약':item=>openBooking(item.fields.target),'신청서':item=>openForm(item.fields.target),'스토어':()=>openStore()}
const internal=item=>Object.hasOwn(actions,(item.fields?.action||'').trim())
function linkTo(item){
 const a=node('a')
 a.href='/go/'+item.id
 if(internal(item))a.onclick=event=>{
  event.preventDefault()
  fetch('/go/'+item.id,{method:'POST',keepalive:true}).catch(()=>{})
  actions[item.fields.action.trim()](item)
 }
 else a.rel='noopener'
 return a
}
function linkImage(item){
 return item.imageKey?media(item.imageKey):seedImages[item.slug]||''
}
function featureCard(item,src){
 const a=linkTo(item),img=node('img'),text=node('span','','text')
 a.className='feature'
 img.src=src;img.alt=item.imageAlt||'';img.width=800;img.height=400
 text.append(node('strong',item.title))
 if(item.excerpt)text.append(node('small',item.excerpt))
 a.append(img,text)
 return a
}
function linkButton(item,src){
 const a=linkTo(item),text=node('span','','text')
 a.className='button'
 if(src){const img=node('img');img.src=src;img.alt='';img.width=88;img.height=88;img.loading='lazy';a.append(img);a.classList.add('has-thumb')}
 text.append(node('strong',item.title))
 if(item.excerpt)text.append(node('small',item.excerpt))
 a.append(text,chevron())
 return a
}

load('links').then(items=>{
 const box=$('#links')
 box.replaceChildren()
 const groups=new Map()
 for(const item of items){
  if(!item.fields?.url&&!internal(item))continue
  if(item.category==='SNS'){
   const li=node('li'),a=linkTo(item)
   a.setAttribute('aria-label',item.title)
   a.title=item.title
   a.append(icon(snsIcon(item.fields.url)))
   li.append(a)
   $('#sns').append(li)
   continue
  }
  const key=item.category||''
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(item)
 }
 let featured=false
 for(const [title,list] of groups){
  const section=node('section','','group')
  if(title)section.append(node('h2',title))
  const ul=node('ul')
  for(const item of list){
   const li=node('li'),src=linkImage(item)
   li.append(src&&!featured?featureCard(item,src):linkButton(item,src))
   if(src)featured=true
   ul.append(li)
  }
  section.append(ul)
  box.append(section)
 }
 if(!box.childElementCount)box.append(node('p','등록된 링크가 없습니다.','status'))
 // /go/번호 로 들어온 사이트 안 기능 링크는 해당 화면을 바로 연다.
 const opened=items.find(item=>location.hash==='#link-'+item.id&&internal(item))
 if(opened){history.replaceState(null,'',location.pathname+location.search);actions[opened.fields.action.trim()](opened)}
}).catch(()=>{$('#links').replaceChildren(node('p','지금은 링크를 불러올 수 없습니다. 잠시 후 다시 확인해 주세요.','status'))})

loadProducts().then(list=>{
 const ul=$('#picks ul')
 for(const p of list){const li=node('li');li.append(productTile(p));ul.append(li)}
 $('#picks').hidden=!ul.childElementCount
}).catch(()=>{})
