CREATE INDEX idx_public_posts_order ON posts(board,display_order,id) WHERE deleted_at IS NULL AND approval_status='approved' AND visibility='public';
UPDATE site_settings SET setting_value='["dashboard","users","posts","media","settings","modules","audit"]' WHERE setting_key='enabled_modules';
CREATE TABLE link_click_daily(
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0 CHECK(clicks>=0),
  PRIMARY KEY(post_id,day)
) WITHOUT ROWID;
CREATE INDEX idx_link_click_daily_day ON link_click_daily(day,post_id,clicks);
INSERT INTO boards(slug,name,description,default_sort,created_at,updated_at) VALUES('profile','프로필','첫 번째 글의 제목·한 줄 소개·요약·대표 이미지가 페이지 맨 위 프로필로 표시됩니다.','display_asc',unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('profile','profile','도자기 공방 · 원데이 클래스','조립도예공방','성수동 작업실에서 매일 쓰는 그릇을 빚습니다. 클래스 예약과 작품 구매는 아래 링크에서 할 수 있어요.','<p>성수동 작업실에서 매일 쓰는 그릇을 빚습니다.</p>',0,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO boards(slug,name,description,default_sort,created_at,updated_at) VALUES('notice','공지','첫 번째 글이 프로필 아래 공지 줄로 표시됩니다.','display_asc',unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('notice','winter-class','공지','겨울 정규반 신청을 받고 있어요','매주 수요일 저녁 7시, 4주 과정입니다. 정원은 6명이며 흙과 유약, 가마 소성비가 포함됩니다.','<p>매주 수요일 저녁 7시, 4주 과정입니다. 정원은 6명이며 흙과 유약, 가마 소성비가 포함됩니다.</p><p>신청은 아래 정규반 신청 링크에서 받습니다.</p>',0,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO boards(slug,name,description,default_sort,posts_per_page,created_at,updated_at) VALUES('links','링크','분류가 같은 링크끼리 묶여 표시됩니다. 분류를 SNS로 정하면 프로필 아래 아이콘 줄에 들어갑니다.','display_asc',50,unixepoch()*1000,unixepoch()*1000);
INSERT INTO board_fields(id,board_slug,field_key,field_label,field_type,required,description,placeholder,sort_order,created_at,updated_at) VALUES('links-url','links','url','연결 주소','url',1,'방문자가 누르면 이동할 주소입니다. 클릭 수는 관리자 링크 클릭 통계에서 확인합니다.','https://',0,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('links','instagram','SNS','Instagram','','<p>Instagram</p>',0,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('links','youtube','SNS','YouTube','','<p>YouTube</p>',1,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('links','one-day','클래스','원데이 물레 클래스 예약','토요일 오후 2시 · 2시간 · 머그나 그릇 1점 완성','<p>원데이 물레 클래스</p>',2,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('links','regular','클래스','4주 정규반 신청','매주 수요일 저녁 7시 · 정원 6명','<p>4주 정규반</p>',3,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('links','store','작품 구매','온라인 스토어','머그·접시·화병을 소량씩 굽고 판매합니다','<p>온라인 스토어</p>',4,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('links','group-class','문의','단체·기업 클래스 문의','카카오톡 채널로 희망 날짜와 인원을 남겨 주세요','<p>단체 클래스 문의</p>',5,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO post_field_values(post_id,field_id,value_text,updated_at) SELECT id,'links-url',CASE slug WHEN 'instagram' THEN 'https://www.instagram.com/' WHEN 'youtube' THEN 'https://www.youtube.com/' WHEN 'one-day' THEN 'https://booking.naver.com/' WHEN 'regular' THEN 'https://booking.naver.com/' WHEN 'store' THEN 'https://smartstore.naver.com/' ELSE 'https://pf.kakao.com/' END,unixepoch()*1000 FROM posts WHERE board='links';
INSERT INTO boards(slug,name,description,default_sort,created_at,updated_at) VALUES('picks','추천 작품','대표 이미지·제목·요약(가격 등)이 사진 목록으로 표시됩니다.','display_asc',unixepoch()*1000,unixepoch()*1000);
INSERT INTO board_fields(id,board_slug,field_key,field_label,field_type,required,description,placeholder,sort_order,created_at,updated_at) VALUES('picks-url','picks','url','연결 주소','url',1,'작품 판매 페이지 주소입니다. 클릭 수는 관리자 링크 클릭 통계에서 확인합니다.','https://',0,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('picks','mug','머그','물레 머그 · 회백','38,000원','<p>물레 머그</p>',0,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('picks','plates','접시','크림 접시 3장 세트','64,000원','<p>크림 접시 세트</p>',1,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO posts(board,slug,category,title,excerpt,body,display_order,status,published,created_at,updated_at) VALUES('picks','vase','화병','작은 화병 · 흑갈','42,000원','<p>작은 화병</p>',2,'published',1,unixepoch()*1000,unixepoch()*1000);
INSERT INTO post_field_values(post_id,field_id,value_text,updated_at) SELECT id,'picks-url','https://smartstore.naver.com/',unixepoch()*1000 FROM posts WHERE board='picks';
