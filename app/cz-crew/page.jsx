"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearTokens, errorText, getTokens } from "@/app/lib/api";
import {
  Camera,
  Check,
  Clock,
  Download,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  User,
  Wallet,
} from "lucide-react";

/* ================================================================== */
/*  1. CONFIG                                                          */
/* ================================================================== */

const ATTENDANCE_URL = "/api/auth/attendance/today/";
const CLOCK_URL = "/api/auth/attendance";
const GALLERY_URL = "/api/gallery/mine/";
const PROFILE_URL = "/api/barbers/me/";
const JOBS_URL = "/api/barbers/me/jobs/";

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const inputClass =
  "w-full border border-white/15 bg-[#1c1c1e] px-4 py-3 text-sm text-white outline-none transition [color-scheme:dark] placeholder:text-white/35 focus:border-[#fdb515] focus:ring-1 focus:ring-[#fdb515]";
const labelClass = "mb-2 block text-[11px] font-extrabold uppercase tracking-[0.15em] text-white/60";
const btnClass =
  "bg-[#fdb515] px-8 py-3 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40";
const smallBtn =
  "bg-[#fdb515] px-3 py-1.5 text-xs font-extrabold text-black transition hover:bg-white disabled:opacity-40";
const ghostBtn =
  "border border-white/20 bg-transparent px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-white hover:text-black";
const thClass = "px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.12em]";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "earnings", label: "Earnings", icon: Wallet },
  { id: "gallery", label: "Gallery", icon: ImagePlus },
  { id: "profile", label: "Profile", icon: User },
];

const GALLERY_STATUS = {
  pending: { label: "Waiting for approval", cls: "bg-amber-400/15 text-amber-300" },
  approved: { label: "Live on the website", cls: "bg-emerald-400/15 text-emerald-300" },
  rejected: { label: "Not approved", cls: "bg-red-400/15 text-red-300" },
};

const BARBER_PERCENT = 30;
const SHOP_PERCENT = 100 - BARBER_PERCENT;

const paystackFee = (j) => {
  if (j.walkIn) return 0;
  const fee = j.amount * 0.015 + (j.amount >= 2500 ? 100 : 0);
  return Math.min(fee, 2000);
};

const METHODS = ["cash", "transfer", "pos"];
const METHOD_LABEL = { online: "Online", cash: "Cash", transfer: "Transfer", pos: "POS" };
const METHOD_COLOR = { online: "#fdb515", cash: "#34d399", transfer: "#38bdf8", pos: "#c084fc" };

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PAGE_SIZE = 14;

/* ================================================================== */
/*  2. HELPERS                                                         */
/* ================================================================== */

const pad = (n) => String(n).padStart(2, "0");
const money = (n) => `₦${Number(n).toLocaleString("en-NG")}`;
const shortMoney = (n) =>
  n >= 1000000
    ? `₦${(n / 1000000).toFixed(n % 1000000 ? 1 : 0)}M`
    : n >= 1000
    ? `₦${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k`
    : n
    ? `₦${Math.round(n)}`
    : "₦0";

const niceMax = (v, floor = 1000) => {
  if (v <= 0) return floor;
  const power = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / power;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return Math.max(step * power, floor);
};

const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayKey = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return keyOf(d);
};
const dateLabel = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return `${DAY_NAMES[new Date(y, m - 1, d).getDay()]}, ${d} ${MONTHS[m - 1]}`;
};
const timeLabel = (t) => {
  const [h, m] = String(t).split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};
const clockLabel = (iso) =>
  new Date(iso).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });
const durationLabel = (mins) => {
  const m = Math.max(0, Math.floor(mins));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
};
const greeting = (date) => {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};
const initials = (name) =>
  (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const toList = (res) => (Array.isArray(res) ? res : res?.results || []);
const sumOf = (arr, key) => arr.reduce((s, x) => s + x[key], 0);
const pctChange = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);

const getLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 12000 }
    );
  });

const downloadCsv = (filename, rows) => {
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const mapJob = (j) => ({
  id: j.id,
  name: j.customer_name || "Customer",
  service: j.service_name || j.service || "Service",
  amount: Number(j.amount ?? j.service_price) || 0,
  date: j.date,
  time: String(j.time || j.start_time || "00:00").slice(0, 5),
  walkIn: Boolean(j.is_walk_in ?? j.walk_in),
  method: METHODS.includes(j.payment_method) ? j.payment_method : "online",
});

const withShare = (j) => {
  const fee = Math.round(paystackFee(j));
  return { ...j, fee, mine: Math.round(((j.amount - fee) * BARBER_PERCENT) / 100) };
};

/* ================================================================== */
/*  3. SAMPLE DATA (only shown when "Sample data" is ON)               */
/* ================================================================== */

const DEMO_SERVICES = [
  ["Classic Haircut", 5000],
  ["Skin Fade", 6000],
  ["Beard Trim", 3000],
  ["Line-up & Shape-up", 2000],
  ["Hair + Beard", 8000],
  ["Home Service", 15000],
];
const DEMO_PEOPLE = [
  "Tunde Bakare",
  "Emeka Obi",
  "David Adeyemi",
  "Sola Martins",
  "Kelvin Okoro",
  "Ife Balogun",
  "Chidi Nwosu",
  "Femi Johnson",
  "Bayo Adewale",
  "Segun Ojo",
];
const DEMO_SLOTS = ["09:00", "10:30", "11:30", "12:30", "14:00", "15:30", "16:30", "18:00"];

const makeDemoJobs = () => {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const list = [];
  for (let day = 0; day <= 89; day++) {
    const count = 2 + Math.floor(rnd() * 4) + (day < 30 ? 1 : 0);
    const slots = [...DEMO_SLOTS].sort(() => rnd() - 0.5).slice(0, count).sort();
    slots.forEach((time) => {
      const [service, amount] = pick(DEMO_SERVICES);
      const walkIn = rnd() < 0.3;
      list.push({
        id: 7000 + list.length,
        name: pick(DEMO_PEOPLE),
        service,
        amount,
        date: dayKey(-day),
        time,
        walkIn,
        method: walkIn ? pick(METHODS) : "online",
      });
    });
  }
  return list;
};

/* ================================================================== */
/*  4. SMALL UI PIECES                                                 */
/* ================================================================== */

const Title = ({ children, sub, action }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-5">
    <div>
      <h2 className="text-3xl font-bold italic text-white" style={serif}>
        {children}
      </h2>
      {sub && <p className="mt-1 text-sm text-white/55">{sub}</p>}
    </div>
    {action}
  </div>
);

const Panel = ({ title, sub, badge, children, className = "" }) => (
  <section className={`border border-white/10 border-t-2 border-t-[#fdb515] bg-[#262629] p-5 ${className}`}>
    {title && (
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-white">{title}</h3>
          {sub && <p className="mt-0.5 text-xs text-white/50">{sub}</p>}
        </div>
        {badge && (
          <span className="border border-white/15 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white/50">
            {badge}
          </span>
        )}
      </div>
    )}
    {children}
  </section>
);

const Tile = ({ label, value, note, delta, highlight }) => (
  <div
    className={`border border-white/10 border-l-2 border-l-[#fdb515] p-4 ${
      highlight ? "bg-[#fdb515] text-black" : "bg-[#262629]"
    }`}
  >
    <p
      className={`text-[11px] font-bold uppercase tracking-[0.15em] ${highlight ? "text-black/70" : "text-white/50"}`}
    >
      {label}
    </p>
    <p className={`mt-2 text-3xl font-extrabold ${highlight ? "text-black" : "text-white"}`}>{value}</p>
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      {delta != null && (
        <span
          className={`inline-flex items-center gap-1 font-extrabold ${
            highlight ? "text-black" : delta >= 0 ? "text-emerald-400" : "text-red-400"
          }`}
        >
          {delta >= 0 ? (
            <TrendingUp className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" aria-hidden />
          )}
          {Math.abs(delta)}%
        </span>
      )}
      {note && <span className={highlight ? "text-black/70" : "text-white/50"}>{note}</span>}
    </div>
  </div>
);

const Empty = ({ children }) => (
  <p className="border border-dashed border-white/20 bg-[#262629] p-6 text-sm text-white/60">{children}</p>
);

const Chip = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`border px-4 py-2 text-xs font-extrabold capitalize transition ${
      active
        ? "border-[#fdb515] bg-[#fdb515] text-black"
        : "border-white/15 bg-transparent text-white/80 hover:border-white/50 hover:text-white"
    }`}
  >
    {children}
  </button>
);

const MethodBadge = ({ method, walkIn }) => (
  <span
    className="inline-flex items-center gap-2 border border-white/15 px-2.5 py-1 text-xs font-extrabold text-white/80"
    title={walkIn ? "Walk-in" : "Booked online"}
  >
    <span className="h-2 w-2" style={{ background: METHOD_COLOR[method] }} />
    {METHOD_LABEL[method]}
  </span>
);

const BarChart = ({ data, format = shortMoney, floor = 1000 }) => {
  const max = niceMax(Math.max(...data.map((d) => d.total), 0), floor);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => max * p);
  const compact = data.length > 10;

  return (
    <div className="flex gap-3">
      <div className="mt-5 flex h-52 w-12 shrink-0 flex-col-reverse justify-between text-right text-[10px] font-bold leading-none text-white/40">
        {ticks.map((t) => (
          <span key={t}>{format(t)}</span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="relative mt-5 h-52">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden>
            {ticks.map((t) => (
              <span key={t} className="h-px w-full bg-white/10" />
            ))}
          </div>

          <div className={`relative flex h-full items-end ${compact ? "gap-1" : "gap-3"}`}>
            {data.map((d, i) => {
              const isLast = i === data.length - 1;
              const pct = Math.max((d.total / max) * 100, d.total ? 2 : 0);
              return (
                <div key={d.key} className="flex h-full flex-1 items-end" title={d.tip}>
                  <div
                    className={`relative w-full transition-all ${isLast ? "bg-[#fdb515]" : "bg-white/30 hover:bg-white/60"}`}
                    style={{ height: `${pct}%` }}
                  >
                    {!compact && d.total > 0 && (
                      <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold text-white/75">
                        {format(d.total)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`mt-2 flex ${compact ? "gap-1" : "gap-3"}`}>
          {data.map((d) => (
            <span key={d.key} className="flex-1 text-center text-[10px] font-bold text-white/50">
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

const HBars = ({ rows, format = (v) => v }) => {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-bold capitalize text-white">{r.name}</span>
            <span className="shrink-0 text-white/60">
              <span className="font-extrabold text-white">{format(r.value)}</span>
              <span className="ml-2 text-xs">{Math.round((r.value / total) * 100)}%</span>
            </span>
          </div>
          <div className="h-2 w-full bg-white/10">
            <div
              className="h-2 transition-all"
              style={{ width: `${(r.value / max) * 100}%`, background: r.color || "#fdb515" }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
};

/* ================================================================== */
/*  5. NUMBERS                                                         */
/* ================================================================== */

const buildStats = (rawJobs) => {
  const jobs = rawJobs.map(withShare);
  const today = dayKey(0);

  const days = Array.from({ length: 90 }, (_, i) => {
    const key = dayKey(i - 89);
    const [y, m, d] = key.split("-").map(Number);
    const rows = jobs.filter((j) => j.date === key);
    const weekday = DAY_NAMES[new Date(y, m - 1, d).getDay()];
    return {
      key,
      dayNum: d,
      weekday,
      count: rows.length,
      sales: sumOf(rows, "amount"),
      fees: sumOf(rows, "fee"),
      mine: sumOf(rows, "mine"),
      tip: `${weekday} ${d} ${MONTHS[m - 1]}`,
    };
  });

  const between = (from, to) => jobs.filter((j) => j.date >= dayKey(from) && j.date <= dayKey(to));
  const todayRows = between(0, 0);
  const last7 = between(-6, 0);
  const prev7 = between(-13, -7);
  const last30 = between(-29, 0);
  const prev30 = between(-59, -30);

  return {
    jobs,
    today,
    days,
    todayRows,
    mineToday: sumOf(todayRows, "mine"),
    mineYesterday: sumOf(between(-1, -1), "mine"),
    mine7: sumOf(last7, "mine"),
    minePrev7: sumOf(prev7, "mine"),
    mine30: sumOf(last30, "mine"),
    minePrev30: sumOf(prev30, "mine"),
    mineAll: sumOf(jobs, "mine"),
    count7: last7.length,
    avgPerJob: jobs.length ? Math.round(sumOf(jobs, "mine") / jobs.length) : 0,
    customers7: new Set(last7.map((j) => j.name)).size,
  };
};

/* ================================================================== */
/*  6. OVERVIEW                                                        */
/* ================================================================== */

const Overview = ({ name, today, fetchedAt, now, busy, error, onClock, stats, showDemo }) => {
  const signedIn = Boolean(today?.signed_in_at);
  const onShift = Boolean(today?.clocked_in);
  const liveMinutes =
    (today?.worked_minutes || 0) + (onShift ? Math.max(0, Math.floor((now - fetchedAt) / 60000)) : 0);

  const confirmOut = () => {
    if (window.confirm("Clock out now?")) onClock("clock-out");
  };

  const small =
    "px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider transition disabled:opacity-50";

  const chart = stats.days.slice(-7).map((d, i, arr) => ({
    key: d.key,
    total: d.mine,
    tip: `${d.tip}: ${money(d.mine)}`,
    label: i === arr.length - 1 ? "Today" : d.weekday,
  }));

  const serviceMap = new Map();
  stats.jobs
    .filter((j) => j.date >= dayKey(-29))
    .forEach((j) => serviceMap.set(j.service, (serviceMap.get(j.service) || 0) + j.mine));
  const topServices = [...serviceMap.entries()]
    .map(([n, value]) => ({ name: n, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const todayList = [...stats.todayRows].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <div>
      <Title
        sub={`${now.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })} · ${
          showDemo ? "Sample data" : "Live data"
        }`}
      >
        {greeting(now)}, <span className="text-[#fdb515]">{name}</span>
      </Title>

      <section className="flex flex-wrap items-center justify-between gap-3 border border-white/10 border-l-2 border-l-[#fdb515] bg-[#262629] px-4 py-3">
        <div className="flex items-center gap-3">
          <Clock className="h-4 w-4 shrink-0 text-[#fdb515]" aria-hidden />
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/50">Today</p>
            <p className="text-sm font-bold">
              {!today
                ? "Checking..."
                : signedIn
                ? `${clockLabel(today.signed_in_at)} - ${
                    onShift ? "now" : today.signed_out_at ? clockLabel(today.signed_out_at) : "-"
                  }`
                : "Not clocked in"}
              {signedIn && (
                <span className="ml-2 text-xs font-semibold text-white/50">{durationLabel(liveMinutes)}</span>
              )}
            </p>
          </div>
        </div>

        {today &&
          (onShift ? (
            <button
              type="button"
              onClick={confirmOut}
              disabled={busy}
              className={`${small} border border-white/25 text-white hover:bg-white hover:text-black`}
            >
              {busy ? "Please wait..." : "Clock out"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onClock("clock-in")}
              disabled={busy}
              className={`${small} ${
                signedIn
                  ? "border border-white/25 text-white hover:bg-white hover:text-black"
                  : "bg-[#fdb515] text-black hover:bg-white"
              }`}
            >
              {busy ? "Please wait..." : signedIn ? "Clock in again" : "Clock in"}
            </button>
          ))}
      </section>

      {error && (
        <p role="alert" className="mt-3 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-300">
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile
          label="You earned today"
          value={money(stats.mineToday)}
          delta={pctChange(stats.mineToday, stats.mineYesterday)}
          note="vs yesterday"
          highlight
        />
        <Tile
          label="Last 7 days"
          value={money(stats.mine7)}
          delta={pctChange(stats.mine7, stats.minePrev7)}
          note="vs previous 7"
        />
        <Tile
          label="Last 30 days"
          value={money(stats.mine30)}
          delta={pctChange(stats.mine30, stats.minePrev30)}
          note="vs previous 30"
        />
        <Tile label="All time" value={money(stats.mineAll)} note={`${stats.jobs.length} jobs`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel
          title="Your earnings, last 7 days"
          sub={`Your ${BARBER_PERCENT}% share of every job`}
          badge="7 days"
          className="xl:col-span-2"
        >
          <BarChart data={chart} />
        </Panel>

        <Panel title="How you get paid" sub="Plain and simple">
          <ol className="space-y-3 text-sm">
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-[#fdb515] text-xs font-extrabold text-black">
                1
              </span>
              <span className="text-white/75">The customer pays for the service.</span>
            </li>
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-[#fdb515] text-xs font-extrabold text-black">
                2
              </span>
              <span className="text-white/75">Paystack takes its small fee on online payments. Walk-ins have none.</span>
            </li>
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center bg-[#fdb515] text-xs font-extrabold text-black">
                3
              </span>
              <span className="text-white/75">
                What is left is shared: <b className="text-[#fdb515]">{BARBER_PERCENT}% to you</b>,{" "}
                {SHOP_PERCENT}% to the shop.
              </span>
            </li>
          </ol>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel
          title="Today's jobs"
          sub={`${todayList.length} job${todayList.length === 1 ? "" : "s"} · you made ${money(stats.mineToday)}`}
          className="xl:col-span-2"
        >
          {todayList.length === 0 ? (
            <p className="text-sm text-white/60">No jobs recorded for you today yet.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {todayList.map((j) => (
                <li key={j.id} className="flex items-center gap-4 py-3">
                  <span className="w-20 shrink-0 text-sm font-extrabold text-[#fdb515]">{timeLabel(j.time)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-white">{j.name}</span>
                    <span className="block truncate text-xs text-white/50">
                      {j.service} · {money(j.amount)}
                    </span>
                  </span>
                  <MethodBadge method={j.method} walkIn={j.walkIn} />
                  <span className="w-20 shrink-0 text-right text-sm font-extrabold text-white">{money(j.mine)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="grid content-start gap-4">
          <Tile label="Jobs, last 7 days" value={stats.count7} note={`${stats.customers7} customers`} />
          <Tile label="Average per job" value={money(stats.avgPerJob)} note="Your share" />
        </div>
      </div>

      <Panel title="What earns you the most" sub="Your share by service" badge="30 days" className="mt-6">
        {topServices.length === 0 ? (
          <p className="text-sm text-white/60">Nothing to show yet.</p>
        ) : (
          <HBars rows={topServices} format={shortMoney} />
        )}
      </Panel>

      <p className="mt-4 text-xs text-white/40">
        Bookings are accepted on the shop tablet. Your earnings appear here once the owner has recorded the job
        against your name.
      </p>
    </div>
  );
};

/* ================================================================== */
/*  7. EARNINGS                                                        */
/* ================================================================== */

const Earnings = ({ stats, showDemo }) => {
  const [period, setPeriod] = useState(30);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const from = dayKey(-(period - 1));
  const rows = stats.jobs.filter((j) => j.date >= from && j.date <= stats.today);
  const sales = sumOf(rows, "amount");
  const fees = sumOf(rows, "fee");
  const mine = sumOf(rows, "mine");

  const chart = stats.days.slice(-period).map((d, i, arr) => ({
    key: d.key,
    total: d.mine,
    tip: `${d.tip}: ${money(d.mine)}`,
    label: period === 7 ? (i === arr.length - 1 ? "Today" : d.weekday) : i % 5 === 4 ? d.dayNum : "",
  }));

  const dayRows = stats.days
    .slice(-period)
    .filter((d) => d.count > 0)
    .reverse();

  const methodRows = ["online", ...METHODS]
    .map((m) => ({
      name: METHOD_LABEL[m],
      value: sumOf(
        rows.filter((j) => j.method === m),
        "mine"
      ),
      color: METHOD_COLOR[m],
    }))
    .filter((r) => r.value > 0);

  const exportCsv = () =>
    downloadCsv("my-earnings.csv", [
      ["Date", "Time", "Customer", "Service", "Payment", "Sale", "Paystack fee", "Your share"],
      ...rows
        .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`))
        .map((j) => [j.date, j.time, j.name, j.service, METHOD_LABEL[j.method], j.amount, j.fee, j.mine]),
    ]);

  return (
    <div>
      <Title
        sub={`${showDemo ? "Sample data" : "Live data"} · Paystack fee off first, then ${BARBER_PERCENT}% to you`}
        action={
          <div className="flex flex-wrap gap-1">
            {[7, 30, 90].map((n) => (
              <Chip
                key={n}
                active={period === n}
                onClick={() => {
                  setPeriod(n);
                  setLimit(PAGE_SIZE);
                }}
              >
                {n} days
              </Chip>
            ))}
          </div>
        }
      >
        My earnings
      </Title>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Your share" value={money(mine)} note={`${BARBER_PERCENT}% of what is left`} highlight />
        <Tile label="Total sales" value={money(sales)} note={`${rows.length} jobs`} />
        <Tile label="Paystack fees" value={money(fees)} note="Taken off first" />
        <Tile label="Shop share" value={money(sales - fees - mine)} note={`${SHOP_PERCENT}% stays with the shop`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Earnings trend" sub={`${money(mine)} in the last ${period} days`} badge={`${period} days`} className="xl:col-span-2">
          <BarChart data={chart} />
        </Panel>

        <Panel title="How customers paid" sub="Your share by payment method" badge={`${period} days`}>
          {methodRows.length === 0 ? (
            <p className="text-sm text-white/60">No jobs in this period.</p>
          ) : (
            <HBars rows={methodRows} format={shortMoney} />
          )}
        </Panel>
      </div>

      <div className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-extrabold">Day by day</h3>
          <button type="button" onClick={exportCsv} className={`${ghostBtn} inline-flex items-center gap-2 px-4 py-2.5`}>
            <Download className="h-4 w-4" aria-hidden /> Export CSV
          </button>
        </div>

        {dayRows.length === 0 ? (
          <Empty>
            {showDemo
              ? "No jobs in this period."
              : "No earnings yet. Jobs recorded against your name will appear here. Turn on Sample data to preview this page."}
          </Empty>
        ) : (
          <>
            <div className="overflow-x-auto border border-white/10 bg-[#262629]">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-[#131315] text-white/70">
                  <tr>
                    <th className={thClass}>Day</th>
                    <th className={thClass}>Jobs</th>
                    <th className={thClass}>Sales</th>
                    <th className={thClass}>Paystack fee</th>
                    <th className={`${thClass} text-[#fdb515]`}>Your {BARBER_PERCENT}%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {dayRows.slice(0, limit).map((d) => (
                    <tr key={d.key} className="hover:bg-white/5">
                      <td className="px-4 py-3 font-extrabold text-white">{dateLabel(d.key)}</td>
                      <td className="px-4 py-3 text-white/70">{d.count}</td>
                      <td className="px-4 py-3 text-white/70">{money(d.sales)}</td>
                      <td className="px-4 py-3 text-white/70">{money(d.fees)}</td>
                      <td className="px-4 py-3 font-extrabold text-[#fdb515]">{money(d.mine)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-white/60">
              <span>
                Showing {Math.min(limit, dayRows.length)} of {dayRows.length} days
              </span>
              {limit < dayRows.length && (
                <button type="button" className={smallBtn} onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                  Show more
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* ================================================================== */
/*  8. GALLERY                                                         */
/* ================================================================== */

const Gallery = ({ items, setItems, notify }) => {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const send = async () => {
    if (!file || !title.trim()) return;
    setSending(true);
    try {
      const form = new FormData();
      form.append("title", title.trim());
      form.append("image", file);
      const created = await api(GALLERY_URL, { method: "POST", auth: true, body: form });
      setItems((list) => [created, ...list]);
      setTitle("");
      setFile(null);
      setPreview("");
      setFileKey((k) => k + 1);
      notify("Sent to the owner for approval.");
    } catch (err) {
      notify(errorText(err));
    } finally {
      setSending(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    try {
      await api(`${GALLERY_URL}${item.id}/`, { method: "DELETE", auth: true });
      setItems((list) => list.filter((x) => x.id !== item.id));
      notify("Picture deleted.");
    } catch (err) {
      notify(errorText(err));
    }
  };

  return (
    <div>
      <Title sub="Pictures you add go to the owner first. They show on the website after he approves them.">
        Gallery
      </Title>

      <section className="border border-white/10 border-t-2 border-t-[#fdb515] bg-[#262629] p-5">
        <h3 className="text-base font-extrabold">Add a picture</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="g-title" className={labelClass}>
              Title
            </label>
            <input
              id="g-title"
              value={title}
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Low taper fade"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="g-file" className={labelClass}>
              Picture (under 5MB)
            </label>
            <input
              key={fileKey}
              id="g-file"
              type="file"
              accept="image/*"
              onChange={pick}
              className="block w-full text-sm text-white/70 file:mr-4 file:border-0 file:bg-[#fdb515] file:px-5 file:py-3 file:text-xs file:font-extrabold file:text-black"
            />
          </div>
        </div>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Preview" className="mt-4 h-40 w-40 border border-white/15 object-cover" />
        )}
        <button
          type="button"
          onClick={send}
          disabled={!file || !title.trim() || sending}
          style={slant}
          className={`${btnClass} mt-5 inline-flex items-center gap-2`}
        >
          <Upload className="h-4 w-4" aria-hidden />
          {sending ? "Sending..." : "Send for approval"}
        </button>
      </section>

      <h3 className="mb-4 mt-8 text-base font-extrabold">Your pictures ({items.length})</h3>
      {items.length === 0 ? (
        <p className="border border-dashed border-white/20 bg-[#262629] p-6 text-sm text-white/60">
          You have not added any pictures yet.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => {
            const status = GALLERY_STATUS[item.status] || GALLERY_STATUS.pending;
            return (
              <li key={item.id} className="border border-white/10 bg-[#262629]">
                <div className="relative aspect-[4/3] bg-[#131315]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt={item.title} className="h-full w-full object-cover" />
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <span className="min-w-0">
                    <span className="block truncate font-extrabold">{item.title}</span>
                    <span className={`mt-1 inline-block px-2 py-1 text-[11px] font-extrabold ${status.cls}`}>
                      {status.label}
                    </span>
                  </span>
                  {item.status !== "approved" && (
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      aria-label={`Delete ${item.title}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/15 text-red-300 transition hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

/* ================================================================== */
/*  9. PROFILE                                                         */
/* ================================================================== */

const Profile = ({ notify }) => {
  const [profile, setProfile] = useState(null);
  const [bio, setBio] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api(PROFILE_URL, { auth: true })
      .then((p) => {
        setProfile(p);
        setBio(p.bio || "");
      })
      .catch((err) => notify(errorText(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview]
  );

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const dirty = profile && (bio !== (profile.bio || "") || file);

  const save = async () => {
    setSaving(true);
    try {
      const form = new FormData();
      form.append("bio", bio.trim());
      if (file) form.append("photo", file);
      const updated = await api(PROFILE_URL, { method: "PATCH", auth: true, body: form });
      setProfile(updated);
      setBio(updated.bio || "");
      setFile(null);
      setPreview("");
      notify("Profile saved.");
    } catch (err) {
      notify(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div>
        <Title>Profile</Title>
        <div className="animate-pulse space-y-3 border border-white/10 bg-[#262629] p-6">
          <div className="h-24 w-24 bg-white/10" />
          <div className="h-4 w-1/3 bg-white/10" />
        </div>
      </div>
    );
  }

  const name = `${profile.first_name} ${profile.last_name}`.trim();
  const photo = preview || profile.photo;

  return (
    <div>
      <Title sub="Your name, email and phone are set by the owner.">Profile</Title>
      <section className="border border-white/10 border-t-2 border-t-[#fdb515] bg-[#262629] p-6">
        <div className="flex flex-wrap items-center gap-5">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={name} className="h-24 w-24 border border-white/15 object-cover" />
          ) : (
            <span className="flex h-24 w-24 items-center justify-center bg-[#fdb515] text-3xl font-extrabold text-black">
              {initials(name)}
            </span>
          )}
          <div>
            <h3 className="text-2xl font-bold italic" style={serif}>
              {name}
            </h3>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 border border-white/25 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-white hover:text-black">
              <Camera className="h-4 w-4" aria-hidden />
              {photo ? "Change photo" : "Add photo"}
              <input type="file" accept="image/*" onChange={pick} className="sr-only" />
            </label>
          </div>
        </div>

        <dl className="mt-6 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2">
          <div>
            <dt className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/45">Email</dt>
            <dd className="mt-1 text-sm font-bold">{profile.email || "-"}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/45">Phone</dt>
            <dd className="mt-1 text-sm font-bold">{profile.phone || "-"}</dd>
          </div>
        </dl>

        <div className="mt-6">
          <label htmlFor="bio" className={labelClass}>
            About me
          </label>
          <textarea
            id="bio"
            rows={5}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell us about your style and experience"
            className={inputClass}
          />
          <p className="mt-1 text-right text-xs text-white/40">{bio.length}/500</p>
        </div>

        <button type="button" onClick={save} disabled={!dirty || saving} style={slant} className={`${btnClass} mt-4`}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </section>
    </div>
  );
};

/* ================================================================== */
/*  10. THE PAGE                                                       */
/* ================================================================== */

const BarberDashboard = () => {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState("overview");
  const [now, setNow] = useState(null);
  const [today, setToday] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [showDemo, setShowDemo] = useState(false);
  const [toast, setToast] = useState("");

  const ready = now !== null;
  const demoJobs = useMemo(() => (ready ? makeDemoJobs() : []), [ready]);
  const stats = useMemo(() => (ready ? buildStats(showDemo ? demoJobs : jobs) : null), [ready, showDemo, demoJobs, jobs]);

  const logout = () => {
    clearTokens();
    try {
      localStorage.removeItem("user");
    } catch {}
    router.replace("/main-access");
  };

  const loadToday = () =>
    api(ATTENDANCE_URL, { auth: true })
      .then((a) => {
        setToday(a);
        setFetchedAt(new Date());
      })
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

    loadToday();
    api(GALLERY_URL, { auth: true })
      .then((res) => setItems(toList(res)))
      .catch(() => setItems([]));
    api(JOBS_URL, { auth: true })
      .then((res) => setJobs(toList(res).map(mapJob)))
      .catch(() => setJobs([]));

    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const clock = async (kind) => {
    setBusy(true);
    setError("");
    try {
      let coords = {};
      try {
        coords = await getLocation();
      } catch {
        coords = {};
      }
      await api(`${CLOCK_URL}/${kind}/`, { method: "POST", auth: true, body: coords });
      await loadToday();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (!user || !now) return null;

  const name = user.first_name || user.username || "Barber";
  const waiting = items.filter((i) => i.status === "pending").length;

  return (
    <main className="min-h-screen bg-[#1c1c1e] pt-20 text-white lg:flex">
      <aside className="flex flex-col bg-[#131315] lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] lg:w-60 lg:shrink-0">
        <div className="border-b-4 border-[#fdb515] px-6 py-5">
          <p className="text-2xl font-bold italic text-[#fdb515]" style={serif}>
            Comfort Zone
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">Barber · {name}</p>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:gap-0" aria-label="Barber sections">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={`flex shrink-0 items-center gap-3 border-l-2 px-4 py-2.5 text-sm font-bold transition ${
                tab === id
                  ? "border-[#fdb515] bg-white/10 text-white"
                  : "border-transparent text-white/60 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className={`h-4 w-4 ${tab === id ? "text-[#fdb515]" : ""}`} aria-hidden />
              {label}
              {id === "gallery" && waiting > 0 && (
                <span className="ml-auto bg-[#fdb515] px-2 text-xs font-extrabold text-black">{waiting}</span>
              )}
            </button>
          ))}
        </nav>

        <p className="mt-auto hidden border-t border-white/10 px-6 pt-4 text-xs text-white/40 lg:block">
          {showDemo ? "Showing sample data." : "Showing live data."}
        </p>
        <button
          type="button"
          onClick={logout}
          className="hidden items-center gap-3 px-6 py-4 text-left text-sm font-bold text-white/60 transition hover:text-white lg:flex"
        >
          <LogOut className="h-4 w-4" aria-hidden /> Log out
        </button>
      </aside>

      <section className="min-w-0 flex-1 px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-5xl">
          {(tab === "overview" || tab === "earnings") && (
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className={`mb-6 flex w-full items-center justify-between border border-white/10 px-4 py-3 text-left text-xs font-extrabold uppercase tracking-wider transition sm:w-60 ${
                showDemo ? "bg-[#fdb515] text-black" : "bg-[#262629] text-white/60 hover:text-white"
              }`}
            >
              Sample data
              <span>{showDemo ? "On" : "Off"}</span>
            </button>
          )}

          {tab === "overview" && (
            <Overview
              name={name}
              today={today}
              fetchedAt={fetchedAt || now}
              now={now}
              busy={busy}
              error={error}
              onClock={clock}
              stats={stats}
              showDemo={showDemo}
            />
          )}
          {tab === "earnings" && <Earnings stats={stats} showDemo={showDemo} />}
          {tab === "gallery" && <Gallery items={items} setItems={setItems} notify={setToast} />}
          {tab === "profile" && <Profile notify={setToast} />}

          <button
            type="button"
            onClick={logout}
            className="mt-10 inline-flex items-center gap-2 border border-white/20 px-4 py-2 text-xs font-extrabold text-white/80 transition hover:bg-white hover:text-black lg:hidden"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Log out
          </button>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[70] flex max-w-sm items-center gap-3 border border-white/15 border-l-4 border-l-[#fdb515] bg-[#131315] px-5 py-3 text-sm font-bold text-white shadow-lg"
        >
          <Check className="h-4 w-4 shrink-0 text-[#fdb515]" aria-hidden />
          {toast}
        </div>
      )}
    </main>
  );
};

export default BarberDashboard;