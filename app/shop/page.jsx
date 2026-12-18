"use client";

import { useEffect, useRef, useState } from "react";
import { api, clearTokens, errorText } from "../lib/api";
import {
  BellRing,
  CalendarCheck,
  CalendarPlus,
  Check,
  Home,
  Images,
  MapPin,
  Scissors,
  Wallet,
  WifiOff,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useRouter } from "next/navigation";

const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const POLL_MS = 8000;
const FILTERS = ["all", "pending", "confirmed", "completed", "cancelled"];

const QR_LINKS = [
  { title: "Pay here", note: "Walk-in customers", path: "/walk-in", icon: Wallet },
  { title: "Our services", note: "Cuts and prices", path: "/services", icon: Scissors },
  { title: "Gallery", note: "See our work", path: "/gallery", icon: Images },
  { title: "Book a cut", note: "Pick a day and time", path: "/booking", icon: CalendarPlus },
];

const STATUS_LABEL = {
  pending: "Waiting",
  confirmed: "Accepted",
  completed: "Done",
  cancelled: "Cancelled",
};

const STATUS_CLASS = {
  pending: "bg-[#fdb515]/25 text-[#8a5f00]",
  confirmed: "bg-black text-[#fdb515]",
  completed: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-700",
};

const STATUS_BAR = {
  pending: "border-l-[#fdb515]",
  confirmed: "border-l-black",
  completed: "border-l-green-500",
  cancelled: "border-l-red-400",
};

const heading = "flex items-center gap-3 text-2xl font-extrabold tracking-tight text-black";
const card = "border border-black/10 bg-white shadow-sm";
const emptyBox = "border border-dashed border-black/20 bg-white px-5 py-6 text-center text-sm text-black/50";
const badge = "inline-flex items-center px-3 py-1.5 text-xs font-extrabold";
const smallBtn =
  "px-4 py-2 text-xs font-extrabold transition disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fdb515]";

const pad = (n) => String(n).padStart(2, "0");

const dayKey = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const dateLabel = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return `${DAY_NAMES[new Date(y, m - 1, d).getDay()]}, ${d} ${MONTHS[m - 1]}`;
};

const timeLabel = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};

const first = (name) => String(name || "").trim().split(/\s+/)[0] || "";

const greeting = (date) => {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const mapBooking = (b) => ({
  id: b.id,
  name: first(b.customer_name) || "Customer",
  service: b.service_name,
  date: b.date,
  time: String(b.start_time).slice(0, 5),
  status: b.status,
  paid: b.is_paid,
  home: /home/i.test(b.service_name || ""),
  notes: b.notes || "",
  barberId: b.barber ?? null,
  acceptedBy: first(b.barber_name),
});

const PaidTag = () => (
  <span className={`${badge} gap-1 bg-green-100 text-green-800`}>
    <Check className="h-3 w-3" aria-hidden /> Payment received
  </span>
);

const ShopPage = () => {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [now, setNow] = useState(null);
  const [toast, setToast] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [me, setMe] = useState(null);
  const [offline, setOffline] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [origin, setOrigin] = useState("");
  const [popup, setPopup] = useState(null);
  const audioRef = useRef(null);
  const seenRef = useRef(null);

  const beep = () => {
    const ctx = audioRef.current;
    if (!ctx) return;
    [0, 0.3, 0.6].forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.25, ctx.currentTime + t);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.2);
    });
  };

  // A phone-style alert: a banner that drops from the top, plus a browser notification when this tab is not in front.
  const notify = (list) => {
    const b = list[0];
    const text =
      list.length > 1
        ? `${list.length} new bookings are waiting`
        : `${b.name} · ${b.service} · ${timeLabel(b.time)}`;
    setPopup({ text });
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted" &&
      (document.hidden || !document.hasFocus())
    ) {
      try {
        const n = new Notification("New booking - Comfort Zone", {
          body: text,
          tag: "cz-new-booking",
          renotify: true,
          requireInteraction: true,
        });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      } catch {}
    }
  };

  const logout = () => {
    clearTokens();
    try {
      localStorage.removeItem("user");
    } catch {}
    router.replace("/main-access?next=/shop");
  };

  const load = async () => {
    try {
      const list = await api("/api/bookings/", { auth: true });
      const mapped = list.map(mapBooking);
      const pending = mapped.filter((b) => b.status === "pending" && b.paid);
      const pendingIds = pending.map((b) => b.id);
      if (seenRef.current) {
        const fresh = pending.filter((b) => !seenRef.current.has(b.id));
        if (fresh.length > 0) {
          beep();
          notify(fresh);
        }
      }
      seenRef.current = new Set(pendingIds);
      setBookings(mapped);
      setOffline(false);
    } catch (err) {
      if (err?.status === 401) logout();
      else setOffline(true);
    }
  };

  const start = async () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      audioRef.current = new Ctx();
      audioRef.current.resume();
    }
    try {
      if ("Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
    } catch {}
    try {
      await navigator.wakeLock?.request("screen");
    } catch {}
    setStarted(true);
  };

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!started) return;
    setNow(new Date());
    load();
    const poll = setInterval(load, POLL_MS);
    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  useEffect(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      if (!user) {
        router.replace("/main-access?next=/shop");
      } else if (user.role !== "barber") {
        router.replace("/");
      } else {
        setMe(user);
      }
    } catch {
      router.replace("/");
    }
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!popup) return;
    const t = setTimeout(() => setPopup(null), 12000);
    return () => clearTimeout(t);
  }, [popup]);

  const act = async (id, path, body, okText) => {
    setBusyId(id);
    try {
      const updated = await api(`/api/bookings/${id}/${path}/`, { method: "POST", auth: true, body });
      setBookings((list) => list.map((b) => (b.id === id ? mapBooking(updated) : b)));
      setToast(okText);
    } catch (err) {
      setToast(errorText(err));
      load();
    } finally {
      setBusyId(null);
    }
  };

  const accept = (id) => act(id, "status", { status: "confirmed" }, "Booking accepted.");
  const complete = (id) => act(id, "status", { status: "completed" }, "Marked as done.");
  const reject = (id) => {
    if (!window.confirm("Reject this booking?")) return;
    act(id, "cancel", undefined, "Booking rejected.");
  };

  const mine = (b) => !b.barberId || me?.id == null || b.barberId === me.id;

  const today = now ? dayKey(0) : "";
  const waiting = bookings
    .filter((b) => b.status === "pending" && b.paid)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const acceptedToday = bookings
    .filter((b) => b.date === today && (b.status === "confirmed" || b.status === "completed"))
    .sort((a, b) => a.time.localeCompare(b.time));
  const doneToday = acceptedToday.filter((b) => b.status === "completed").length;

  const q = query.trim().toLowerCase();
  const allBookings = bookings
    .filter(
      (b) =>
        (statusFilter === "all" || b.status === statusFilter) &&
        (!q || `${b.name} ${b.service}`.toLowerCase().includes(q))
    )
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  // The browser tab title blinks while bookings are waiting, so you notice it from another tab.
  useEffect(() => {
    if (!started) return;
    const base = "Shop bookings";
    if (waiting.length === 0) {
      document.title = base;
      return;
    }
    let on = false;
    const id = setInterval(() => {
      on = !on;
      document.title = on ? `🔔 (${waiting.length}) New booking!` : `(${waiting.length}) ${base}`;
    }, 1000);
    return () => {
      clearInterval(id);
      document.title = base;
    };
  }, [waiting.length, started]);

  if (!me) return null;

  const myName = me.first_name || me.name || (me.email ? me.email.split("@")[0] : "Barber");

  if (!started) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
        <Scissors className="mb-6 h-12 w-12 text-[#fdb515]" aria-hidden />
        <h1 className="text-5xl font-extrabold tracking-tight text-[#fdb515]">Comfort Zone</h1>
        <p className="mt-3 text-white/60">Shop bookings</p>
        <p className="mt-1 text-sm text-white/40">Signed in as {myName}</p>
        <button
          type="button"
          onClick={start}
          style={slant}
          className="mt-10 bg-[#fdb515] px-12 py-5 text-sm font-extrabold uppercase tracking-wider text-black transition hover:bg-white"
        >
          Start taking bookings
        </button>
        <p className="mt-4 max-w-xs text-xs text-white/40">
          When a booking arrives you will hear a sound and see an alert. Please tap Allow when your browser asks to
          show notifications.
        </p>
        <button
          type="button"
          onClick={logout}
          className="mt-6 text-sm font-bold text-white/50 underline-offset-4 hover:text-white hover:underline"
        >
          Not {myName}? Log out
        </button>
      </main>
    );
  }

  if (!now) return null;

  const stats = [
    { label: "Waiting", value: waiting.length, hot: waiting.length > 0 },
    { label: "Accepted today", value: acceptedToday.length - doneToday, hot: false },
    { label: "Done today", value: doneToday, hot: false },
  ];

  return (
    <main className="min-h-screen bg-[#faf6ec] text-black">
      <style>{`@keyframes cz-drop{from{transform:translateY(-130%);opacity:0}to{transform:translateY(0);opacity:1}}`}</style>
      {popup && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
          <div
            role="alert"
            className="pointer-events-auto flex w-full max-w-md items-center gap-4 rounded-2xl border border-[#fdb515] bg-black px-5 py-4 text-white shadow-2xl [animation:cz-drop_.35s_ease-out]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fdb515] text-black">
              <BellRing className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold text-[#fdb515]">New booking</span>
              <span className="block truncate text-sm text-white/80">{popup.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setPopup(null)}
              aria-label="Close alert"
              className="shrink-0 px-2 text-xl font-bold leading-none text-white/60 hover:text-white"
            >
              ×
            </button>
          </div>
        </div>
      )}
      <header className="bg-black pb-10 pt-32 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-8 px-6">
          <div>
            <p className="text-sm font-bold text-white/50">
              {dateLabel(today)} · {now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">
              {greeting(now)}, <span className="text-[#fdb515]">{myName}</span>
            </h1>
          </div>
          <ul className="flex gap-3">
            {stats.map((s) => (
              <li
                key={s.label}
                className={`min-w-[104px] border px-5 py-4 ${
                  s.hot ? "border-[#fdb515] bg-[#fdb515] text-black" : "border-white/15 bg-white/5 text-white"
                }`}
              >
                <span className="block text-3xl font-extrabold leading-none">{s.value}</span>
                <span className={`mt-2 block text-xs font-bold ${s.hot ? "text-black/70" : "text-white/55"}`}>
                  {s.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto mt-8 max-w-7xl px-6">
          <div className="h-1 w-24 bg-[#fdb515]" />
        </div>
      </header>

      {offline && (
        <div className="mx-auto mt-6 max-w-7xl px-6">
          <div role="alert" className="flex items-center gap-3 bg-red-600 px-5 py-3 text-sm font-bold text-white">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
            No connection. New bookings will not show up until it is back. Retrying...
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className={heading}>
              <BellRing className="h-6 w-6 text-[#fdb515]" aria-hidden />
              New bookings
            </h2>
            <span
              className={`min-w-[2rem] px-3 py-1 text-center text-sm font-extrabold ${
                waiting.length > 0 ? "bg-[#fdb515] text-black" : "bg-black text-[#fdb515]"
              }`}
            >
              {waiting.length}
            </span>
          </div>

          {waiting.length === 0 ? (
            <p className={emptyBox}>No new bookings. This page updates by itself.</p>
          ) : (
            <ul className="space-y-4">
              {waiting.map((b) => (
                <li key={b.id} className="flex items-stretch border-2 border-[#fdb515] bg-white shadow-sm">
                  <span className="flex w-32 shrink-0 flex-col items-center justify-center bg-black px-2 py-4 text-center sm:w-36">
                    <span className="text-xl font-extrabold text-[#fdb515]">{timeLabel(b.time)}</span>
                    <span className="mt-1 text-xs text-white/60">{b.date === today ? "Today" : dateLabel(b.date)}</span>
                  </span>
                  <span className="flex flex-1 flex-wrap items-center justify-between gap-4 p-5">
                    <span className="min-w-0">
                      <span className="block truncate text-2xl font-extrabold text-black">{b.name}</span>
                      <span className="mt-1 flex items-center gap-2 text-base text-black/60">
                        {b.service}
                        {b.home && (
                          <span className="inline-flex items-center gap-1 bg-black/5 px-2 py-0.5 text-xs font-bold text-black/70">
                            <Home className="h-3 w-3" aria-hidden /> Home visit
                          </span>
                        )}
                      </span>
                      {b.home && b.notes && (
                        <span className="mt-2 flex items-start gap-2 text-base font-bold text-black">
                          <MapPin className="mt-1 h-4 w-4 shrink-0 text-[#c98a00]" aria-hidden />
                          {b.notes}
                        </span>
                      )}
                      <span className="mt-2 block">
                        <PaidTag />
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => reject(b.id)}
                        disabled={busyId === b.id}
                        className="border-2 border-red-300 bg-red-50 px-6 py-4 text-sm font-extrabold uppercase tracking-wider text-red-700 transition hover:bg-red-600 hover:text-white disabled:opacity-40"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => accept(b.id)}
                        disabled={busyId === b.id}
                        style={slant}
                        className="bg-[#fdb515] px-10 py-4 text-sm font-extrabold uppercase tracking-wider text-black transition hover:bg-black hover:text-[#fdb515] disabled:opacity-40"
                      >
                        {busyId === b.id ? "Please wait..." : "Accept"}
                      </button>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className={heading}>
              <CalendarCheck className="h-6 w-6 text-[#fdb515]" aria-hidden />
              Accepted today
            </h2>
            <span className="min-w-[2rem] bg-black px-3 py-1 text-center text-sm font-extrabold text-[#fdb515]">
              {acceptedToday.length}
            </span>
          </div>

          {acceptedToday.length === 0 ? (
            <p className={emptyBox}>Nothing accepted yet today.</p>
          ) : (
            <ul className="space-y-3">
              {acceptedToday.map((b) => (
                <li
                  key={b.id}
                  className={`flex items-center justify-between gap-3 border-l-4 px-4 py-3 ${card} ${STATUS_BAR[b.status]}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-extrabold text-black">
                      {timeLabel(b.time)} · {b.name}
                    </span>
                    <span className="block truncate text-sm text-black/60">
                      {b.service}
                      {b.acceptedBy && ` · ${b.acceptedBy}`}
                    </span>
                    {b.home && b.notes && (
                      <span className="mt-0.5 flex items-start gap-1 text-xs font-semibold text-black/70">
                        <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                        {b.notes}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {b.paid && <PaidTag />}
                    <span className={`${badge} ${STATUS_CLASS[b.status]}`}>{STATUS_LABEL[b.status]}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className={heading}>All bookings</h2>
          <span className="text-sm font-bold text-black/50">
            {allBookings.length} {allBookings.length === 1 ? "booking" : "bookings"}
          </span>
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or service"
            aria-label="Search bookings"
            className="min-w-[220px] flex-1 border border-black/20 bg-white px-4 py-3 text-sm text-black shadow-sm outline-none transition focus:border-[#fdb515] focus:ring-2 focus:ring-[#fdb515]/40"
          />
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                aria-pressed={statusFilter === s}
                className={`border px-4 py-2.5 text-xs font-extrabold transition ${
                  statusFilter === s
                    ? "border-[#fdb515] bg-[#fdb515] text-black"
                    : "border-black/15 bg-white text-black hover:border-black"
                }`}
              >
                {s === "all" ? "All" : STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>

        {allBookings.length === 0 ? (
          <p className={emptyBox}>No bookings match.</p>
        ) : (
          <ul className="space-y-3">
            {allBookings.map((b) => (
              <li
                key={b.id}
                className={`flex flex-wrap items-center justify-between gap-4 border-l-4 px-5 py-4 transition hover:shadow-md ${card} ${STATUS_BAR[b.status]}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-lg font-extrabold text-black">{b.name}</span>
                  <span className="mt-0.5 block text-sm text-black/60">
                    {b.service} · {dateLabel(b.date)}, {timeLabel(b.time)}
                  </span>
                  {b.home && b.notes && (
                    <span className="mt-0.5 flex items-start gap-1 text-xs font-semibold text-black/70">
                      <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                      {b.notes}
                    </span>
                  )}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  {b.paid && b.status !== "cancelled" && <PaidTag />}
                  {!b.paid && b.status !== "cancelled" && (
                    <span className={`${badge} bg-red-50 text-red-700`}>Unpaid</span>
                  )}
                  {b.acceptedBy && (b.status === "confirmed" || b.status === "completed") && (
                    <span className={`${badge} border border-black/15 font-bold text-black/60`}>{b.acceptedBy}</span>
                  )}
                  <span className={`${badge} ${STATUS_CLASS[b.status]}`}>{STATUS_LABEL[b.status]}</span>
                  {b.status === "pending" && b.paid && (
                    <button
                      type="button"
                      onClick={() => accept(b.id)}
                      disabled={busyId === b.id}
                      className={`${smallBtn} bg-[#fdb515] text-black hover:bg-black hover:text-[#fdb515]`}
                    >
                      Accept
                    </button>
                  )}
                  {b.status === "confirmed" && mine(b) && (
                    <button
                      type="button"
                      onClick={() => complete(b.id)}
                      disabled={busyId === b.id}
                      className={`${smallBtn} bg-black text-[#fdb515] hover:bg-[#fdb515] hover:text-black`}
                    >
                      Mark done
                    </button>
                  )}
                  {(b.status === "pending" || (b.status === "confirmed" && mine(b))) && (
                    <button
                      type="button"
                      onClick={() => reject(b.id)}
                      disabled={busyId === b.id}
                      className={`${smallBtn} border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white`}
                    >
                      {b.status === "pending" ? "Reject" : "Cancel"}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-black py-14 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-10 max-w-xl">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Scan with your phone camera
            </h2>
            <p className="mt-3 text-lg text-white/60">
              Point your camera at a code and tap the link. No app and no sign up needed.
            </p>
            <div className="mt-6 h-1 w-24 bg-[#fdb515]" />
          </div>

          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {QR_LINKS.map(({ title, note, path, icon: Icon }) => (
              <li
                key={path}
                className="flex flex-col items-center rounded-3xl bg-white p-6 text-center text-black"
              >
                <span className="mb-4 flex items-center gap-2 text-lg font-extrabold">
                  <Icon className="h-5 w-5 text-[#fdb515]" aria-hidden />
                  {title}
                </span>
                <span className="flex h-[188px] w-[188px] items-center justify-center rounded-2xl border border-black/10 p-3">
                  {origin && (
                    <QRCodeSVG value={`${origin}${path}`} size={160} level="M" bgColor="#ffffff" fgColor="#000000" />
                  )}
                </span>
                <span className="mt-4 text-sm font-bold text-black/60">{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 border-l-4 border-[#fdb515] bg-black px-6 py-4 text-sm font-bold text-white shadow-lg"
        >
          <Check className="h-4 w-4 text-[#fdb515]" aria-hidden />
          {toast}
        </div>
      )}
    </main>
  );
};

export default ShopPage;