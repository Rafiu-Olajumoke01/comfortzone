"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearTokens, errorText, getTokens } from "@/app/lib/api";
import { Check, Clock, LogOut, MapPin, MessageCircle, Phone } from "lucide-react";

// The route that records today's attendance. Change it if your backend uses another one.
const ATTENDANCE_URL = "/api/auth/attendance/today/";
const POLL_MS = 30000;

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayKey = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return keyOf(d);
};
const hhmm = (t) => String(t || "").slice(0, 5);
const timeLabel = (t) => {
  const [h, m] = hhmm(t).split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};
const clockLabel = (iso) =>
  new Date(iso).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
const whatsapp = (phone) => `https://wa.me/234${String(phone || "").replace(/^0/, "")}`;
const first = (name) => String(name || "").trim().split(/\s+/)[0] || "";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

// Monday to Sunday of the current week, as date strings.
const weekKeys = () => {
  const now = new Date();
  const monday = (now.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => dayKey(i - monday));
};

const STATUS_LABEL = {
  pending: "Waiting",
  confirmed: "Accepted",
  completed: "Done",
  cancelled: "Cancelled",
};
const STATUS_CLASS = {
  pending: "bg-amber-400/15 text-amber-300",
  confirmed: "bg-sky-400/15 text-sky-300",
  completed: "bg-emerald-400/15 text-emerald-300",
  cancelled: "bg-red-400/15 text-red-300",
};

const getLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });

const Counter = ({ label, value, hot }) => (
  <li
    className={`border px-4 py-4 ${
      hot ? "border-[#fdb515] bg-[#fdb515] text-black" : "border-white/10 bg-[#262629] text-white"
    }`}
  >
    <span className="block text-3xl font-extrabold leading-none">{value}</span>
    <span className={`mt-2 block text-xs font-bold ${hot ? "text-black/70" : "text-white/55"}`}>{label}</span>
  </li>
);

const BarberDashboard = () => {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [signedInAt, setSignedInAt] = useState(null);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [now, setNow] = useState(null);

  const logout = () => {
    clearTokens();
    try {
      localStorage.removeItem("user");
    } catch {}
    router.replace("/main-access");
  };

  const loadBookings = () =>
    api("/api/bookings/", { auth: true })
      .then((list) => setBookings(Array.isArray(list) ? list : list.results || []))
      .catch((err) => {
        if (err?.status === 401) logout();
        else setError(errorText(err));
      });

  useEffect(() => {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem("user"));
    } catch {
      saved = null;
    }
    if (!getTokens() || !saved || saved.role !== "barber") {
      router.replace("/main-access?next=/cz-crew");
      return;
    }
    setUser(saved);
    setNow(new Date());

    loadBookings().finally(() => setLoading(false));
    api(ATTENDANCE_URL, { auth: true })
      .then((a) => setSignedInAt(a?.signed_in_at || null))
      .catch(() => setSignedInAt(null));

    const poll = setInterval(loadBookings, POLL_MS);
    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const signIn = async () => {
    setSigning(true);
    setError("");
    try {
      let coords = {};
      try {
        coords = await getLocation();
      } catch {
        coords = {};
      }
      const res = await api(ATTENDANCE_URL, { method: "POST", auth: true, body: coords });
      setSignedInAt(res?.signed_in_at || new Date().toISOString());
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSigning(false);
    }
  };

  const updateStatus = async (id, status) => {
    setError("");
    setBusyId(id);
    try {
      const updated = await api(`/api/bookings/${id}/status/`, {
        method: "POST",
        body: { status },
        auth: true,
      });
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  if (!user || !now) return null;

  const today = dayKey(0);
  const tomorrow = dayKey(1);
  const week = weekKeys();
  const nowTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const name = user.first_name || user.username || "Barber";

  const live = bookings.filter((b) => b.status !== "cancelled");
  const todays = live
    .filter((b) => b.date === today)
    .sort((a, b) => hhmm(a.start_time).localeCompare(hhmm(b.start_time)));
  const tomorrows = live
    .filter((b) => b.date === tomorrow)
    .sort((a, b) => hhmm(a.start_time).localeCompare(hhmm(b.start_time)));

  const doneToday = todays.filter((b) => b.status === "completed").length;
  const doneWeek = live.filter((b) => b.status === "completed" && week.includes(b.date)).length;
  const nextId = todays.find(
    (b) => (b.status === "pending" || b.status === "confirmed") && hhmm(b.start_time) >= nowTime
  )?.id;

  return (
    <main className="min-h-screen bg-[#1c1c1e] pb-16 pt-28 text-white">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-white/50">
              {now.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="mt-1 text-3xl font-bold italic sm:text-4xl" style={serif}>
              {greeting()}, <span className="text-[#fdb515]">{name}</span>
            </h1>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 border border-white/20 px-4 py-2 text-xs font-extrabold text-white/80 transition hover:bg-white hover:text-black"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Log out
          </button>
        </div>

        {/* Attendance */}
        <section className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-white/10 border-l-4 border-l-[#fdb515] bg-[#262629] p-5">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-11 w-11 items-center justify-center ${
                signedInAt ? "bg-emerald-400/15 text-emerald-300" : "bg-white/10 text-white/50"
              }`}
            >
              {signedInAt ? <Check className="h-5 w-5" aria-hidden /> : <Clock className="h-5 w-5" aria-hidden />}
            </span>
            <div>
              <p className="text-sm font-extrabold">
                {signedInAt ? `Signed in at ${clockLabel(signedInAt)}` : "You have not signed in today"}
              </p>
              <p className="flex items-center gap-1 text-xs text-white/50">
                <MapPin className="h-3 w-3" aria-hidden />
                Your sign-in time is saved for the shop owner to see.
              </p>
            </div>
          </div>
          {!signedInAt && (
            <button
              type="button"
              onClick={signIn}
              disabled={signing}
              style={slant}
              className="bg-[#fdb515] px-8 py-3 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:opacity-50"
            >
              {signing ? "Please wait..." : "Sign in for today"}
            </button>
          )}
        </section>

        {/* Counters */}
        <ul className="mt-4 grid grid-cols-3 gap-3">
          <Counter label="Bookings today" value={todays.length} hot={todays.length > 0} />
          <Counter label="Done today" value={doneToday} />
          <Counter label="Done this week" value={doneWeek} />
        </ul>

        {error && (
          <p role="alert" className="mt-4 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-300">
            {error}
          </p>
        )}

        {/* Today */}
        <h2 className="mt-10 text-2xl font-bold italic" style={serif}>
          Today&apos;s bookings
        </h2>
        <p className="mt-1 text-sm text-white/50">Accept a booking when the customer arrives, then mark it done.</p>

        <div className="mt-4 space-y-3">
          {loading && <p className="text-sm text-white/60">Loading...</p>}
          {!loading && todays.length === 0 && (
            <p className="border border-dashed border-white/20 bg-[#262629] p-6 text-sm text-white/60">
              No bookings for today. New ones appear here by themselves.
            </p>
          )}

          {todays.map((b) => {
            const isNext = b.id === nextId;
            const canAccept = b.status === "pending" && b.is_paid;
            return (
              <article
                key={b.id}
                className={`border bg-[#262629] p-5 ${
                  isNext ? "border-[#fdb515]" : "border-white/10"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xl font-extrabold text-[#fdb515]">
                      {timeLabel(b.start_time)}
                      {isNext && (
                        <span className="ml-3 bg-[#fdb515] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-black">
                          Next
                        </span>
                      )}
                    </p>
                    <p className="mt-1 truncate text-base font-extrabold">{b.customer_name}</p>
                    <p className="text-sm text-white/60">{b.service_name}</p>
                    {b.notes && <p className="mt-2 text-sm text-white/50">Note: {b.notes}</p>}
                    {b.barber_name && (b.status === "confirmed" || b.status === "completed") && (
                      <p className="mt-2 text-xs text-white/40">Accepted by {first(b.barber_name)}</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={`px-3 py-1 text-xs font-extrabold ${STATUS_CLASS[b.status] || ""}`}>
                      {STATUS_LABEL[b.status] || b.status}
                    </span>
                    <span className={`text-xs font-bold ${b.is_paid ? "text-emerald-300" : "text-amber-300"}`}>
                      {b.is_paid ? "Paid" : "Not paid yet"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {canAccept && (
                    <button
                      type="button"
                      onClick={() => updateStatus(b.id, "confirmed")}
                      disabled={busyId === b.id}
                      style={slant}
                      className="bg-[#fdb515] px-8 py-2.5 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:opacity-50"
                    >
                      {busyId === b.id ? "Please wait..." : "Accept"}
                    </button>
                  )}
                  {b.status === "confirmed" && (
                    <button
                      type="button"
                      onClick={() => updateStatus(b.id, "completed")}
                      disabled={busyId === b.id}
                      style={slant}
                      className="bg-white px-8 py-2.5 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-[#fdb515] disabled:opacity-50"
                    >
                      {busyId === b.id ? "Please wait..." : "Mark done"}
                    </button>
                  )}
                  {b.status === "pending" && !b.is_paid && (
                    <span className="text-xs text-white/40">Waiting for the customer to pay.</span>
                  )}
                  {b.customer_phone && (
                    <span className="ml-auto flex gap-2">
                      <a
                        href={whatsapp(b.customer_phone)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp ${b.customer_name}`}
                        className="flex h-9 w-9 items-center justify-center border border-white/15 text-white transition hover:bg-[#fdb515] hover:text-black"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden />
                      </a>
                      <a
                        href={`tel:${b.customer_phone}`}
                        aria-label={`Call ${b.customer_name}`}
                        className="flex h-9 w-9 items-center justify-center border border-white/15 text-white transition hover:bg-[#fdb515] hover:text-black"
                      >
                        <Phone className="h-4 w-4" aria-hidden />
                      </a>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Tomorrow */}
        {tomorrows.length > 0 && (
          <>
            <h2 className="mt-10 text-2xl font-bold italic" style={serif}>
              Tomorrow
            </h2>
            <ul className="mt-4 divide-y divide-white/10 border border-white/10 bg-[#262629]">
              {tomorrows.map((b) => (
                <li key={b.id} className="flex items-center gap-4 px-4 py-3">
                  <span className="w-20 shrink-0 text-sm font-extrabold text-[#fdb515]">{timeLabel(b.start_time)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold">{b.customer_name}</span>
                    <span className="block truncate text-xs text-white/50">{b.service_name}</span>
                  </span>
                  <span className={`shrink-0 px-3 py-1 text-xs font-extrabold ${STATUS_CLASS[b.status] || ""}`}>
                    {STATUS_LABEL[b.status] || b.status}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
};

export default BarberDashboard;