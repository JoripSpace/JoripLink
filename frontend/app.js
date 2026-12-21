const $=s=>document.querySelector(s)
const api='/api/cms/v1/boards/'
function node(tag,text,cls){
 const el=document.createElement(tag)
 if(text)el.textContent=text
 if(cls)el.className=cls
 return el
}
const media=key=>'/media/'+key.split('/').map(encodeURIComponent).join('/')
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

load('profile').then(([item])=>{
 if(!item)return
 $('#name').textContent=item.title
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

load('links').then(items=>{
 const box=$('#links')
 box.replaceChildren()
 const groups=new Map()
 for(const item of items){
  if(!item.fields?.url)continue
  if(item.category==='SNS'){
   const li=node('li'),a=linkTo(item)
   a.textContent=item.title
   li.append(a)
   $('#sns').append(li)
   continue
  }
  const key=item.category||''
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(item)
 }
 for(const [title,list] of groups){
  const section=node('section','','group')
  if(title)section.append(node('h2',title))
  const ul=node('ul')
  for(const item of list){
   const li=node('li'),a=linkTo(item)
   const text=node('span')
   text.append(node('strong',item.title))
   if(item.excerpt)text.append(node('small',item.excerpt))
   a.append(text,node('em','→'))
   a.lastChild.setAttribute('aria-hidden','true')
   li.append(a)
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
