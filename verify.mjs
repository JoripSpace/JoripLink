import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
const db=new DatabaseSync(':memory:')
for(const file of fs.readdirSync('migrations').sort()){try{db.exec(fs.readFileSync('migrations/'+file,'utf8'))}catch(e){console.log(file);throw e}}
console.log(db.prepare('select slug from boards').all().map(row=>row.slug))
const plans=[
 "SELECT * FROM posts WHERE board='links' AND deleted_at IS NULL AND approval_status='approved' AND ((status='published' AND (published_at IS NULL OR published_at<=1)) OR (status='scheduled' AND scheduled_at<=1)) AND visibility='public' ORDER BY display_order,id LIMIT 50",
 "SELECT post_id,SUM(clicks) clicks FROM link_click_daily WHERE day>=1 AND day<2 GROUP BY post_id",
 "SELECT day,SUM(clicks) clicks FROM link_click_daily WHERE day>=1 AND day<2 GROUP BY day ORDER BY day DESC",
 "INSERT INTO link_click_daily(post_id,day,clicks) VALUES(1,1,1) ON CONFLICT(post_id,day) DO UPDATE SET clicks=clicks+1",
 "SELECT v.value_text url FROM posts p JOIN board_fields f ON f.board_slug=p.board AND f.field_key='url' AND f.enabled=1 JOIN post_field_values v ON v.post_id=p.id AND v.field_id=f.id WHERE p.id=1 AND p.board IN ('links','picks') AND p.deleted_at IS NULL",
 "SELECT id,board,title,category,status FROM posts WHERE board IN ('links','picks') AND deleted_at IS NULL ORDER BY board,display_order,id LIMIT 200",
]
for(const q of plans){
 const plan=db.prepare('EXPLAIN QUERY PLAN '+q).all().map(r=>r.detail).join(' | ')
 console.log(plan)
 if(/SCAN (?!CONSTANT)/.test(plan))throw Error('인덱스를 사용하지 않는 조회: '+q+'\n'+plan)
}
