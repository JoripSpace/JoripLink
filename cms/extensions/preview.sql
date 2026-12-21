-- 체험판 배포에만 적용한다: joripspace db migrate --project jorip-link --file cms/extensions/preview.sql
-- 체험판: 예약·주문·신청을 체험 고객으로 접수하고 자정에 지운다. 방문자 개인정보 입력란은 두지 않는다.
INSERT INTO shop_payment_provider_configs(provider,display_name,enabled,status,created_at,updated_at) VALUES('manual','무통장입금',1,'configured',1,1) ON CONFLICT(provider) DO UPDATE SET enabled=1,status='configured';
INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_bank_name','체험 전용',1),('shop_bank_account','000000000000',1),('shop_bank_holder','입금 불가',1),('shop_guest_checkout','1',1),('shop_operating_status','open',1),('shop_bank_deposit_hours','24',1) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value;
UPDATE site_settings SET setting_value=json_set(setting_value,'$.consentText','체험판 예약이라 실제 수업과 입금은 진행되지 않으며, 매일 자정에 삭제되는 것을 확인했습니다.') WHERE setting_key='booking_settings';
CREATE TABLE preview_orders(order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,created_at INTEGER NOT NULL);
CREATE INDEX idx_preview_reset ON preview_orders(created_at,order_id);
UPDATE forms SET consent_text='보낸 내용이 체험 관리자 화면에 공개되고 매일 자정에 삭제되는 것을 확인했습니다.',updated_at=unixepoch()*1000,
 fields_json='[{"key":"name","label":"성함","type":"select","required":true,"options":["수강생 A","수강생 B"]},{"key":"start","label":"희망 시작","type":"select","required":true,"options":["이번 달","다음 달","날짜가 정해지면 알려 주세요"]},{"key":"level","label":"물레 경험","type":"select","required":true,"options":["처음이에요","원데이 클래스를 해 봤어요","1년 이상 해 봤어요"]}]'
 WHERE id='regular';
UPDATE forms SET consent_text='보낸 내용이 체험 관리자 화면에 공개되고 매일 자정에 삭제되는 것을 확인했습니다.',updated_at=unixepoch()*1000,
 fields_json='[{"key":"name","label":"담당자 성함","type":"select","required":true,"options":["담당자 A","담당자 B"]},{"key":"people","label":"인원","type":"select","required":true,"options":["4~6명","7~12명","13명 이상"]},{"key":"when","label":"희망 시기","type":"select","required":true,"options":["이번 달","다음 달","날짜가 정해지면 알려 주세요"]}]'
 WHERE id='group';
