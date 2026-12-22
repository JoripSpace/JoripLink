-- 방문자가 회원가입 없이 작품을 주문할 수 있게 하고, 예약·주문을 여는 방법을 관리자에게 안내한다.
INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES('shop_guest_checkout','1',unixepoch()*1000)
 ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at;
UPDATE boards SET description='분류가 같은 링크끼리 묶여 표시됩니다. 분류를 SNS로 정하면 프로필 아래 아이콘 줄에 들어갑니다. 예약과 작품 주문은 판매 관리의 운영 홈에서 결제수단과 운영 상태를 설정해야 열리며, 예약은 예약 설정의 개인정보 동의 안내도 입력해야 합니다.',updated_at=unixepoch()*1000 WHERE slug='links';
