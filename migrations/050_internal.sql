-- 링크를 외부 사이트로 보내지 않고 이 페이지 안에서 예약·신청·구매를 받도록 바꾼다.
UPDATE site_settings SET setting_value='["dashboard","users","posts","media","settings","modules","audit","forms","shop"]' WHERE setting_key='enabled_modules';

-- 링크마다 '사이트 안 기능'을 적으면 연결 주소 대신 이 페이지에서 처리한다.
UPDATE board_fields SET required=0,description='외부 사이트로 보낼 때만 입력합니다. 사이트 안 기능을 적은 링크는 비워 두세요. 클릭 수는 관리자 링크 클릭 통계에서 확인합니다.',updated_at=unixepoch()*1000 WHERE id='links-url';
INSERT INTO board_fields(id,board_slug,field_key,field_label,field_type,required,options_json,description,placeholder,sort_order,created_at,updated_at) VALUES
('links-action','links','action','사이트 안 기능','text',0,'[]','예약, 신청서, 스토어 중 하나를 적으면 방문자가 다른 사이트로 나가지 않고 이 페이지에서 처리합니다. 예약은 판매 관리의 예약 상품, 신청서는 신청 접수에서 만든 양식을 씁니다. 외부 사이트로 보낼 링크는 비워 두세요.','예약',1,unixepoch()*1000,unixepoch()*1000),
('links-target','links','target','연결할 항목 주소','text',0,'[]','예약 상품 또는 신청서의 주소(slug)입니다. 비우면 첫 번째 항목을 엽니다.','one-day',2,unixepoch()*1000,unixepoch()*1000);

DELETE FROM post_field_values WHERE field_id='links-url' AND post_id IN (SELECT id FROM posts WHERE board='links' AND slug IN ('one-day','regular','store','group-class'));
INSERT INTO post_field_values(post_id,field_id,value_text,updated_at)
SELECT id,'links-action',CASE slug WHEN 'one-day' THEN '예약' WHEN 'store' THEN '스토어' ELSE '신청서' END,unixepoch()*1000
FROM posts WHERE board='links' AND slug IN ('one-day','regular','store','group-class');
INSERT INTO post_field_values(post_id,field_id,value_text,updated_at)
SELECT id,'links-target',CASE slug WHEN 'one-day' THEN 'one-day' WHEN 'regular' THEN 'regular' ELSE 'group' END,unixepoch()*1000
FROM posts WHERE board='links' AND slug IN ('one-day','regular','group-class');
UPDATE posts SET excerpt='온라인으로 주문하면 포장해서 보내 드립니다',updated_at=unixepoch()*1000 WHERE board='links' AND slug='store';
UPDATE posts SET excerpt='희망 날짜와 인원을 남겨 주시면 연락드립니다',updated_at=unixepoch()*1000 WHERE board='links' AND slug='group-class';
UPDATE boards SET description='분류가 같은 링크끼리 묶여 표시됩니다. 분류를 SNS로 정하면 프로필 아래 아이콘 줄에 들어갑니다. 사이트 안 기능을 적으면 이 페이지에서 예약·신청·구매를 받습니다.',updated_at=unixepoch()*1000 WHERE slug='links';
UPDATE posts SET excerpt='매주 수요일 저녁 7시, 4주 과정입니다. 정원은 6명이며 흙과 유약, 가마 소성비가 포함됩니다.',body='<p>매주 수요일 저녁 7시, 4주 과정입니다. 정원은 6명이며 흙과 유약, 가마 소성비가 포함됩니다.</p><p>신청은 아래 4주 정규반 신청에서 받습니다.</p>',updated_at=unixepoch()*1000 WHERE board='notice' AND slug='winter-class';

-- 추천 작품은 판매 관리의 상품으로 옮긴다.
DELETE FROM posts WHERE board='picks';
DELETE FROM board_fields WHERE board_slug='picks';
DELETE FROM boards WHERE slug='picks';

INSERT INTO products(id,sku,slug,name,description,price,stock_quantity,status,catalog_type,created_at,updated_at) VALUES
('11111111111111111111111111111111','ONE-DAY','one-day','원데이 물레 클래스','<p>물레로 머그나 그릇 1점을 만듭니다. 처음이어도 괜찮아요.</p><p>초벌·재벌 소성 후 3주 안에 완성품을 받으실 수 있습니다.</p>',60000,0,'active','service',unixepoch()*1000-10,unixepoch()*1000),
('22222222222222222222222222222222','MUG','mug','물레 머그 · 회백','<p>손잡이를 따로 붙여 손에 편하게 감기는 회백색 머그입니다. 350 ml.</p>',38000,12,'active','physical',unixepoch()*1000-1,unixepoch()*1000),
('33333333333333333333333333333333','PLATES','plates','크림 접시 3장 세트','<p>지름 19 cm 크림색 접시 3장입니다. 식기세척기를 쓸 수 있습니다.</p>',64000,8,'active','physical',unixepoch()*1000-2,unixepoch()*1000),
('23232323232323232323232323232323','VASE','vase','작은 화병 · 흑갈','<p>한두 송이를 꽂기 좋은 높이 14 cm 화병입니다. 안쪽까지 유약을 입혀 물이 새지 않습니다.</p>',42000,6,'active','physical',unixepoch()*1000-3,unixepoch()*1000);
INSERT INTO product_booking_details(product_id,deposit,duration_minutes,booking_mode,session_times,capacity,unit_label,min_quantity,max_quantity,weekdays,min_notice_hours,book_ahead_days,updated_at)
VALUES('11111111111111111111111111111111',20000,120,'session','["14:00"]',6,'명',1,4,64,24,60,unixepoch()*1000);

INSERT INTO forms(id,slug,title,description,kind,fields_json,consent_text,enabled,created_at,updated_at) VALUES
('regular','regular','4주 정규반 신청','매주 수요일 저녁 7시, 4주 과정입니다. 신청을 확인하면 문자로 수강료 안내를 드립니다.','consultation','[{"key":"name","label":"성함","type":"text","required":true},{"key":"phone","label":"연락처","type":"tel","required":true},{"key":"start","label":"희망 시작","type":"select","required":true,"options":["이번 달","다음 달","날짜가 정해지면 알려 주세요"]},{"key":"level","label":"물레 경험","type":"select","required":true,"options":["처음이에요","원데이 클래스를 해 봤어요","1년 이상 해 봤어요"]},{"key":"memo","label":"남기실 말","type":"textarea","required":false}]','성함과 연락처는 정규반 안내에만 사용하고, 과정이 끝나면 삭제합니다. 이에 동의합니다.',1,unixepoch()*1000,unixepoch()*1000),
('group','group','단체·기업 클래스 문의','회사 워크숍, 생일 모임처럼 여럿이 함께하는 클래스를 상담해 드립니다.','consultation','[{"key":"name","label":"담당자 성함","type":"text","required":true},{"key":"phone","label":"연락처","type":"tel","required":true},{"key":"company","label":"회사·단체명","type":"text","required":false},{"key":"people","label":"인원","type":"select","required":true,"options":["4~6명","7~12명","13명 이상"]},{"key":"date","label":"희망 날짜","type":"date","required":false},{"key":"memo","label":"문의 내용","type":"textarea","required":false}]','담당자 성함과 연락처는 클래스 상담에만 사용하고, 상담이 끝나면 삭제합니다. 이에 동의합니다.',1,unixepoch()*1000,unixepoch()*1000);
UPDATE posts SET excerpt=replace(excerpt,'아래 링크에서 할 수 있어요.','아래에서 바로 할 수 있어요.'),updated_at=unixepoch()*1000 WHERE board='profile' AND slug='profile';
