import { accountLinks } from '@/lib/accounts';
import { practiceMode } from '@/lib/practice-mode';
import { site } from '@/config/site.config';
import AdminShell from '@/components/admin/AdminShell';
import LinkDesk from '@/components/admin/marketing/LinkDesk';
import { BIO_LINK } from '@/components/admin/marketing/exposure-words';

export const dynamic = 'force-dynamic';

/** 계정 연결 — 한 번만 해 두면 되는 일. 두 곳만 열쇠를 받고, 나머지는 공식 길이 없어 손으로 올린다. */
export default async function AdminConnectPage() {
  const links = await accountLinks();
  const practice = practiceMode();
  return (
    <AdminShell title="계정 연결" back={{ href: '/admin/marketing', label: '지금 할 일' }}>
      {practice && <p className="note mb-8">시안에서는 연결하지 않아요. 순서만 미리 보시고, 본 사이트에 올린 뒤 그곳의 어드민에서 붙여 넣어 주세요.</p>}
      <div className="links">
        <LinkDesk
          which="google"
          name="구글 서치콘솔"
          gives="연결하면 구글 검색에 몇 번 나오고 눌렸는지 저절로 읽어 와요. 읽기만 해요."
          now={links.google}
          practice={practice}
          field="내려받은 열쇠 파일을 열어 전체를 복사해 붙여 넣기"
          steps={[
            { say: '구글 클라우드에서 새 프로젝트를 하나 만들어요. 이름은 아무거나 좋아요.', href: 'https://console.cloud.google.com/projectcreate' },
            { say: '“Google Search Console API”를 찾아 사용을 눌러요.', href: 'https://console.cloud.google.com/apis/library/searchconsole.googleapis.com' },
            { say: '서비스 계정을 하나 만들고, 그 계정의 “키” 탭에서 새 키(JSON)를 만들어 내려받아요.', href: 'https://console.cloud.google.com/iam-admin/serviceaccounts' },
            { say: `서치콘솔의 설정 → 사용자 및 권한에서, 만든 서비스 계정의 이메일을 “제한됨”으로 추가해요. 속성이 ${site.url.replace('https://', '')}인지 봐 주세요.`, href: 'https://search.google.com/search-console/users' }
          ]}
        />
        <LinkDesk
          which="instagram"
          name="인스타그램"
          gives="연결하면 카드를 승인하는 순간 바로 올라가요. 연결 전에는 사진과 글을 챙겨 드려요."
          now={links.instagram}
          practice={practice}
          field="받은 토큰을 붙여 넣기"
          steps={[
            { say: '인스타그램 앱의 설정에서 계정을 “프로페셔널 계정”으로 바꿔요. 이미 그렇다면 넘어가요.' },
            { say: '메타 개발자 사이트에서 앱을 하나 만들고, 쓰임새로 인스타그램을 골라요.', href: 'https://developers.facebook.com/apps/' },
            { say: '앱의 Instagram → “API setup with Instagram login”에서 오키니티 계정을 더하고 Generate token을 눌러요. 게시물을 올리는 권한(content publish)을 꼭 허락해요.' },
            { say: '나온 긴 글자(토큰)를 복사해 아래에 붙여 넣어요.' }
          ]}
        />
        <section>
          <h2 className="q">소개란에 넣을 주소</h2>
          <p className="note mt-1">인스타그램과 틱톡의 소개란 링크를 이 주소로 바꾸면, 어느 카드를 보고 왔는지 예약까지 이어져요.</p>
          <ol className="link-steps">
            <li>
              인스타그램<code>{BIO_LINK}</code>
            </li>
            <li>
              틱톡<code>{BIO_LINK.replace('instagram', 'tiktok')}</code>
            </li>
          </ol>
        </section>
        <section>
          <h2 className="q">네이버 블로그 · 틱톡 · 카카오톡 채널</h2>
          <p className="note mt-1">이 세 곳은 다른 프로그램이 대신 올리는 길을 열어 두지 않았어요. 카드를 승인하면 사진과 글을 챙겨 글쓰기 화면까지 열어 드리고, 올리기는 그 화면에서 한 번만 누르면 돼요.</p>
        </section>
      </div>
    </AdminShell>
  );
}
