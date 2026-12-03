import Link from 'next/link';
import { ArrowRight, CircleCheck } from 'lucide-react';
import { getDict } from '@/lib/locale';
import { CodeTabs } from '@/components/CodeTabs';
import { quickStart } from '@/lib/snippets';

export default async function Home() {
  const { t } = await getDict();
  const h = t.home;

  const services = [
    { href: '/docs', icon: 'icon-sdk', title: h.svcSdk, body: h.svcSdkBody },
    { href: '/verify', icon: 'icon-verify', title: h.svcVerify, body: h.svcVerifyBody },
    { href: '/rooms', icon: 'icon-rooms', title: h.svcRooms, body: h.svcRoomsBody },
    { href: '/draws', icon: 'icon-draws', title: h.svcDraws, body: h.svcDrawsBody },
    { href: '/beacon', icon: 'icon-beacon', title: h.svcBeacon, body: h.svcBeaconBody },
    { href: '/roll', icon: 'icon-roller', title: h.svcRoller, body: h.svcRollerBody },
    { href: '/c/new', icon: 'icon-commit', title: h.svcNotary, body: h.svcNotaryBody },
    { href: '/docs#api', icon: 'icon-api', title: h.svcApi, body: h.svcApiBody },
  ];

  const games: [string, string, string][] = [
    ['backgammon', t.presets.backgammon, '/roll?p=backgammon'],
    ['yatzy', t.presets.yatzy, '/roll?p=yatzy'],
    ['hokm', t.presets.hokm, '/roll?p=hokm'],
    ['poker', t.presets.holdem, '/roll?p=holdem'],
    ['ludo', t.presets.ludo, '/roll?p=ludo'],
    ['d20', t.presets.d20, '/roll?p=d20'],
    ['dominoes', t.presets.dominoes, '/roll?p=dominoes'],
    ['roulette', t.presets.roulette, '/roll?p=roulette'],
    ['coin', t.presets.coin, '/roll?p=coin'],
    ['lotto', t.presets.lotto649, '/roll?p=lotto649'],
    ['bingo', t.presets.bingo75, '/roll?p=bingo75'],
    ['raffle', t.presets.raffle, '/draws'],
    ['tournament', t.presets.tournament, '/draws'],
    ['wheel', t.presets.wheel, '/roll?p=pick'],
    ['loot', t.presets.lootbox, '/roll?p=lootbox'],
    ['mapseed', t.presets.mapseed, '/roll?p=mapseed'],
    ['number', t.presets.number, '/roll?p=number'],
    ['pick', t.presets.pick, '/roll?p=pick'],
  ];

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">{h.eyebrow}</span>
            <h1 className="display" style={{ marginTop: 18 }}>
              {h.title1} <span className="accent">{h.title2}</span>
            </h1>
            <p className="lead">{h.subtitle}</p>
            <div className="btn-row">
              <Link href="/roll" className="btn btn-primary btn-lg">
                {h.ctaRoll}
              </Link>
              <Link href="/docs" className="btn btn-gold btn-lg">
                {h.ctaDocs}
              </Link>
            </div>
            <div className="hero-stats">
              <div>
                <div className="num">0</div>
                <div className="lbl">{h.stat1}</div>
              </div>
              <div>
                <div className="num">3</div>
                <div className="lbl">{h.stat2}</div>
              </div>
              <div>
                <div className="num">{t.dir === 'rtl' ? 'رایگان' : 'Free'}</div>
                <div className="lbl">{h.stat3}</div>
              </div>
            </div>
          </div>
          <div className="hero-art">
            <img src="/art/hero.webp" alt="" width={1536} height={1024} fetchPriority="high" />
          </div>
        </div>
      </section>

      <section className="section" id="how">
        <div className="container">
          <div className="section-head center">
            <h2 className="h2">{h.howTitle}</h2>
            <p className="lead">{h.howSub}</p>
          </div>
          <div className="grid grid-3">
            {[
              ['how-commit', h.step1Title, h.step1Body],
              ['how-play', h.step2Title, h.step2Body],
              ['how-reveal', h.step3Title, h.step3Body],
            ].map(([img, title, body], i) => (
              <div key={img} className="card card-ornate step-card">
                <img src={`/art/${img}.webp`} alt="" width={720} height={720} loading="lazy" />
                <div className="step-num">{i + 1}</div>
                <h3>{title}</h3>
                <p className="muted">{body}</p>
              </div>
            ))}
          </div>
          <div className="center" style={{ marginTop: 28 }}>
            <Link href="/how-it-works" className="btn btn-ghost">
              {t.nav.how} <ArrowRight className="flip-rtl" />
            </Link>
          </div>
        </div>
      </section>

      <div className="container">
        <div className="divider" />
      </div>

      <section className="section">
        <div className="container">
          <div className="section-head center">
            <h2 className="h2">{h.servicesTitle}</h2>
            <p className="lead">{h.servicesSub}</p>
          </div>
          <div className="grid grid-4">
            {services.map((s) => (
              <Link key={s.title} href={s.href} className="card card-hover feature-card">
                <img className="feature-icon" src={`/art/${s.icon}.webp`} alt="" width={84} height={84} loading="lazy" />
                <h3>{s.title}</h3>
                <p className="muted small">{s.body}</p>
                <span className="more">
                  {t.common.open} <ArrowRight />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container split" style={{ alignItems: 'center', gridTemplateColumns: 'minmax(0,0.9fr) minmax(0,1.3fr)' }}>
          <div>
            <span className="eyebrow">SDK</span>
            <h2 className="h2" style={{ marginTop: 14 }}>
              {h.codeTitle}
            </h2>
            <p className="lead">{h.codeSub}</p>
            <div className="btn-row" style={{ marginTop: 24 }}>
              <Link href="/docs" className="btn btn-primary">
                {t.nav.docs}
              </Link>
              <Link href="/verify" className="btn btn-ghost">
                {t.nav.verify}
              </Link>
            </div>
          </div>
          <CodeTabs snippets={quickStart} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head center">
            <h2 className="h2">{h.gamesTitle}</h2>
            <p className="lead">{h.gamesSub}</p>
          </div>
          <div className="tiles">
            {games.map(([icon, name, href]) => (
              <Link key={icon} href={href} className="tile">
                <div className="arch">
                  <img src={`/art/game-${icon}.webp`} alt="" width={160} height={160} loading="lazy" />
                </div>
                <span className="name">{name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="banner lottery-grid">
            <div>
              <span className="eyebrow">{t.nav.draws}</span>
              <h2 className="h2" style={{ marginTop: 14 }}>
                {h.lotteryTitle}
              </h2>
              <p className="muted">{h.lotterySub}</p>
              <ul className="ticks">
                {[h.lottery1, h.lottery2, h.lottery3, h.lottery4, h.lottery5].map((x) => (
                  <li key={x}>
                    <CircleCheck />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
              <div className="btn-row">
                <Link href="/draws" className="btn btn-gold">
                  {h.lotteryCta}
                </Link>
                <Link href="/beacon" className="btn btn-ghost">
                  {t.nav.beacon}
                </Link>
              </div>
            </div>
            <img src="/art/page-draws.webp" alt="" width={1200} height={800} loading="lazy" style={{ borderRadius: 24, maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, #000 50%, transparent 80%)' }} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container container-narrow">
          <div className="section-head center">
            <h2 className="h2">{h.faqTitle}</h2>
          </div>
          <div className="faq">
            {h.faq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="banner center card-ornate">
            <img src="/art/logo-mark.webp" alt="" width={96} height={96} style={{ margin: '0 auto 16px', width: 96 }} />
            <h2 className="h2">{h.finalTitle}</h2>
            <p className="lead">{h.finalSub}</p>
            <div className="btn-row" style={{ justifyContent: 'center', marginTop: 24 }}>
              <Link href="/roll" className="btn btn-primary btn-lg">
                {h.ctaRoll}
              </Link>
              <Link href="/docs" className="btn btn-ghost btn-lg">
                {h.ctaDocs}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
