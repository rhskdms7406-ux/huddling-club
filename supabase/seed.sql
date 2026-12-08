-- S1 확인용 시드 데이터 (docs/slices.md S1 완료 조건)
-- ⚠️ 테스트용이다. 공개 전에 운영자가 실제 콘텐츠로 바꾼다. (decisions.md 결정 6, 15)
--   - 영상: youtube_id가 가짜(TEST_...)다. 공식 계정 쇼츠 ID로 바꿔야 S3에서 재생된다.
--   - 고민: 설문 고민 자리에 넣은 예시 문장이다. 실제로는 설문으로 동의받은 고민으로 바꾼다.
--   - 구절: 저작권이 끝난 고전을 운영자가 직접 옮긴 문장이다. 공개 전에 다시 검토한다.
-- 여러 번 실행해도 같은 결과가 되도록 먼저 테스트 데이터를 지운다.

delete from public.videos  where youtube_id like 'TEST_%';
delete from public.worries where source = 'survey' and text like '[예시]%';
delete from public.quotes  where translator = '운영자(예시)';

insert into public.videos (youtube_id, channel_name, emotions) values
  ('TEST_VIDEO_01', '테스트 채널', array['불안','초조함']),
  ('TEST_VIDEO_02', '테스트 채널', array['좌절','무기력']),
  ('TEST_VIDEO_03', '테스트 채널', array['자책','체념']),
  ('TEST_VIDEO_04', '테스트 채널', array['분노','외로움']);

insert into public.worries (text, emotions, source, status) values
  ('[예시] 다들 잘 나가는 것 같은데 나만 제자리인 것 같아요.', array['자책','좌절'], 'survey', 'approved'),
  ('[예시] 회사 분위기가 흔들려서 하루 종일 마음이 불안해요.', array['불안','초조함'], 'survey', 'approved'),
  ('[예시] 아무것도 하기 싫고 손에 잡히는 게 없어요.', array['무기력','체념'], 'survey', 'approved'),
  ('[예시] 팀장님 말 한마디에 하루 종일 화가 가라앉지 않아요.', array['분노'], 'survey', 'approved'),
  ('[예시] 이 고민을 털어놓을 사람이 아무도 없어요.', array['외로움'], 'survey', 'approved'),
  ('[예시] 아직 운영자가 확인하지 않은 고민이에요.', array['불안'], 'survey', 'pending');

insert into public.quotes (text, author, book, translator, emotions) values
  ('너를 괴롭히는 것은 일 그 자체가 아니라, 그 일에 대한 너의 판단이다.', '마르쿠스 아우렐리우스', '명상록', '운영자(예시)', array['불안','자책']),
  ('우리는 실제보다 상상 속에서 더 자주 괴로워한다.', '세네카', '루킬리우스에게 보내는 편지', '운영자(예시)', array['불안','초조함']),
  ('네 힘이 닿는 일과 닿지 않는 일을 나누어라.', '에픽테토스', '엥케이리디온', '운영자(예시)', array['체념','무기력','좌절']),
  ('화를 다스리는 가장 좋은 약은 잠시 미루는 것이다.', '세네카', '화에 대하여', '운영자(예시)', array['분노']),
  ('남이 나를 알아주지 않음을 걱정하지 말고, 내가 남을 알지 못함을 걱정하라.', '공자', '논어', '운영자(예시)', array['외로움','자책']);
