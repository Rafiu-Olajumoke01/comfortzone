"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorText } from "../lib/api";
import { BellRing, Check, Clock, FlaskConical, Scissors } from "lucide-react";

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const POLL_MS = 8000;
const TEST_NAMES = ["Tunde", "Emeka", "Chidi", "Kola", "Ife", "Seun"];
const TEST_SERVICES = ["Haircut", "Beard Trim", "Fade + Beard", "Home Service Haircut"];

const pad = (n) => String(n).padStart(2, "0");
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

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

const clockLabel = (d) =>
  `${d.getHours() % 12 === 0 ? 12 : d.getHours() % 12}:${pad(d.getMinutes())} ${
    d.getHours() >= 12 ? "PM" : "AM"
  }`;

const mapBooking = (b) => ({
  id: b.id,
  name: String(b.customer_name || "Customer").split(" ")[0],
  service: b.service_name,
  date: b.date,
  time: String(b.start_time).slice(0, 5),
  status: b.status,
  paid: b.is_paid,
  home: /home/i.test(b.service_name || ""),
});

const ShopPage = () => {
  const [started, setStarted] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [now, setNow] = useState(null);
  const [toast, setToast] = useState("");
  const [busyId, setBusyId] = useState(null);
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

  const load = async () => {
    try {
      const list = await api("/api/bookings/", { auth: true });
      const mapped = list.map(mapBooking);
      const pendingIds = mapped.filter((b) => b.status === "pending" && b.paid).map((b) => b.id);
      if (seenRef.current && pendingIds.some((id) => !seenRef.current.has(id))) beep();
      seenRef.current = new Set(pendingIds);
      setBookings(mapped);
    } catch {}
  };

  const start = async () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      audioRef.current = new Ctx();
      audioRef.current.resume();
    }
    try {
      await navigator.wakeLock?.request("screen");
    } catch {}
    setStarted(true);
  };

  const addTestBooking = () => {
    const d = new Date();
    d.setHours(d.getHours() + 1);
    const service = pick(TEST_SERVICES);
    const booking = {
      id: `test-${Date.now()}`,
      name: pick(TEST_NAMES),
      service,
      date: dayKey(0),
      time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
      status: "pending",
      paid: true,
      home: /home/i.test(service),
    };
    setBookings((list) => [booking, ...list]);
    beep();
  };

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
  }, [started]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const accept = async (id) => {
    if (String(id).startsWith("test-")) {
      setBookings((list) => list.map((b) => (b.id === id ? { ...b, status: "confirmed" } : b)));
      setToast("Booking accepted.");
      return;
    }
    setBusyId(id);
    try {
      const updated = await api(`/api/bookings/${id}/status/`, {
        method: "POST",
        auth: true,
        body: { status: "confirmed" },
      });
      setBookings((list) => list.map((b) => (b.id === id ? mapBooking(updated) : b)));
      setToast("Booking accepted.");
    } catch (err) {
      setToast(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  const today = now ? dayKey(0) : "";
  const waiting = bookings
    .filter((b) => b.status === "pending" && b.paid)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const acceptedToday = bookings
    .filter((b) => b.date === today && (b.status === "confirmed" || b.status === "completed"))
    .sort((a, b) => a.time.localeCompare(b.time));

  if (!started) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
        <Scissors className="mb-6 h-12 w-12 text-[#fdb515]" aria-hidden />
        <h1 className="text-5xl font-bold italic text-[#fdb515]" style={serif}>
          Comfort Zone
        </h1>
        <p className="mt-3 text-white/60">Shop bookings</p>
        <button
          type="button"
          onClick={start}
          style={slant}
          className="mt-10 bg-[#fdb515] px-12 py-5 text-sm font-extrabold uppercase tracking-wider text-black transition hover:bg-white"
        >
          Start taking bookings
        </button>
      </main>
    );
  }

  if (!now) return null;

  return (
    <main className="min-h-screen bg-black text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-6 md:px-10">
        <div>
          <p className="text-4xl font-bold italic text-[#fdb515]" style={serif}>
            Comfort Zone
          </p>
          <p className="mt-1 text-sm uppercase tracking-widest text-white/50">{dateLabel(today)}</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={addTestBooking}
            className="flex items-center gap-2 border border-white/20 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white/70 transition hover:border-[#fdb515] hover:text-[#fdb515]"
          >
            <FlaskConical className="h-4 w-4" aria-hidden />
            Send test booking
          </button>
          <div className="flex items-center gap-3 border border-[#fdb515]/40 px-5 py-2">
            <Clock className="h-6 w-6 text-[#fdb515]" aria-hidden />
            <span className="text-3xl font-extrabold tabular-nums">{clockLabel(now)}</span>
          </div>
        </div>
      </header>

      <div className="grid gap-8 px-6 py-8 md:px-10 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <h2 className="mb-5 flex items-center gap-3 text-2xl font-bold italic" style={serif}>
            <BellRing className="h-6 w-6 text-[#fdb515]" aria-hidden />
            New bookings
            <span
              className={`px-3 py-0.5 text-sm font-extrabold not-italic text-black ${
                waiting.length > 0 ? "animate-pulse bg-[#fdb515]" : "bg-white/20"
              }`}
            >
              {waiting.length}
            </span>
          </h2>

          {waiting.length === 0 ? (
            <div className="flex flex-col items-center border border-dashed border-white/20 bg-white/5 px-6 py-16 text-center">
              <Scissors className="mb-4 h-10 w-10 text-[#fdb515]/60" aria-hidden />
              <p className="text-lg text-white/60">No new bookings yet.</p>
              <p className="mt-1 text-sm text-white/40">This page updates by itself.</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {waiting.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-5 border-l-8 border-[#fdb515] bg-white/5 p-6"
                >
                  <div className="flex items-center gap-6">
                    <div className="min-w-28 text-center">
                      <p className="text-3xl font-extrabold text-[#fdb515]">{timeLabel(b.time)}</p>
                      <p className="mt-1 text-xs uppercase tracking-widest text-white/50">
                        {b.date === today ? "Today" : dateLabel(b.date)}
                      </p>
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold">{b.name}</p>
                      <p className="text-base text-white/60">
                        {b.service}
                        {b.home && " · home visit"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => accept(b.id)}
                    disabled={busyId === b.id}
                    style={slant}
                    className="bg-[#fdb515] px-10 py-4 text-sm font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:opacity-40"
                  >
                    {busyId === b.id ? "Accepting..." : "Accept"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-5 flex items-center gap-3 text-2xl font-bold italic" style={serif}>
            Accepted today
            <span className="bg-white/20 px-3 py-0.5 text-sm font-extrabold not-italic">
              {acceptedToday.length}
            </span>
          </h2>
          {acceptedToday.length === 0 ? (
            <p className="border border-dashed border-white/20 bg-white/5 p-8 text-center text-sm text-white/40">
              Nothing accepted yet today.
            </p>
          ) : (
            <ul className="space-y-3">
              {acceptedToday.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 bg-white/5 p-4">
                  <div>
                    <p className="font-extrabold">
                      {timeLabel(b.time)} · {b.name}
                    </p>
                    <p className="text-sm text-white/50">{b.service}</p>
                  </div>
                  <span className="flex items-center gap-1 bg-green-500/15 px-3 py-1 text-xs font-extrabold text-green-400">
                    <Check className="h-3 w-3" aria-hidden />
                    Accepted
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 flex items-center gap-3 border-l-4 border-[#fdb515] bg-white px-6 py-4 text-sm font-bold text-black shadow-lg"
        >
          <Check className="h-4 w-4" aria-hidden />
          {toast}
        </div>
      )}
    </main>
  );
};

export default ShopPage;