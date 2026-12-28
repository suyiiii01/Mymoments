import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import QRCode from "qrcode";
import {
  BadgeCheck,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  Crown,
  Download,
  Flame,
  Heart,
  ImagePlus,
  Lock,
  MapPin,
  QrCode,
  ScanFace,
  Sparkles,
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();



type Home = ApiResponse<typeof api, "getHome">;
type Photographer = Home["photographers"][number];
type Photo = Home["portfolio"][number];
type EventItem = Home["events"][number];
type MatchResult = ApiResponse<typeof api, "matchMyPhotos">;
type MatchedPhoto = MatchResult["photos"][number];

type View =
  | { name: "home" }
  | { name: "photographer"; username: string }
  | { name: "scan"; eventId: number | null; photographerId: number | null; label: string }
  | { name: "results"; label: string; result: MatchResult }
  | { name: "studio" }
  | { name: "book"; photographer: Photographer };

function getVisitorKey(): string {
  const existing = localStorage.getItem("mymoment-visitor");
  if (existing) return existing;
  const key = `v-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  localStorage.setItem("mymoment-visitor", key);
  return key;
}

function fmt(n: number): string {
  if (n >= 100000) return `${(n / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

function photoSrc(p: { seedKey: string | null; imageUrl: string | null }): string | null {
  return p.imageUrl;
}

function Avatar({ name, seed }: { name: string; seed: string }) {
  const colors = ["#d8c39a", "#c99b7d", "#a9bda4", "#b3a48f", "#e6ddcb"];
  const idx = Math.abs([...seed].reduce((s, c) => s + c.charCodeAt(0), 0)) % colors.length;
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div
      aria-hidden
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#211c14] font-display text-sm text-[#211c14]"
      style={{ background: colors[idx] }}
    >
      {initials}
    </div>
  );
}

function Marquee() {
  const words = [
    "YOUR FACE. YOUR PHOTOS.", "NO MORE 'WHERE ARE MY PHOTOS?'", "SCAN. COLLECT. FLEX.",
    "PRIVATE BY DEFAULT", "ONE QR FOREVER", "PHOTOGRAPHERS GET PAID",
  ];
  const row = [...words, ...words];
  return (
    <div className="overflow-hidden border-y-2 border-[var(--border)] bg-[var(--surface2)] py-2" aria-hidden>
      <div className="marquee-track gap-8 pr-8">
        {[0, 1].map((half) => (
          <div key={half} className="flex shrink-0 gap-8">
            {row.map((w, i) => (
              <span key={`${half}-${i}`} className="whitespace-nowrap font-display text-sm text-[var(--text)]">
                {w} <span className="text-[var(--accent)]">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const [visitorKey] = useState(getVisitorKey);
  const [view, setView] = useState<View>(() => {
    const m = window.location.hash.match(/^#\/@([a-z0-9_.]+)$/i);
    return m?.[1] ? { name: "photographer", username: m[1].toLowerCase() } : { name: "home" };
  });
  const [myUsername, setMyUsername] = useState<string | null>(
    () => localStorage.getItem("mymoment-my-username"),
  );

  const home = useQuery({
    queryKey: ["home", visitorKey],
    queryFn: () => api.getHome({ visitorKey }),
  });
  const invalidate = () => queryClient.invalidateQueries();

  const like = useMutation({
    mutationFn: (photoId: number) => api.toggleLike({ photoId, visitorKey }),
    onSettled: invalidate,
  });
  const follow = useMutation({
    mutationFn: (photographerId: number) => api.toggleFollow({ photographerId, visitorKey }),
    onSettled: invalidate,
  });

  const goScan = (eventId: number | null, photographerId: number | null, label: string) => {
    if (!eventId && !photographerId) {
      setView({ name: "home" });
      window.setTimeout(
        () => document.getElementById("live-drops")?.scrollIntoView({ behavior: "smooth" }),
        60,
      );
      return;
    }
    setView({ name: "scan", eventId, photographerId, label });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-5xl pb-28">
        {view.name === "home" && (
          <HomeView
            data={home.data}
            loading={home.isPending}
            error={home.isError}
            onRetry={() => home.refetch()}
            onPhotographer={(username) => setView({ name: "photographer", username })}
            onScan={goScan}
            onLike={(id) => like.mutate(id)}
            onFollow={(id) => follow.mutate(id)}
            onStudio={() => setView({ name: "studio" })}
          />
        )}
        {view.name === "photographer" && (
          <PhotographerView
            username={view.username}
            visitorKey={visitorKey}
            onBack={() => setView({ name: "home" })}
            onScan={goScan}
            onLike={(id) => like.mutate(id)}
            onFollow={(id) => follow.mutate(id)}
            onBook={(photographer) => setView({ name: "book", photographer })}
          />
        )}
        {view.name === "scan" && (
          <ScanView
            label={view.label}
            eventId={view.eventId}
            photographerId={view.photographerId}
            visitorKey={visitorKey}
            onBack={() => setView({ name: "home" })}
            onDone={(result) => setView({ name: "results", label: view.label, result })}
          />
        )}
        {view.name === "results" && (
          <ResultsView
            result={view.result}
            label={view.label}
            visitorKey={visitorKey}
            onBack={() => setView({ name: "home" })}
            onLike={(id) => like.mutate(id)}
          />
        )}
        {view.name === "studio" && (
          <StudioView
            visitorKey={visitorKey}
            photographers={home.data?.photographers ?? []}
            myUsername={myUsername}
            onClaim={(username) => {
              localStorage.setItem("mymoment-my-username", username);
              setMyUsername(username);
            }}
            onPhotographer={(username) => setView({ name: "photographer", username })}
          />
        )}
        {view.name === "book" && (
          <BookView
            photographer={view.photographer}
            onBack={() => setView({ name: "photographer", username: view.photographer.username })}
          />
        )}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--border)] bg-[#171512]/95 pb-safe backdrop-blur"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-3">
          <button
            type="button"
            onClick={() => setView({ name: "home" })}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold ${view.name === "home" ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
          >
            <Flame size={22} /> Home
          </button>
          <button
            type="button"
            onClick={() => goScan(null, null, "All live events")}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold ${view.name === "scan" || view.name === "results" ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
          >
            <ScanFace size={22} /> Scan my face
          </button>
          <button
            type="button"
            onClick={() => setView({ name: "studio" })}
            className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold ${view.name === "studio" ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}
          >
            <Camera size={22} /> Photographer
          </button>
        </div>
      </nav>
    </div>
  );
}

function HomeView(props: {
  data: Home | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onPhotographer: (username: string) => void;
  onScan: (eventId: number | null, photographerId: number | null, label: string) => void;
  onLike: (id: number) => void;
  onFollow: (id: number) => void;
  onStudio: () => void;
}) {
  const { data } = props;
  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden px-4 pt-8 sm:px-6">
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="sticker -rotate-2 bg-[var(--accent)]">
              <Zap size={13} /> MyMoment
            </span>
            <span className="sticker rotate-1 bg-[var(--sage)]">Face-scan photo drop</span>
          </div>
          <h1 className="mt-5 font-display text-[13vw] leading-[0.95] sm:text-7xl">
            YOUR FACE.
            <br />
            <span className="text-[var(--accent)]">YOUR PHOTOS.</span>
            <br />
            <span
              className="text-transparent"
              style={{ WebkitTextStroke: "2px var(--clay)" }}
            >
              PERIOD.
            </span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-[var(--dim)] sm:text-lg">
            The photographer clicked you at the fest, the convocation, the marathon — and then
            the photos just… vanished? Not anymore. Scan your face, collect only your photos.
            Nobody else sees them. Ever.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => props.onScan(null, null, "All live events")}
              className="btn-sand flex items-center gap-2 px-6 py-3.5 text-base"
            >
              <ScanFace size={20} /> Scan my face
            </button>
            <button
              type="button"
              onClick={props.onStudio}
              className="btn-clay flex items-center gap-2 px-6 py-3.5 text-base"
            >
              <Camera size={20} /> I'm a photographer
            </button>
          </div>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold text-[var(--dim)]">
            <span className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5">
              <Lock size={13} className="text-[var(--accent)]" /> Private by default
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5">
              <QrCode size={13} className="text-[var(--sage)]" /> One QR, forever
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5">
              <Wallet size={13} className="text-[var(--clay)]" /> Photographers earn 70%
            </span>
          </div>
        </div>
      </section>

      <div className="mt-8 overflow-hidden py-1">
        <div className="-mx-2 -rotate-1">
          <Marquee />
        </div>
      </div>

      {props.loading && <p className="px-4 py-16 text-center text-[var(--dim)]">Loading the drop…</p>}
      {props.error && (
        <div className="px-4 py-16 text-center">
          <p className="text-[var(--dim)]">Couldn't load right now.</p>
          <button type="button" onClick={props.onRetry} className="btn-sand mt-4 px-5 py-2.5">
            Try again
          </button>
        </div>
      )}

      {data && (
        <>
          {/* LIVE EVENTS */}
          <section id="live-drops" className="scroll-mt-4 px-4 pt-10 sm:px-6" aria-label="Live events">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-display text-2xl sm:text-3xl">
                LIVE DROPS <span className="text-[var(--clay)]">●</span>
              </h2>
              <span className="sticker rotate-2 bg-[var(--accent)]">{data.events.length} events</span>
            </div>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Were you there? Face-scan and pull your photos out of the pile.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {data.events.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  onScan={() => props.onScan(ev.id, ev.photographerId, ev.name)}
                  onPhotographer={() => props.onPhotographer(ev.photographerUsername)}
                />
              ))}
            </div>
            {data.events.length === 0 && (
              <p className="hard-card mt-5 p-5 text-sm text-[var(--dim)]">
                No live drops yet — clean slate. Photographers, upload your first event from
                the Photographer tab and your QR does the rest.
              </p>
            )}
          </section>

          {/* HOW IT WORKS */}
          <section className="px-4 pt-12 sm:px-6" aria-label="How it works">
            <h2 className="font-display text-2xl sm:text-3xl">HOW IT SLAPS</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {[
                {
                  icon: <QrCode size={26} />,
                  color: "var(--sage)",
                  title: "1. Spot the QR",
                  body: "On the photographer's bag, the entry gate, the stage standee, or your college WhatsApp group. One scan, you're in — no app download.",
                },
                {
                  icon: <ScanFace size={26} />,
                  color: "var(--accent)",
                  title: "2. Scan your face",
                  body: "Your face is the password. MyMoment finds only the photos you're in — your friends can't browse yours, you can't browse theirs.",
                },
                {
                  icon: <Download size={26} />,
                  color: "var(--clay)",
                  title: "3. Collect & flex",
                  body: "Full-quality downloads of your best moments, straight to your phone. The photographer finally gets paid for the click.",
                },
              ].map((step) => (
                <article key={step.title} className="hard-card p-5">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#211c14] text-[#211c14]"
                    style={{ background: step.color }}
                  >
                    {step.icon}
                  </div>
                  <h3 className="mt-3 font-display text-base">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{step.body}</p>
                </article>
              ))}
            </div>
            <div className="hard-card mt-4 flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:gap-4">
              <Sparkles className="shrink-0 text-[var(--accent)]" size={26} />
              <p className="text-sm leading-relaxed">
                <strong>AI sorts the dump for you.</strong> Shots with no identifiable person —
                mountains, fire, architecture, pure vibes — go public on the photographer's
                portfolio. Anything with a face stays locked behind face-scan. Privacy isn't a
                setting here, it's the whole point.
              </p>
            </div>
          </section>

          {/* PHOTOGRAPHERS */}
          <section className="px-4 pt-12 sm:px-6" aria-label="Photographers">
            <h2 className="font-display text-2xl sm:text-3xl">
              THE SHOOTERS <span className="text-[var(--sage)]">★</span>
            </h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Browse their public work, follow the ones you rate, book them for your event.
            </p>
            {data.photographers.length === 0 && (
              <div className="hard-card mt-5 p-6 text-center">
                <p className="font-display text-lg">FRESH CANVAS. NO SHOOTERS YET.</p>
                <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)]">
                  MyMoment just wiped the slate clean. Be the first photographer here — claim
                  your @username, get your permanent QR, upload your first event.
                </p>
                <button type="button" onClick={props.onStudio} className="btn-sand mt-4 px-5 py-2.5">
                  Claim the first page
                </button>
              </div>
            )}
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.photographers.map((p) => (
                <PhotographerCard
                  key={p.id}
                  photographer={p}
                  onOpen={() => props.onPhotographer(p.username)}
                  onFollow={() => props.onFollow(p.id)}
                />
              ))}
            </div>
          </section>

          {/* PUBLIC PORTFOLIO */}
          <section className="px-4 pt-12 sm:px-6" aria-label="Public portfolio">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-display text-2xl sm:text-3xl">PUBLIC HEAT</h2>
              <span className="sticker -rotate-2 bg-[var(--sage)]">No faces, all vibes</span>
            </div>
            <p className="mt-1 text-sm text-[var(--dim)]">
              AI-approved portfolio shots — nature, city, fire, sky. Like what you love.
            </p>
            {data.portfolio.length === 0 && (
              <p className="hard-card mt-5 p-5 text-center text-sm text-[var(--dim)]">
                No public portfolio shots yet — the first no-people frames a photographer
                uploads will land right here.
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {data.portfolio.map((photo) => (
                <PortfolioTile
                  key={photo.id}
                  photo={photo}
                  onLike={() => props.onLike(photo.id)}
                  onPhotographer={() => props.onPhotographer(photo.photographerUsername)}
                />
              ))}
            </div>
          </section>

          <EarningsSection onStudio={props.onStudio} />
        </>
      )}

      <footer className="px-4 pb-4 pt-14 text-center sm:px-6">
        <p className="font-display text-lg">
          MY<span className="text-[var(--accent)]">MOMENT</span>
        </p>
        <p className="mt-1 text-xs text-[var(--dim)]">
          Your face. Your photos. Period. · Downloads are free while payments are coming soon.
        </p>
      </footer>
    </div>
  );
}

function EventCard(props: { event: EventItem; onScan: () => void; onPhotographer: () => void }) {
  const ev = props.event;
  const src = photoSrc({ seedKey: ev.coverSeedKey, imageUrl: ev.coverUrl });
  return (
    <article className="hard-card pop-in overflow-hidden">
      <div className="relative h-44 bg-[var(--surface2)]">
        {src ? (
          <img src={src} alt={`${ev.name} event photo`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-[var(--dim)]">
            <Camera size={36} />
          </div>
        )}
        <span className="sticker absolute left-3 top-3 -rotate-2 bg-[var(--clay)]">
          <Lock size={12} /> Face-scan only
        </span>
        <span className="absolute bottom-3 right-3 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">
          {ev.privateCount} photos inside
        </span>
      </div>
      <div className="p-4">
        <h3 className="font-display text-lg leading-tight">{ev.name}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
          <button
            type="button"
            onClick={props.onPhotographer}
            className="font-semibold text-[var(--sage)] underline-offset-2 hover:underline"
            aria-label={`View photographer ${ev.photographerName}`}
          >
            @{ev.photographerUsername}
          </button>
          {ev.city && (
            <span className="flex items-center gap-1">
              <MapPin size={13} /> {ev.city}
            </span>
          )}
          {ev.eventDate && (
            <span className="flex items-center gap-1">
              <CalendarDays size={13} /> {ev.eventDate}
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={props.onScan}
          className="btn-sand mt-4 flex w-full items-center justify-center gap-2 py-3"
          aria-label={`Scan my face to collect photos from ${ev.name}`}
        >
          <ScanFace size={18} /> Scan & collect my photos
        </button>
      </div>
    </article>
  );
}

function PhotographerCard(props: {
  photographer: Photographer;
  onOpen: () => void;
  onFollow: () => void;
}) {
  const p = props.photographer;
  const cover = photoSrc({ seedKey: p.coverSeedKey, imageUrl: p.coverUrl });
  return (
    <article className="hard-card pop-in overflow-hidden">
      <button
        type="button"
        onClick={props.onOpen}
        className="relative block h-36 w-full bg-[var(--surface2)] text-left"
        aria-label={`Open ${p.displayName}'s page`}
      >
        {cover && <img src={cover} alt={`${p.displayName} portfolio cover`} className="h-full w-full object-cover" />}
        <span className="sticker absolute right-3 top-3 rotate-2 bg-[var(--accent)]">
          {fmt(p.photosDelivered)} delivered
        </span>
      </button>
      <div className="p-4">
        <div className="flex items-center gap-3">
          <Avatar name={p.displayName} seed={p.username} />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-display text-base leading-tight">
              <span className="truncate">{p.displayName}</span>
              <BadgeCheck size={16} className="shrink-0 text-[var(--sage)]" />
            </p>
            <p className="truncate text-sm text-[var(--dim)]">
              @{p.username} · {p.city}
            </p>
          </div>
        </div>
        <p className="mt-2 text-sm font-semibold text-[var(--accent)]">{p.specialty}</p>
        <div className="mt-3 flex items-center gap-4 text-sm text-[var(--dim)]">
          <span>
            <strong className="text-[var(--text)]">{fmt(p.followers)}</strong> followers
          </span>
          <span className="flex items-center gap-1">
            <Heart size={14} className="text-[var(--clay)]" />
            <strong className="text-[var(--text)]">{fmt(p.totalLikes)}</strong>
          </span>
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={props.onOpen}
            className="btn-ghost flex-1 py-2.5 text-sm"
            aria-label={`View ${p.displayName}'s portfolio`}
          >
            View page
          </button>
          <button
            type="button"
            onClick={props.onFollow}
            className={`${p.following ? "btn-ghost" : "btn-sand"} flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm`}
            aria-label={`${p.following ? "Unfollow" : "Follow"} ${p.displayName}`}
          >
            {p.following ? <Check size={16} /> : <UserPlus size={16} />}
            {p.following ? "Following" : "Follow"}
          </button>
        </div>
      </div>
    </article>
  );
}

function PortfolioTile(props: { photo: Photo; onLike: () => void; onPhotographer: () => void }) {
  const photo = props.photo;
  const src = photoSrc(photo);
  return (
    <article className="hard-card pop-in overflow-hidden">
      <div className="relative aspect-[4/3] bg-[var(--surface2)]">
        {src && <img src={src} alt={photo.caption || "Portfolio photo"} className="h-full w-full object-cover" />}
        <span className="sticker absolute left-2 top-2 -rotate-2 bg-[var(--sage)] !px-2 !py-0.5 !text-[10px]">
          Public
        </span>
      </div>
      <div className="p-3">
        <p className="line-clamp-1 text-sm font-semibold">{photo.caption || "Untitled shot"}</p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={props.onPhotographer}
            className="truncate text-xs font-semibold text-[var(--sage)]"
            aria-label={`View photographer ${photo.photographerName}`}
          >
            @{photo.photographerUsername}
          </button>
          <button
            type="button"
            onClick={props.onLike}
            aria-label={`${photo.likedByMe ? "Unlike" : "Like"} photo ${photo.caption}`}
            aria-pressed={photo.likedByMe}
            className={`flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-xs font-bold ${
              photo.likedByMe
                ? "border-[#211c14] bg-[var(--clay)] text-[#211c14]"
                : "border-[var(--border)] text-[var(--dim)]"
            }`}
          >
            <Heart size={14} fill={photo.likedByMe ? "currentColor" : "none"} />
            {fmt(photo.likes)}
          </button>
        </div>
      </div>
    </article>
  );
}


const PAY_LINES = [
  "Skipped one chai today. Got memories forever.",
  "Less than a coffee. Yours forever.",
  "Post it today, flex it forever.",
  "One auto ride = every photo of you. Worth it.",
  "Your future self says thanks.",
];

function PayLine() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setI((v) => (v + 1) % PAY_LINES.length), 2800);
    return () => window.clearInterval(t);
  }, []);
  return (
    <p key={i} className="pop-in mt-2 text-center text-xs font-semibold text-[var(--accent)]" aria-live="polite">
      {PAY_LINES[i]}
    </p>
  );
}

function EarningsSection({ onStudio }: { onStudio: () => void }) {
  const [bundles, setBundles] = useState(120);
  const earn = Math.round(bundles * 49 * 0.7);
  return (
    <section className="px-4 pt-12 sm:px-6" aria-label="How photographers earn">
      <h2 className="font-display text-2xl sm:text-3xl">
        SHOOTERS, GET <span className="text-[var(--accent)]">PAID</span>
      </h2>
      <p className="mt-1 max-w-xl text-sm text-[var(--dim)]">
        You already click hundreds of photos at every event. Right now they die on your hard
        drive. On MyMoment they pay rent.
      </p>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <article className="hard-card p-5">
          <span className="sticker -rotate-2 bg-[var(--accent)]">70 / 30 split</span>
          <h3 className="mt-3 font-display text-base">Photo bundles</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            Attendees unlock all their photos for ₹49 at launch. You keep 70% — ₹34 on every single
            unlock, no chasing clients, no Drive links.
          </p>
        </article>
        <article className="hard-card p-5">
          <span className="sticker rotate-1 bg-[var(--sage)]">Bookings</span>
          <h3 className="mt-3 font-display text-base">Get booked off your portfolio</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            Your public work is your shop window. Event organisers book you in-app; a small
            commission only when you actually get the gig.
          </p>
        </article>
        <article className="hard-card relative overflow-hidden p-5">
          <span className="sticker -rotate-1 bg-[var(--clay)]">
            <Crown size={12} /> Premium soon
          </span>
          <h3 className="mt-3 font-display text-base">MyMoment Pro</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
            Lower commission, featured placement, analytics on scans and unlocks, custom QR
            standees. Dropping soon.
          </p>
        </article>
      </div>

      <div className="hard-card mt-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base">DO THE MATH</h3>
          <span className="sticker rotate-1 bg-[var(--accent)]">
            {bundles} unlocks = ₹{earn.toLocaleString("en-IN")} yours
          </span>
        </div>
        <label htmlFor="bundles" className="mt-3 block text-sm text-[var(--dim)]">
          People who unlock their ₹49 launch bundle at one event
        </label>
        <input
          id="bundles"
          type="range"
          min={10}
          max={500}
          step={10}
          value={bundles}
          onChange={(e) => setBundles(Number(e.target.value))}
          className="mt-2 w-full accent-[#d8c39a]"
          aria-label="Number of bundle unlocks"
        />
        <div className="mt-2 flex justify-between text-xs text-[var(--dim)]">
          <span>10 people</span>
          <span>500 people</span>
        </div>
        <button type="button" onClick={onStudio} className="btn-sand mt-4 flex items-center gap-2 px-5 py-3">
          <Camera size={18} /> Claim your @username + QR
        </button>
      </div>

      <div className="hard-card mt-4 flex flex-col items-start gap-3 border-dashed p-5 sm:flex-row sm:items-center">
        <Wallet className="shrink-0 text-[var(--clay)]" size={28} />
        <div className="flex-1">
          <p className="font-display text-base">₹49 ALL-YOUR-PHOTOS BUNDLE — LAUNCH PRICE</p>
          <p className="text-sm text-[var(--dim)]">
            One price, every photo of you, full quality. Payments are coming soon — downloads
            are free in this demo.
          </p>
        </div>
        <div className="shrink-0">
          <button
            type="button"
            disabled
            className="w-full cursor-not-allowed rounded-full border-2 border-[var(--border)] px-5 py-2.5 font-bold text-[var(--dim)] opacity-70"
            aria-label="Pay 49 rupees, payments coming soon"
          >
            Pay ₹49 · Coming soon
          </button>
          <PayLine />
        </div>
      </div>
    </section>
  );
}

function photographerUrl(username: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/@${username}`;
}

function QrCard({ username }: { username: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const url = photographerUrl(username);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: "#211c14", light: "#f2ede3" },
    })
      .then((u) => {
        if (live) setDataUrl(u);
      })
      .catch(() => setDataUrl(null));
    return () => {
      live = false;
    };
  }, [url]);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="hard-card flex items-center gap-4 p-4">
      <div className="wiggle shrink-0 rounded-2xl border-2 border-[#211c14] bg-[#f2ede3] p-2">
        {dataUrl ? (
          <img src={dataUrl} alt={`QR code linking to @${username} on MyMoment`} className="h-24 w-24" />
        ) : (
          <QrCode size={96} className="text-[#211c14]" />
        )}
      </div>
      <div className="min-w-0">
        <p className="sticker -rotate-1 bg-[var(--sage)]">One QR. Forever.</p>
        <p className="mt-2 break-all font-display text-base">mymoment/@{username}</p>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Print it on your camera bag, standee or visiting card. Scanning opens your page
          directly — every event you ever shoot lives behind this one code.
        </p>
        <button
          type="button"
          onClick={copyLink}
          className="btn-ghost mt-3 px-4 py-2 text-sm"
          aria-label={`Copy link to @${username}'s MyMoment page`}
        >
          {copied ? "Link copied ✓" : "Copy my page link"}
        </button>
      </div>
    </div>
  );
}

function PhotographerView(props: {
  username: string;
  visitorKey: string;
  onBack: () => void;
  onScan: (eventId: number | null, photographerId: number | null, label: string) => void;
  onLike: (id: number) => void;
  onFollow: (id: number) => void;
  onBook: (photographer: Photographer) => void;
}) {
  const query = useQuery({
    queryKey: ["photographer", props.username, props.visitorKey],
    queryFn: () => api.getPhotographer({ username: props.username, visitorKey: props.visitorKey }),
  });
  const p = query.data?.photographer;
  const cover = p ? photoSrc({ seedKey: p.coverSeedKey, imageUrl: p.coverUrl }) : null;
  return (
    <div className="px-4 pt-5 sm:px-6">
      <button type="button" onClick={props.onBack} className="btn-ghost flex items-center gap-1 px-4 py-2 text-sm">
        <ChevronLeft size={16} /> Back
      </button>
      {query.isPending && <p className="py-16 text-center text-[var(--dim)]">Loading profile…</p>}
      {query.data && !p && (
        <p className="py-16 text-center text-[var(--dim)]">No photographer at @{props.username} yet.</p>
      )}
      {p && (
        <div className="pop-in">
          <div className="hard-card mt-4 overflow-hidden">
            <div className="relative h-40 bg-[var(--surface2)] sm:h-52">
              {cover && <img src={cover} alt={`${p.displayName} cover photo`} className="h-full w-full object-cover" />}
              <span className="sticker absolute right-3 top-3 rotate-2 bg-[var(--clay)]">
                {p.specialty}
              </span>
            </div>
            <div className="p-5">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name={p.displayName} seed={p.username} />
                <div className="min-w-0 flex-1">
                  <h1 className="flex items-center gap-1.5 font-display text-2xl leading-tight">
                    {p.displayName}
                    <BadgeCheck size={20} className="shrink-0 text-[var(--sage)]" />
                  </h1>
                  <p className="text-sm text-[var(--dim)]">
                    mymoment/@{p.username} · {p.city}
                  </p>
                </div>
              </div>
              {p.bio && <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">{p.bio}</p>}
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[
                  { label: "Followers", value: fmt(p.followers) },
                  { label: "Likes", value: fmt(p.totalLikes) },
                  { label: "Photos delivered", value: fmt(p.photosDelivered) },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface2)] px-2 py-3">
                    <p className="font-display text-lg">{s.value}</p>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => props.onFollow(p.id)}
                  className={`${p.following ? "btn-ghost" : "btn-sand"} flex flex-1 items-center justify-center gap-1.5 px-4 py-3 text-sm`}
                  aria-label={`${p.following ? "Unfollow" : "Follow"} ${p.displayName}`}
                >
                  {p.following ? <Check size={16} /> : <UserPlus size={16} />}
                  {p.following ? "Following" : "Follow"}
                </button>
                <button
                  type="button"
                  onClick={() => props.onBook(p)}
                  className="btn-clay flex flex-1 items-center justify-center gap-1.5 px-4 py-3 text-sm"
                  aria-label={`Book ${p.displayName} for an event`}
                >
                  <CalendarDays size={16} /> Book for my event
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <QrCard username={p.username} />
          </div>

          <h2 className="mt-10 font-display text-2xl">PUBLIC PORTFOLIO</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            AI-cleared shots with no identifiable person. The people photos stay private.
          </p>
          {query.data && query.data.portfolio.length > 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {query.data.portfolio.map((photo) => (
                <PortfolioTile
                  key={photo.id}
                  photo={photo}
                  onLike={() => props.onLike(photo.id)}
                  onPhotographer={() => undefined}
                />
              ))}
            </div>
          ) : (
            <p className="hard-card mt-4 p-5 text-sm text-[var(--dim)]">
              No public portfolio shots yet — upload some no-people frames from the studio.
            </p>
          )}

          <h2 className="mt-10 font-display text-2xl">EVENTS — FACE-SCAN TO COLLECT</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {query.data?.events.map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                onScan={() => props.onScan(ev.id, ev.photographerId, ev.name)}
                onPhotographer={() => undefined}
              />
            ))}
          </div>
          {query.data && query.data.events.length === 0 && (
            <p className="hard-card mt-4 p-5 text-sm text-[var(--dim)]">No events uploaded yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

function ScanView(props: {
  label: string;
  eventId: number | null;
  photographerId: number | null;
  visitorKey: string;
  onBack: () => void;
  onDone: (result: MatchResult) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<"idle" | "camera" | "ready" | "scanning">("idle");
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<{ dataBase64: string; mimeType: string } | null>(null);
  const [error, setError] = useState<string>("");

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      setSelfieUrl(null);
      setSelfie(null);
      setPhase("camera");
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setError("Camera didn't open — no stress, upload a selfie instead. Same magic.");
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) {
      setError("Camera is still warming up — give it a second and tap again.");
      return;
    }
    const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return;
    ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob) return;
    const file = new File([blob], "selfie.jpg", { type: "image/jpeg" });
    setSelfie(await fileToJpegBase64(file, 720));
    setSelfieUrl(URL.createObjectURL(blob));
    stopCamera();
    setPhase("ready");
  };

  const runScan = async () => {
    if (!selfie) {
      setError("Take or upload a selfie first — that's what we match against.");
      return;
    }
    setError("");
    setPhase("scanning");
    try {
      const result = await api.matchMyPhotos({
        eventId: props.eventId,
        photographerId: props.photographerId,
        visitorKey: props.visitorKey,
        selfieBase64: selfie.dataBase64,
        selfieMimeType: "image/jpeg",
      });
      props.onDone(result);
    } catch (err) {
      setPhase("ready");
      setError(
        err instanceof Error
          ? err.message
          : "The scan hit a snag. Check your connection and try again.",
      );
    }
  };

  const onSelfie = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setSelfie(await fileToJpegBase64(file, 720));
      setSelfieUrl(URL.createObjectURL(file));
      stopCamera();
      setPhase("ready");
      setError("");
    } catch {
      setError("Couldn't read that photo. Try another selfie.");
    }
  };

  return (
    <div className="px-4 pt-5 sm:px-6">
      <button type="button" onClick={props.onBack} className="btn-ghost flex items-center gap-1 px-4 py-2 text-sm">
        <ChevronLeft size={16} /> Back
      </button>
      <div className="mx-auto mt-6 max-w-md text-center">
        <span className="sticker -rotate-2 bg-[var(--accent)]">
          <ScanFace size={13} /> Face scan
        </span>
        <h1 className="mt-4 font-display text-3xl leading-tight">
          FIND MY PHOTOS
          <br />
          <span className="text-[var(--sage)]">{props.label}</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--dim)]">
          One clear selfie. We match your face against this event's photos — group shots
          included — and show only the ones you're actually in.
        </p>

        <div className="relative mx-auto mt-6 aspect-[3/4] w-full max-w-xs overflow-hidden rounded-[28px] border-4 border-[var(--accent)] bg-[var(--surface)] shadow-[6px_6px_0_rgba(0,0,0,0.45)]">
          {phase === "camera" && (
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Front camera preview for face scan"
              className="h-full w-full -scale-x-100 object-cover"
            />
          )}
          {selfieUrl && phase !== "camera" && (
            <img src={selfieUrl} alt="Your selfie for face scan" className="h-full w-full object-cover" />
          )}
          {phase === "idle" && !selfieUrl && (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-[var(--dim)]">
              <ScanFace size={72} className="text-[var(--accent)]" />
              <p className="text-sm font-semibold">Your face goes here</p>
            </div>
          )}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-6 rounded-[50%] border-2 border-dashed border-white/70"
          />
          {phase === "scanning" && <div aria-hidden className="scanline" />}
          {phase === "scanning" && (
            <p className="absolute inset-x-0 bottom-3 bg-black/60 py-1 text-center font-display text-sm text-[var(--accent)]" role="status">
              MATCHING YOUR FACE…
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-2xl border-2 border-[var(--clay)] bg-[var(--surface)] p-3 text-sm">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3">
          {phase === "idle" && (
            <button type="button" onClick={startCamera} className="btn-sand flex items-center justify-center gap-2 py-3.5">
              <Camera size={19} /> Open front camera
            </button>
          )}
          {phase === "camera" && (
            <button type="button" onClick={captureFromCamera} className="btn-sand flex items-center justify-center gap-2 py-3.5">
              <Camera size={19} /> Capture my selfie
            </button>
          )}
          {phase === "ready" && (
            <>
              <button type="button" onClick={runScan} className="btn-sand flex items-center justify-center gap-2 py-3.5">
                <ScanFace size={19} /> Match my face
              </button>
              <button type="button" onClick={startCamera} className="btn-ghost py-3">
                Retake with camera
              </button>
            </>
          )}
          {phase === "scanning" && (
            <button type="button" disabled className="btn-sand cursor-wait py-3.5 opacity-80" aria-label="Matching your face, please wait">
              Scanning the event dump…
            </button>
          )}
          <label
            htmlFor="selfie-upload"
            className="btn-ghost flex cursor-pointer items-center justify-center gap-2 py-3.5"
          >
            <ImagePlus size={18} /> Upload a selfie instead
          </label>
          <input
            id="selfie-upload"
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Upload a selfie for face scan"
            onChange={onSelfie}
          />
        </div>
        <p className="mt-5 text-xs leading-relaxed text-[var(--dim)]">
          Your selfie is used only for this one match and is never stored. Only photos where
          your face is found — with at least 70% match confidence — are shown to you.
        </p>
      </div>
    </div>
  );
}

function ResultsView(props: {
  result: MatchResult;
  label: string;
  visitorKey: string;
  onBack: () => void;
  onLike: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const photos = props.result.photos;
  const scanned = props.result.scannedCount;

  const download = async (photo: MatchedPhoto) => {
    const src = photoSrc(photo);
    if (!src) return;
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mymoment-${photo.id}.jpg`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(src, "_blank");
    }
    await api.recordDownload({ photoId: photo.id, visitorKey: props.visitorKey }).catch(() => undefined);
    queryClient.invalidateQueries();
  };

  return (
    <div className="px-4 pt-5 sm:px-6">
      <button type="button" onClick={props.onBack} className="btn-ghost flex items-center gap-1 px-4 py-2 text-sm">
        <ChevronLeft size={16} /> Home
      </button>
      <div className="mt-6 text-center">
        <span className={`sticker rotate-1 ${photos.length > 0 ? "bg-[var(--accent)]" : "bg-[var(--clay)]"}`}>
          {photos.length > 0 ? <Check size={13} /> : <ScanFace size={13} />}
          {photos.length > 0 ? "Face matched" : "No match found"}
        </span>
        <h1 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">
          {photos.length > 0
            ? `YOUR ${photos.length} PHOTO${photos.length === 1 ? "" : "S"} ARE HERE`
            : "YOUR FACE ISN'T IN THIS DROP"}
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Scanned {scanned} photo{scanned === 1 ? "" : "s"} from {props.label}.{" "}
          {photos.length > 0
            ? "Only photos your face matched are shown — that's the whole deal."
            : "Nothing crossed the 70% match bar, so nothing is shown. Try a clearer, front-facing selfie."}
        </p>
      </div>

      <div className="hard-card mx-auto mt-6 flex max-w-xl flex-col items-start gap-3 border-dashed p-5 sm:flex-row sm:items-center">
        <Wallet className="shrink-0 text-[var(--clay)]" size={28} />
        <div className="flex-1">
          <p className="font-display text-base">₹49 BUNDLE — LAUNCH PRICE</p>
          <p className="text-sm text-[var(--dim)]">
            All your photos, full quality, one unlock. Payments coming soon — downloads are
            free in this demo.
          </p>
        </div>
        <div className="shrink-0">
          <button
            type="button"
            disabled
            className="w-full cursor-not-allowed rounded-full border-2 border-[var(--border)] px-5 py-2.5 font-bold text-[var(--dim)] opacity-70"
            aria-label="Pay 49 rupees, payments coming soon"
          >
            Pay ₹49 · Soon
          </button>
          <PayLine />
        </div>
      </div>

      {photos.length === 0 && (
        <div className="hard-card mx-auto mt-8 max-w-xl p-6 text-center">
          <p className="font-display text-lg">
            {scanned === 0 ? "THIS DROP IS EMPTY" : "NO MATCH, NO PEEKING"}
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {scanned === 0
              ? "No event photos uploaded yet. Ask your photographer to upload the dump from their studio — then scan again."
              : "Your face didn't match any photo here strongly enough. If you were at this event, retake the selfie in good light, no sunglasses, face straight to camera."}
          </p>
          <button type="button" onClick={props.onBack} className="btn-sand mt-4 px-5 py-2.5">
            Back to events
          </button>
        </div>
      )}
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {photos.map((photo) => {
          const src = photoSrc(photo);
          return (
            <article key={photo.id} className="hard-card pop-in overflow-hidden">
              <div className="relative aspect-[4/3] bg-[var(--surface2)]">
                {src && <img src={src} alt={photo.caption || "Your event photo"} className="h-full w-full object-cover" />}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-lg tracking-widest text-white/35"
                  style={{ transform: "rotate(-18deg)" }}
                >
                  MYMOMENT
                </span>
                <span className="sticker absolute left-2 top-2 -rotate-2 bg-[var(--clay)] !px-2 !py-0.5 !text-[10px]">
                  <Lock size={10} /> Yours only
                </span>
                <span className="sticker absolute right-2 top-2 rotate-2 bg-[var(--accent)] !px-2 !py-0.5 !text-[10px]">
                  {photo.confidence}% match
                </span>
              </div>
              <div className="p-3">
                <p className="line-clamp-1 text-sm font-semibold">{photo.caption || photo.eventName || "Your moment"}</p>
                <p className="text-xs text-[var(--dim)]">by @{photo.photographerUsername}</p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => download(photo)}
                    className="btn-sand flex flex-1 items-center justify-center gap-1.5 py-2 text-sm"
                    aria-label={`Download photo ${photo.caption || photo.id} free`}
                  >
                    <Download size={15} /> Free download
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onLike(photo.id)}
                    aria-label={`${photo.likedByMe ? "Unlike" : "Like"} photo ${photo.caption}`}
                    aria-pressed={photo.likedByMe}
                    className={`flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-xs font-bold ${
                      photo.likedByMe
                        ? "border-[#211c14] bg-[var(--clay)] text-[#211c14]"
                        : "border-[var(--border)] text-[var(--dim)]"
                    }`}
                  >
                    <Heart size={14} fill={photo.likedByMe ? "currentColor" : "none"} />
                    {fmt(photo.likes)}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

async function fileToJpegBase64(
  file: File,
  maxDim = 1600,
): Promise<{ dataBase64: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("Could not read that photo.");
  ctx2d.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("Could not read that photo.");
  const buf = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) {
    binary += String.fromCharCode(...buf.subarray(i, i + chunk));
  }
  return { dataBase64: btoa(binary), mimeType: "image/jpeg" };
}

function StudioView(props: {
  visitorKey: string;
  photographers: Photographer[];
  myUsername: string | null;
  onClaim: (username: string) => void;
  onPhotographer: (username: string) => void;
}) {
  const queryClient = useQueryClient();
  const me = props.photographers.find((p) => p.username === props.myUsername) ?? null;
  const [notice, setNotice] = useState("");

  // register form
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [city, setCity] = useState("");
  const [specialty, setSpecialty] = useState("");
  const register = useMutation({
    mutationFn: () =>
      api.createPhotographer({ username, displayName, city, specialty, bio: "", ownerKey: props.visitorKey }),
    onSuccess: (res) => {
      props.onClaim(res.username);
      setNotice(`You're live at mymoment/@${res.username}. Your QR is ready below.`);
      queryClient.invalidateQueries();
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "Registration failed."),
  });

  // upload form
  const [eventName, setEventName] = useState("");
  const [kind, setKind] = useState<"private" | "public">("private");
  const [caption, setCaption] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const upload = async (e: FormEvent) => {
    e.preventDefault();
    if (!me) return;
    if (files.length === 0) {
      setNotice("Pick at least one photo first.");
      return;
    }
    if (kind === "private" && !eventName.trim()) {
      setNotice("Give the event a name so attendees can find their drop.");
      return;
    }
    setUploading(true);
    setNotice("");
    try {
      for (const file of files) {
        const { dataBase64, mimeType } = await fileToJpegBase64(file);
        const thumb =
          kind === "private" ? await fileToJpegBase64(file, 512) : { dataBase64: "" };
        await api.uploadPhoto({
          photographerId: me.id,
          eventName: eventName.trim(),
          kind,
          caption: caption.trim(),
          dataBase64,
          mimeType,
          matchThumbBase64: thumb.dataBase64,
          ownerKey: props.visitorKey,
        });
      }
      setNotice(
        kind === "public"
          ? `${files.length} shot(s) live on your public portfolio.`
          : `${files.length} photo(s) locked into “${eventName.trim()}” — face-scan only. Share your QR!`,
      );
      setFiles([]);
      queryClient.invalidateQueries();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Upload failed. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const bookings = useQuery({
    queryKey: ["bookings", me?.id],
    queryFn: () => api.listBookings({ photographerId: me?.id ?? 0, ownerKey: props.visitorKey }),
    enabled: !!me,
  });
  const setStatus = useMutation({
    mutationFn: (args: { bookingId: number; status: "accepted" | "declined" }) =>
      api.setBookingStatus({ ...args, ownerKey: props.visitorKey }),
    onSettled: () => queryClient.invalidateQueries(),
  });

  return (
    <div className="px-4 pt-6 sm:px-6">
      <span className="sticker -rotate-2 bg-[var(--clay)]">
        <Camera size={13} /> Photographer studio
      </span>
      <h1 className="mt-3 font-display text-3xl leading-tight sm:text-4xl">
        SHOOT. UPLOAD.
        <br />
        <span className="text-[var(--accent)]">GET PAID.</span>
      </h1>

      {notice && (
        <p role="status" className="hard-card mt-4 border-[var(--accent)] p-3.5 text-sm font-semibold">
          {notice}
        </p>
      )}

      {!me && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <form
            className="hard-card p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!username.trim() || !displayName.trim()) {
                setNotice("Username and display name are both needed.");
                return;
              }
              register.mutate();
            }}
          >
            <h2 className="font-display text-lg">CLAIM YOUR PAGE</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              One permanent @username, one QR for every event you'll ever shoot.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="reg-username" className="text-sm font-semibold">Username</label>
                <input
                  id="reg-username" {...FIELDS.createPhotographer.username}
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""))}
                  placeholder="aaravclicks"
                  autoComplete="off"
                />
                <p className="mt-1 text-xs text-[var(--dim)]">mymoment/@{username || "yourname"}</p>
              </div>
              <div>
                <label htmlFor="reg-name" className="text-sm font-semibold">Display name</label>
                <input id="reg-name" {...FIELDS.createPhotographer.displayName} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Aarav Mehta" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-city" className="text-sm font-semibold">City</label>
                  <input id="reg-city" {...FIELDS.createPhotographer.city} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Gwalior" />
                </div>
                <div>
                  <label htmlFor="reg-specialty" className="text-sm font-semibold">Specialty</label>
                  <input id="reg-specialty" {...FIELDS.createPhotographer.specialty} value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Fests & convocation" />
                </div>
              </div>
              <button type="submit" disabled={register.isPending} className="btn-sand w-full py-3.5">
                {register.isPending ? "Creating…" : "Create my page + QR"}
              </button>
            </div>
          </form>

          <div className="hard-card p-5">
            <h2 className="font-display text-lg">ON MYMOMENT</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Peek at public pages, portfolios and QR codes.
            </p>
            <div className="mt-4 space-y-2">
              {props.photographers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => props.onPhotographer(p.username)}
                  className="btn-ghost flex w-full items-center gap-3 px-4 py-3 text-left"
                  aria-label={`View ${p.displayName}'s public page`}
                >
                  <Avatar name={p.displayName} seed={p.username} />
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{p.displayName}</span>
                    <span className="block truncate text-xs text-[var(--dim)]">@{p.username} · {p.specialty}</span>
                  </span>
                </button>
              ))}
              {props.photographers.length === 0 && (
                <p className="text-sm text-[var(--dim)]">
                  Nobody here yet — the first page claimed will be yours.
                </p>
              )}
            </div>
            <p className="mt-3 text-xs text-[var(--dim)]">
              Register your own page to test uploads, QR, face-scan matching and booking
              requests end to end.
            </p>
          </div>
        </div>
      )}

      {me && (
        <div className="mt-6 space-y-4">
          <div className="hard-card flex flex-wrap items-center gap-3 p-4">
            <Avatar name={me.displayName} seed={me.username} />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg leading-tight">{me.displayName}</p>
              <p className="text-sm text-[var(--dim)]">
                mymoment/@{me.username} · {fmt(me.followers)} followers · {fmt(me.photosDelivered)} delivered
              </p>
            </div>
            <button
              type="button"
              onClick={() => props.onPhotographer(me.username)}
              className="btn-ghost px-4 py-2.5 text-sm"
            >
              View public page
            </button>
          </div>

          <QrCard username={me.username} />

          <form className="hard-card p-5" onSubmit={upload}>
            <h2 className="font-display text-lg">UPLOAD THE DUMP</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              AI sorts every upload: no identifiable person → public portfolio. Faces →
              private, face-scan only. Tell us which batch this is:
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Photo privacy type">
              <button
                type="button"
                onClick={() => setKind("private")}
                aria-pressed={kind === "private"}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-3 text-sm font-bold ${
                  kind === "private"
                    ? "border-[#211c14] bg-[var(--clay)] text-[#211c14] shadow-[3px_3px_0_rgba(0,0,0,0.4)]"
                    : "border-[var(--border)] text-[var(--dim)]"
                }`}
              >
                <Users size={17} /> People in frame
              </button>
              <button
                type="button"
                onClick={() => setKind("public")}
                aria-pressed={kind === "public"}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-3 py-3 text-sm font-bold ${
                  kind === "public"
                    ? "border-[#211c14] bg-[var(--sage)] text-[#211c14] shadow-[3px_3px_0_rgba(0,0,0,0.4)]"
                    : "border-[var(--border)] text-[var(--dim)]"
                }`}
              >
                <Sparkles size={17} /> No people — portfolio
              </button>
            </div>
            <p className="mt-2 text-xs font-semibold" role="status">
              {kind === "private" ? (
                <span className="text-[var(--clay)]">Private — face-scan only. Attendees collect via your QR.</span>
              ) : (
                <span className="text-[var(--sage)]">Public portfolio — anyone can browse, like and book you.</span>
              )}
            </p>
            <div className="mt-4 space-y-3">
              {kind === "private" && (
                <div>
                  <label htmlFor="up-event" className="text-sm font-semibold">Event name</label>
                  <input
                    id="up-event" {...FIELDS.uploadPhoto.eventName}
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="Convocation Day '26"
                  />
                </div>
              )}
              <div>
                <label htmlFor="up-caption" className="text-sm font-semibold">Caption (optional)</label>
                <input
                  id="up-caption" {...FIELDS.uploadPhoto.caption}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Front row feelings"
                />
              </div>
              <div>
                <label
                  htmlFor="up-files"
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface2)] px-4 py-6 text-center"
                >
                  <Upload size={26} className="text-[var(--accent)]" />
                  <span className="text-sm font-bold">
                    {files.length > 0 ? `${files.length} photo(s) ready` : "Tap to pick photos"}
                  </span>
                  <span className="text-xs text-[var(--dim)]">Stored on the server — attendees collect from any phone.</span>
                </label>
                <input
                  id="up-files"
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  aria-label="Choose photos to upload"
                  onChange={(e) => setFiles(e.target.files ? Array.from(e.target.files) : [])}
                />
              </div>
              <button type="submit" disabled={uploading} className="btn-sand flex w-full items-center justify-center gap-2 py-3.5">
                <Upload size={18} /> {uploading ? "Uploading…" : "Upload photos"}
              </button>
            </div>
          </form>

          <section className="hard-card p-5" aria-label="Booking requests">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg">BOOKING REQUESTS</h2>
              <span className="sticker rotate-1 bg-[var(--accent)]">
                {bookings.data?.bookings.filter((b) => b.status === "new").length ?? 0} new
              </span>
            </div>
            {bookings.isPending && <p className="mt-3 text-sm text-[var(--dim)]">Loading requests…</p>}
            {bookings.data && bookings.data.bookings.length === 0 && (
              <p className="mt-3 text-sm text-[var(--dim)]">
                No requests yet. Your public portfolio is your shop window — keep it loud.
              </p>
            )}
            <div className="mt-4 space-y-3">
              {bookings.data?.bookings.map((b) => (
                <article key={b.id} className="rounded-2xl border-2 border-[var(--border)] bg-[var(--surface2)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-base">{b.eventType}</p>
                    <span
                      className={`sticker !text-[10px] ${
                        b.status === "accepted"
                          ? "bg-[var(--accent)]"
                          : b.status === "declined"
                            ? "bg-[var(--dim)]"
                            : "bg-[var(--sage)]"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--dim)]">
                    {b.name}
                    {b.contact ? ` · ${b.contact}` : ""}
                    {b.eventDate ? ` · ${b.eventDate}` : ""}
                    {b.city ? ` · ${b.city}` : ""}
                    {b.budget ? ` · Budget ${b.budget}` : ""}
                  </p>
                  {b.message && <p className="mt-1.5 text-sm">“{b.message}”</p>}
                  {b.status === "new" && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setStatus.mutate({ bookingId: b.id, status: "accepted" })}
                        className="btn-sand flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm"
                        aria-label={`Accept booking from ${b.name}`}
                      >
                        <Check size={16} /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus.mutate({ bookingId: b.id, status: "declined" })}
                        className="btn-ghost flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm"
                        aria-label={`Decline booking from ${b.name}`}
                      >
                        <X size={16} /> Decline
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>

          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("mymoment-my-username");
              props.onClaim("");
            }}
            className="text-sm font-semibold text-[var(--dim)] underline underline-offset-4"
          >
            Switch studio / register a new page
          </button>
        </div>
      )}
    </div>
  );
}

function BookView(props: { photographer: Photographer; onBack: () => void }) {
  const p = props.photographer;
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [eventType, setEventType] = useState("College fest");
  const [eventDate, setEventDate] = useState("");
  const [city, setCity] = useState("");
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const submit = useMutation({
    mutationFn: () =>
      api.createBooking({
        photographerId: p.id,
        name,
        contact,
        eventType,
        eventDate,
        city,
        budget,
        message,
      }),
    onSuccess: () => setDone(true),
    onError: (e) => setError(e instanceof Error ? e.message : "Booking failed. Try again."),
  });

  return (
    <div className="px-4 pt-5 sm:px-6">
      <button type="button" onClick={props.onBack} className="btn-ghost flex items-center gap-1 px-4 py-2 text-sm">
        <ChevronLeft size={16} /> Back to @{p.username}
      </button>
      <div className="mx-auto mt-6 max-w-xl">
        <span className="sticker -rotate-1 bg-[var(--clay)]">
          <CalendarDays size={13} /> Booking request
        </span>
        <h1 className="mt-3 font-display text-3xl leading-tight">
          BOOK {p.displayName.toUpperCase()}
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          @{p.username} · {p.specialty} · {p.city}. Tell them about your event — the request
          lands straight in their studio.
        </p>

        {done ? (
          <div className="hard-card pop-in mt-6 p-6 text-center">
            <span className="sticker rotate-1 bg-[var(--accent)]">
              <Check size={13} /> Request sent
            </span>
            <p className="mt-3 font-display text-xl">YOU'RE IN THEIR INBOX</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {p.displayName} can accept or decline from their studio. Keep your phone close.
            </p>
            <button type="button" onClick={props.onBack} className="btn-sand mt-5 px-6 py-3">
              Back to profile
            </button>
          </div>
        ) : (
          <form
            className="hard-card mt-6 space-y-3 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) {
                setError("Your name is needed so they know who's booking.");
                return;
              }
              setError("");
              submit.mutate();
            }}
          >
            <div>
              <label htmlFor="bk-name" className="text-sm font-semibold">Your name</label>
              <input id="bk-name" {...FIELDS.createBooking.name} value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Sharma" />
            </div>
            <div>
              <label htmlFor="bk-contact" className="text-sm font-semibold">Phone / WhatsApp</label>
              <input id="bk-contact" {...FIELDS.createBooking.contact} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="+91…" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bk-type" className="text-sm font-semibold">Event type</label>
                <select id="bk-type" value={eventType} onChange={(e) => setEventType(e.target.value)}>
                  {["College fest", "Convocation", "Wedding", "Marathon / sports", "Birthday", "Corporate", "Other"].map(
                    (t) => (
                      <option key={t} value={t}>{t}</option>
                    ),
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="bk-date" className="text-sm font-semibold">Event date</label>
                <input id="bk-date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bk-city" className="text-sm font-semibold">City</label>
                <input id="bk-city" {...FIELDS.createBooking.city} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Gwalior" />
              </div>
              <div>
                <label htmlFor="bk-budget" className="text-sm font-semibold">Budget</label>
                <input id="bk-budget" {...FIELDS.createBooking.budget} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="₹10,000" />
              </div>
            </div>
            <div>
              <label htmlFor="bk-message" className="text-sm font-semibold">Message</label>
              <textarea
                id="bk-message" {...FIELDS.createBooking.message}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="500 students, main stage + candid crowd shots…"
                rows={3}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-2xl border-2 border-[var(--clay)] p-3 text-sm">{error}</p>
            )}
            <button type="submit" disabled={submit.isPending} className="btn-clay w-full py-3.5">
              {submit.isPending ? "Sending…" : `Send booking request to @${p.username}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
