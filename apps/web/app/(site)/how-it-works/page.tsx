import type { Metadata } from 'next';
import Link from 'next/link';
import { FairDice } from 'fairdice-ir';
import { getDict } from '@/lib/locale';
import { PageHero } from '@/components/Seal';
import { Code } from '@/components/CodeTabs';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.how.title, description: t.how.subtitle };
}

const CONTENT = {
  en: {
    steps: [
      ['how-commit', '1. The seed is locked before the game', 'The game server picks a secret 256-bit seed and sends only its SHA-256 fingerprint (the commitment) to the players\' apps, in the background. A hash cannot be reversed, so nobody learns anything about future rolls, but the server can no longer switch to another seed: any other seed would produce a different fingerprint.'],
      ['how-play', '2. Players mix in their own randomness', "Each player's app answers the fingerprint with a random seed of its own; without player apps, the game uses the next value of the public beacon. Because this arrives after the server seed is locked, the operator could not have searched for a seed that favours anyone. Players do not have to do anything."],
      ['icon-history', '3. Every roll is numbered', 'Roll number k is HMAC-SHA256(server seed, client seed : k). The counter makes every roll unique and ordered: a roll cannot be silently repeated, skipped or replaced, because the proof states exactly how many draws happened and of which kind.'],
      ['how-reveal', '4. One link proves the whole match', 'When the game ends the seed is revealed inside a link. The player\'s app recomputes every roll, checks the fingerprint it received at the start and that its own seed was used, and shows a "verified" badge. Anyone can open the link for the full report. No server, not even ours, has to be trusted.'],
    ],
    actorsTitle: 'Who could cheat, and why they cannot',
    actors: [
      ['The game operator', 'Committed to the seed before knowing the players\' seeds. Changing it afterwards breaks the hash, and dropping a player\'s seed is caught by that player\'s app.'],
      ['A player', 'Never sees the server seed until the end, so cannot predict the next roll even knowing every client seed.'],
      ['fairdice.ir', 'Is not involved at all: the SDK runs in the game server and verification runs in your browser. The protocol and test vectors are public.'],
    ],
    tokenTitle: 'Anatomy of a proof link',
    tokenBody: 'The token in https://fairdice.ir/v/... is just base64url-encoded JSON. Here is a real one for three backgammon rolls:',
    lottoTitle: 'And for lotteries',
    lottoBody: 'For a draw, the list of entries is published and hashed first. The winners are then computed from a beacon round that is announced in advance but whose value does not exist yet. The beacon itself is fixed in advance by a hash chain announced a week ahead and mixed with drand, a randomness network run by independent organisations, so nobody can steer the outcome.',
    cta: 'Try it now',
  },
  fa: {
    steps: [
      ['how-commit', '۱. سید پیش از بازی قفل می‌شود', 'سرور بازی یک سید محرمانه ۲۵۶ بیتی انتخاب می‌کند و فقط اثر انگشت SHA-256 آن (تعهد) را بی‌صدا برای اپ بازیکن‌ها می‌فرستد. هش برگشت‌پذیر نیست، پس هیچ‌کس چیزی از تاس‌های آینده نمی‌فهمد، اما سرور هم دیگر نمی‌تواند سید را عوض کند: هر سید دیگری اثر انگشت متفاوتی دارد.'],
      ['how-play', '۲. بازیکن‌ها تصادف خودشان را اضافه می‌کنند', 'اپ هر بازیکن در جواب اثر انگشت یک سید تصادفی از خودش می‌فرستد؛ اگر اپ بازیکنی در کار نباشد، بازی از عدد بعدی فانوس عمومی استفاده می‌کند. چون این سید بعد از قفل شدن سید سرور می‌رسد، اپراتور نمی‌توانسته دنبال سیدی به نفع کسی بگردد. بازیکن لازم نیست کاری بکند.'],
      ['icon-history', '۳. هر تاس شماره دارد', 'تاس شماره k برابر HMAC-SHA256(سید سرور، سید بازیکن : k) است. شمارنده هر تاس را یکتا و مرتب می‌کند: هیچ تاسی را نمی‌شود پنهانی تکرار، حذف یا جایگزین کرد، چون اثبات دقیقاً می‌گوید چند قرعه و از چه نوعی انجام شده.'],
      ['how-reveal', '۴. یک لینک کل بازی را اثبات می‌کند', 'پایان بازی سید داخل یک لینک افشا می‌شود. اپ بازیکن همه تاس‌ها را دوباره حساب می‌کند، اثر انگشتی را که اول بازی گرفته بود و استفاده شدن سید خودش را بررسی می‌کند و نشان «تأیید شد» را نمایش می‌دهد. هر کسی هم می‌تواند لینک را برای گزارش کامل باز کند. لازم نیست به هیچ سروری، حتی سرور ما، اعتماد کنید.'],
    ],
    actorsTitle: 'چه کسی می‌توانست تقلب کند و چرا نمی‌تواند',
    actors: [
      ['اپراتور بازی', 'پیش از دانستن سید بازیکن‌ها به سید متعهد شده. تغییر آن بعداً هش را خراب می‌کند و اگر سید بازیکنی را کنار بگذارد، اپ همان بازیکن متوجه می‌شود.'],
      ['یک بازیکن', 'تا پایان بازی سید سرور را نمی‌بیند، پس حتی با دانستن همه سیدهای بازیکن‌ها نمی‌تواند تاس بعدی را پیش‌بینی کند.'],
      ['fairdice.ir', 'اصلاً در کار نیست: SDK داخل سرور بازی اجرا می‌شود و بررسی در مرورگر شما. پروتکل و داده‌های آزمون عمومی‌اند.'],
    ],
    tokenTitle: 'کالبدشکافی لینک اثبات',
    tokenBody: 'توکن داخل https://fairdice.ir/v/... فقط یک JSON است که با base64url کد شده. این یک نمونه واقعی برای سه تاس تخته‌نرد است:',
    lottoTitle: 'و برای قرعه‌کشی‌ها',
    lottoBody: 'در قرعه‌کشی، ابتدا لیست شرکت‌کننده‌ها منتشر و هش می‌شود. سپس برنده‌ها از دوری از فانوس محاسبه می‌شوند که از قبل اعلام شده اما مقدارش هنوز وجود ندارد. خود فانوس از قبل با زنجیره هشی که یک هفته جلوتر اعلام می‌شود تعیین شده و با drand، شبکه تصادفی که سازمان‌های مستقل اداره می‌کنند، ترکیب می‌شود؛ پس هیچ‌کس نمی‌تواند نتیجه را جهت دهد.',
    cta: 'همین حالا امتحان کنید',
  },
};

export default async function HowPage() {
  const { t, locale } = await getDict();
  const c = CONTENT[locale];
  const fd = new FairDice({ serverSeed: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', clientSeed: 'alice|bob', dice: '2d6', game: 'Backgammon' });
  fd.roll();
  fd.roll();
  fd.roll();
  const r = fd.reveal();
  return (
    <>
      <PageHero eyebrow={t.nav.how} title={t.how.title} lead={t.how.subtitle} art="/art/page-verify.webp" />
      <section className="section-tight">
        <div className="container stack" style={{ gap: 20 }}>
          {c.steps.map(([img, title, body], i) => (
            <div key={img} className="card card-ornate" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,180px) minmax(0,1fr)', gap: 24, alignItems: 'center' }}>
              <img src={`/art/${img}.webp`} alt="" width={180} height={180} style={{ borderRadius: 20, maskImage: i === 2 ? undefined : 'radial-gradient(circle, #000 45%, transparent 72%)' }} />
              <div>
                <h3 className="h3">{title}</h3>
                <p className="muted" style={{ margin: 0 }}>
                  {body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="section-tight">
        <div className="container">
          <h2 className="h2 center">{c.actorsTitle}</h2>
          <div className="grid grid-3" style={{ marginTop: 24 }}>
            {c.actors.map(([who, why], i) => (
              <div key={who} className="card">
                <img className="feature-icon" src={`/art/${['icon-commit', 'icon-rooms', 'icon-verify'][i]}.webp`} alt="" width={72} height={72} style={{ width: 72, height: 72 }} />
                <h3>{who}</h3>
                <p className="muted small">{why}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section-tight">
        <div className="container container-narrow">
          <h2 className="h2">{c.tokenTitle}</h2>
          <p className="muted">{c.tokenBody}</p>
          <Code lang="js" label="proof" code={JSON.stringify(r.proof, null, 2)} />
          <div className="btn-row" style={{ marginTop: 16 }}>
            <Link className="btn btn-primary" href={`/v/${r.token}`}>
              {t.nav.verify}
            </Link>
          </div>
        </div>
      </section>
      <section className="section-tight">
        <div className="container">
          <div className="banner lottery-grid">
            <div>
              <h2 className="h2">{c.lottoTitle}</h2>
              <p className="muted">{c.lottoBody}</p>
              <div className="btn-row">
                <Link href="/draws" className="btn btn-gold">
                  {t.home.lotteryCta}
                </Link>
                <Link href="/beacon" className="btn btn-ghost">
                  {t.nav.beacon}
                </Link>
              </div>
            </div>
            <img src="/art/page-beacon.webp" alt="" width={1200} height={800} loading="lazy" style={{ borderRadius: 24, maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, #000 50%, transparent 80%)' }} />
          </div>
        </div>
      </section>
    </>
  );
}
