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
function linkTo(item){
 const a=node('a')
 a.href='/go/'+item.id
 a.rel='noopener'
 return a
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
  const dialog=$('dialog'),body=$('dialog div')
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
$('dialog .close').onclick=()=>$('dialog').close()
$('dialog').addEventListener('click',event=>{if(event.target===event.currentTarget)event.currentTarget.close()})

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
  if(!item.fields?.url)continue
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
}).catch(()=>{$('#links').replaceChildren(node('p','지금은 링크를 불러올 수 없습니다. 잠시 후 다시 확인해 주세요.','status'))})

load('picks').then(items=>{
 const list=$('#picks ul')
 items.filter(item=>item.fields?.url).forEach((item,index)=>{
  const li=node('li'),a=linkTo(item),img=node('img')
  img.src=item.imageKey?media(item.imageKey):'/p'+(index%3)+'.webp'
  img.alt=item.imageAlt||item.title
  img.loading='lazy'
  img.width=480;img.height=480
  a.append(img,node('strong',item.title))
  if(item.excerpt)a.append(node('span',item.excerpt))
  li.append(a)
  list.append(li)
 })
 $('#picks').hidden=!list.childElementCount
}).catch(()=>{})
