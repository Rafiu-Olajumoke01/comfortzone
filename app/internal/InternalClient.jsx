"use client";

import { useEffect, useMemo, useState } from "react";
import { api, clearTokens, errorText, getTokens } from "../lib/api";
import {
  Banknote,
  Briefcase,
  CalendarDays,
  Check,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutDashboard,
  Lock,
  MessageCircle,
  Phone,
  Plus,
  Scissors,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";

/* ================================================================== */
/*  1. CONFIG: class names and constants                               */
/* ================================================================== */

// Palette: charcoal, not pure black.
//   page   #1c1c1e   panels #262629   sidebar #131315   gold #fdb515

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const inputClass =
  "w-full border border-white/15 bg-[#1c1c1e] px-4 py-3 text-sm text-white outline-none transition [color-scheme:dark] placeholder:text-white/35 focus:border-[#fdb515] focus:ring-1 focus:ring-[#fdb515]";
const btnClass =
  "bg-[#fdb515] px-8 py-3 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40";
const smallBtn =
  "bg-[#fdb515] px-3 py-1.5 text-xs font-extrabold text-black transition hover:bg-white disabled:opacity-40";
const ghostBtn =
  "border border-white/20 bg-transparent px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-white hover:text-black";
const dangerBtn =
  "border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-extrabold text-red-300 transition hover:bg-red-600 hover:text-white";
const iconBtn =
  "flex h-8 w-8 items-center justify-center border border-white/15 bg-white/5 text-white transition hover:border-[#fdb515] hover:bg-[#fdb515] hover:text-black";
const labelClass = "mb-2 block text-[11px] font-extrabold uppercase tracking-[0.15em] text-white/60";
const thClass = "px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.12em]";

const NAV_GROUPS = [
  {
    heading: "Main menu",
    items: [
      { id: "financial", label: "Financial", icon: Wallet },
      { id: "overview", label: "Overview", icon: LayoutDashboard },
      { id: "bookings", label: "Bookings", icon: CalendarDays },
      { id: "walkins", label: "Walk-ins", icon: UserPlus },
      { id: "payments", label: "Payments", icon: CreditCard },
    ],
  },
  {
    heading: "People",
    items: [
      { id: "team", label: "Barbers", icon: Users },
      { id: "applications", label: "Applications", icon: Briefcase },
    ],
  },
  {
    heading: "Shop",
    items: [
      { id: "gallery", label: "Gallery", icon: ImagePlus },
      { id: "services", label: "Services", icon: Scissors },
    ],
  },
  {
    heading: "Account",
    items: [{ id: "settings", label: "Settings", icon: Lock }],
  },
];

// Admin never sees "pending": a booking only reaches this page once a barber has confirmed it.
const STATUSES = ["confirmed", "completed", "cancelled"];
const STATUS_CLASS = {
  confirmed: "bg-sky-400/15 text-sky-300",
  completed: "bg-emerald-400/15 text-emerald-300",
  cancelled: "bg-red-400/15 text-red-300",
};

const APP_STATUS = {
  pending: { label: "Pending", cls: "bg-amber-400/15 text-amber-300" },
  approved: { label: "Approved", cls: "bg-emerald-400/15 text-emerald-300" },
  rejected: { label: "Rejected", cls: "bg-red-400/15 text-red-300" },
  more_info: { label: "More info asked", cls: "bg-sky-400/15 text-sky-300" },
};

// How every payment is shared. Change the 30 here and the whole dashboard follows.
const BARBER_PERCENT = 30;
const SHOP_PERCENT = 100 - BARBER_PERCENT;

const JOB_STATUS = {
  pending: { label: "Pending", cls: "bg-amber-400/15 text-amber-300" },
  shortlisted: { label: "Shortlisted", cls: "bg-emerald-400/15 text-emerald-300" },
  rejected: { label: "Rejected", cls: "bg-red-400/15 text-red-300" },
};

const SPECIALTY_LABEL = {
  fade: "Fade",
  kids_haircut: "Kids Haircut",
  beard: "Beard",
  hair_styling: "Hair Styling",
  afro: "Afro",
  other: "Other",
};

const METHODS = ["cash", "transfer", "pos"];
const METHOD_LABEL = { online: "Online", cash: "Cash", transfer: "Transfer", pos: "POS" };
const METHOD_COLOR = { online: "#fdb515", cash: "#34d399", transfer: "#38bdf8", pos: "#c084fc" };

const CATEGORIES = ["Haircuts", "Fades", "Beards", "Line-ups"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PAGE_SIZE = 12;
const POLL_MS = 30000;
const WALKIN_CACHE = "cz_walkins";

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

// Rounds a number up to a clean chart ceiling: 1, 2, 5 or 10 times a power of ten.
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
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};
const appDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const initials = (name) =>
  (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const whatsapp = (phone) => `https://wa.me/234${String(phone || "").replace(/^0/, "")}`;
const firstName = (name) => (name ? name.split(" ")[0] : "Unassigned");
const sum = (arr) => arr.reduce((s, b) => s + b.amount, 0);

// Turns a booking from the API into the shape this page uses.
// The API does not send a payment method yet, so live bookings count as online (Paystack).
const mapBooking = (b) => ({
  id: b.id,
  ref: `CZ-${b.id}`,
  name: b.customer_name,
  phone: b.customer_phone || "",
  service: b.service_name,
  amount: Number(b.service_price) || 0,
  date: b.date,
  time: String(b.start_time).slice(0, 5),
  status: b.status,
  barber: b.barber,
  barberFull: b.barber_name || "",
  paid: Boolean(b.is_paid),
  method: "online",
  walkIn: false,
});

// A walk-in is a customer who came to the shop and paid without booking.
const mapWalkIn = (w) => {
  const d = new Date(w.created_at || Date.now());
  return {
    id: `w-${w.id}`,
    rawId: w.id,
    ref: `WK-${w.id}`,
    name: w.customer_name || "Walk-in customer",
    phone: w.customer_phone || "",
    service: w.service_name,
    amount: Number(w.amount) || 0,
    date: keyOf(d),
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    status: "completed",
    barber: w.barber || null,
    barberFull: w.barber_name || "",
    paid: true,
    method: METHODS.includes(w.payment_method) ? w.payment_method : "cash",
    walkIn: true,
  };
};

const mapService = (s) => ({
  id: s.id,
  name: s.name,
  price: Number(s.price) || 0,
  duration: s.duration_minutes,
  active: s.is_active,
  image: s.image || "",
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
  ["Tunde Bakare", "08031234567"],
  ["Emeka Obi", "08099887766"],
  ["David Adeyemi", "07012345678"],
  ["Sola Martins", "08123450987"],
  ["Kelvin Okoro", "09011223344"],
  ["Ife Balogun", "08077665544"],
  ["Chidi Nwosu", "08055443322"],
  ["Femi Johnson", "08066778899"],
  ["Bayo Adewale", "07033445566"],
  ["Segun Ojo", "08122334455"],
];
const DEMO_SLOTS = ["09:00", "10:30", "11:30", "12:30", "14:00", "15:30", "16:30", "18:00"];

const makeDemoBookings = () => {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const list = [];

  const add = (offset, time, status, walkIn = false) => {
    const [service, amount] = pick(DEMO_SERVICES);
    const [name, phone] = pick(DEMO_PEOPLE);
    const id = 9000 + list.length;
    list.push({
      id,
      ref: `${walkIn ? "WK" : "CZ"}-${id}`,
      name,
      phone,
      service,
      amount,
      date: dayKey(offset),
      time,
      status,
      barber: null,
      barberFull: "",
      paid: true,
      method: walkIn ? pick(METHODS) : "online",
      walkIn,
    });
  };

  ["09:30", "11:00", "13:00", "15:00", "17:00"].forEach((t, i) =>
    add(0, t, ["completed", "completed", "confirmed", "confirmed", "confirmed"][i])
  );
  add(0, "10:15", "completed", true);
  add(0, "12:40", "completed", true);
  [[1, "10:00"], [1, "14:30"], [2, "12:00"], [3, "16:00"], [4, "11:30"]].forEach(([o, t]) =>
    add(o, t, "confirmed")
  );
  for (let day = 1; day <= 60; day++) {
    const count = 1 + Math.floor(rnd() * 3) + (day < 30 ? 1 : 0);
    for (let k = 0; k < count; k++) {
      const walkIn = rnd() < 0.25;
      add(-day, pick(DEMO_SLOTS), walkIn ? "completed" : rnd() < 0.08 ? "cancelled" : "completed", walkIn);
    }
  }
  return list;
};

const seedStyles = () => [
  { id: 1, title: "Low taper fade", category: "Fades", image: "", live: true },
  { id: 2, title: "Clean beard shape", category: "Beards", image: "", live: true },
  { id: 3, title: "Sharp line-up", category: "Line-ups", image: "", live: false },
];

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

const Panel = ({ title, sub, badge, action, children, className = "" }) => (
  <section className={`border border-white/10 border-t-2 border-t-[#fdb515] bg-[#262629] p-5 ${className}`}>
    {title && (
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-white">{title}</h3>
          {sub && <p className="mt-0.5 text-xs text-white/50">{sub}</p>}
        </div>
        {action ||
          (badge && (
            <span className="border border-white/15 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white/50">
              {badge}
            </span>
          ))}
      </div>
    )}
    {children}
  </section>
);

const Tile = ({ label, value, note, delta }) => (
  <div className="border border-white/10 border-l-2 border-l-[#fdb515] bg-[#262629] p-4">
    <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/50">{label}</p>
    <p className="mt-2 text-3xl font-extrabold text-white">{value}</p>
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      {delta != null && (
        <span
          className={`inline-flex items-center gap-1 font-extrabold ${delta >= 0 ? "text-emerald-400" : "text-red-400"}`}
        >
          {delta >= 0 ? (
            <TrendingUp className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" aria-hidden />
          )}
          {Math.abs(delta)}%
        </span>
      )}
      {note && <span className="text-white/50">{note}</span>}
    </div>
  </div>
);

const Badge = ({ status }) => (
  <span className={`inline-block px-3 py-1 text-xs font-extrabold capitalize ${STATUS_CLASS[status] || ""}`}>
    {status}
  </span>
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

const SearchBox = ({ value, onChange, placeholder }) => (
  <div className="relative min-w-[220px] flex-1">
    <Search
      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
      aria-hidden
    />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={`${inputClass} pl-10`}
    />
  </div>
);

// A "Label: value" pair.
const Field = ({ label, children }) => (
  <div>
    <dt className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/45">{label}</dt>
    <dd className="mt-1 text-sm font-bold text-white">{children || "-"}</dd>
  </div>
);

const SectionLabel = ({ children }) => (
  <p className="mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/60">
    <span className="h-3 w-1 bg-[#fdb515]" />
    {children}
  </p>
);

// Vertical bar chart with grid lines and a value scale.
// data = [{ key, total, label, tip }]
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

// Horizontal bars. rows = [{ name, value, color? }]
const HBars = ({ rows, format = (v) => v, showShare = true }) => {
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
              {showShare && <span className="ml-2 text-xs">{Math.round((r.value / total) * 100)}%</span>}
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
/*  5. THE PAGE                                                        */
/* ================================================================== */

const emptyWalkIn = { name: "", phone: "", service: "", custom: "", amount: "", method: "cash", barber: "" };

const AdminPage = () => {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("financial"); // financial statement is the landing page
  const [bookings, setBookings] = useState([]);
  const [walkIns, setWalkIns] = useState([]);
  const [showDemo, setShowDemo] = useState(false);
  const [finDays, setFinDays] = useState(30);
  const [styles, setStyles] = useState([]);
  const [services, setServices] = useState([]);
  const [servicesDirty, setServicesDirty] = useState(false);
  const [toast, setToast] = useState("");
  const [confirm, setConfirm] = useState(null);

  // the logged-in owner, and the change-password form
  const [me, setMe] = useState(null);
  const [pwForm, setPwForm] = useState({ old: "", next: "", again: "" });
  const [pwShow, setPwShow] = useState(false);
  const [pwError, setPwError] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  // gallery (pictures from barbers waiting for approval, and live ones)
  const [gallery, setGallery] = useState([]);
  const [galleryFilter, setGalleryFilter] = useState("pending");
  const [galleryDraft, setGalleryDraft] = useState({ title: "", file: null });
  const [galleryKey, setGalleryKey] = useState(0);
  const [savingGallery, setSavingGallery] = useState(false);

  // barbers
  const [team, setTeam] = useState([]);
  const [showBarberForm, setShowBarberForm] = useState(false);
  const [savingBarber, setSavingBarber] = useState(false);
  const [barberForm, setBarberForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    password: "",
  });

  // applications
  const [applications, setApplications] = useState([]);
  const [jobApps, setJobApps] = useState([]);
  const [appFilter, setAppFilter] = useState("all");
  const [openApp, setOpenApp] = useState(null);
  const [appNote, setAppNote] = useState("");
  const [approveForm, setApproveForm] = useState({ email: "", password: "" });
  const [approving, setApproving] = useState(false);

  // bookings view
  const [query, setQuery] = useState("");
  const [range, setRange] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);

  // walk-ins view
  const [walkForm, setWalkForm] = useState(emptyWalkIn);
  const [savingWalk, setSavingWalk] = useState(false);
  const [walkQuery, setWalkQuery] = useState("");

  // payments view
  const [payQuery, setPayQuery] = useState("");
  const [payFilter, setPayFilter] = useState("all");

  // styles + services forms
  const [styleFilter, setStyleFilter] = useState("All");
  const [draft, setDraft] = useState({ title: "", category: CATEGORIES[0], image: "" });
  const [newSvc, setNewSvc] = useState({ name: "", price: "", duration: "30", image: null });

  const demoBookings = useMemo(() => makeDemoBookings(), []);

  // Everything the admin sees. "pending" bookings (a barber has not confirmed yet) are left out,
  // so a booking appears here as soon as its barber confirms it.
  const data = useMemo(() => {
    const base = [...(showDemo ? demoBookings : bookings), ...walkIns.map(mapWalkIn)];
    return base.filter((b) => b.status !== "pending");
  }, [showDemo, demoBookings, bookings, walkIns]);

  /* ----------------------------- load data ----------------------------- */

  useEffect(() => {
    let user = null;
    try {
      user = JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      user = null;
    }
    if (!getTokens() || !user || user.role !== "admin") {
      clearTokens();
      window.location.href = "/main-access?next=/internal";
      return;
    }
    setMe(user);

    const loadBookings = (first) =>
      api("/api/bookings/", { auth: true })
        .then((list) => {
          const mapped = list.map(mapBooking);
          setBookings(mapped);
        })
        .catch((err) => {
          if (err?.status === 401) {
            clearTokens();
            window.location.href = "/main-access?next=/internal";
          } else if (first) {
            setToast(errorText(err));
          }
        });

    loadBookings(true).finally(() => setReady(true));

    // Walk-ins: use the API when it exists, otherwise fall back to what is saved on this device.
    api("/api/walk-ins/", { auth: true })
      .then((list) => setWalkIns(list))
      .catch(() => {
        try {
          setWalkIns(JSON.parse(localStorage.getItem(WALKIN_CACHE) || "[]"));
        } catch {
          setWalkIns([]);
        }
      });

    api("/api/barbers/admin/team/", { auth: true })
      .then((list) => setTeam(list))
      .catch((err) => setToast(errorText(err)));
    api("/api/barbers/admin/applications/", { auth: true })
      .then((list) => setApplications(list))
      .catch((err) => setToast(errorText(err)));
    api("/api/barbers/admin/jobs/", { auth: true })
      .then((list) => setJobApps(Array.isArray(list) ? list : list.results || []))
      .catch(() => setJobApps([]));
    api("/api/services/admin/", { auth: true })
      .then((list) => setServices(list.map(mapService)))
      .catch((err) => setToast(errorText(err)));
    api("/api/gallery/admin/", { auth: true })
      .then((list) => setGallery(Array.isArray(list) ? list : list.results || []))
      .catch((err) => setToast(errorText(err)));
    setStyles(seedStyles());

    // Keep bookings flowing in as barbers confirm them.
    const timer = setInterval(() => loadBookings(false), POLL_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(WALKIN_CACHE, JSON.stringify(walkIns));
    } catch {
      /* storage can be blocked, ignore */
    }
  }, [walkIns]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setConfirm(null);
        setOpenApp(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Clear the login fields whenever a different application is opened.
  useEffect(() => {
    setApproveForm({ email: "", password: "" });
  }, [openApp?.id]);

  /* ----------------------------- numbers ----------------------------- */

  const stats = useMemo(() => {
    const today = dayKey(0);
    const d30 = dayKey(-29);
    const d60 = dayKey(-59);

    const live = data.filter((b) => b.status !== "cancelled" && b.paid);
    const last30 = live.filter((b) => b.date >= d30 && b.date <= today);
    const prev30 = live.filter((b) => b.date >= d60 && b.date < d30);

    // One entry per day for the last 90 days. Charts slice what they need.
    const days = Array.from({ length: 90 }, (_, i) => {
      const key = dayKey(i - 89);
      const [y, m, d] = key.split("-").map(Number);
      const dayRows = live.filter((b) => b.date === key);
      const weekday = DAY_NAMES[new Date(y, m - 1, d).getDay()];
      return {
        key,
        dayNum: d,
        weekday,
        total: sum(dayRows),
        count: data.filter((b) => b.date === key && b.status !== "cancelled").length,
        tip: `${weekday} ${d} ${MONTHS[m - 1]}`,
      };
    });

    const customers = new Set(
      data.filter((b) => b.status !== "cancelled").map((b) => b.phone || b.name)
    ).size;

    // Per-barber figures. The list comes from the real team, so a newly approved
    // barber shows up straight away (with zeros) and no made-up names ever appear.
    const barbers = team
      .map((t) => {
        const rows = data.filter((b) => b.barberFull === t.name && b.status !== "cancelled");
        return {
          name: t.name,
          customers: new Set(rows.map((b) => b.phone || b.name)).size,
          done: rows.filter((b) => b.status === "completed").length,
        };
      })
      .sort((a, b) => b.done - a.done);

    return {
      today,
      live,
      days,
      customers,
      barbers,
      revenue30: sum(last30),
      delta: sum(prev30) ? Math.round(((sum(last30) - sum(prev30)) / sum(prev30)) * 100) : null,
      allTimeValue: sum(live),
      upcomingCount: data.filter((b) => !b.walkIn && b.date > today && b.status !== "cancelled").length,
    };
  }, [data, team]);

  if (!ready) {
    return (
      <main className="min-h-screen bg-[#1c1c1e] px-6 pt-32">
        <div className="mx-auto max-w-5xl animate-pulse space-y-4">
          <div className="h-10 w-72 bg-white/10" />
          <div className="grid gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 bg-white/10" />
            ))}
          </div>
          <div className="h-64 bg-white/10" />
        </div>
      </main>
    );
  }

  const { today } = stats;
  const bookedData = data.filter((b) => !b.walkIn);
  const walkData = data.filter((b) => b.walkIn);

  const todays = bookedData
    .filter((b) => b.date === today && b.status !== "cancelled")
    .sort((a, b) => a.time.localeCompare(b.time));
  const walkToday = walkData.filter((b) => b.date === today);
  const upcoming = bookedData
    .filter((b) => b.date > today && b.status !== "cancelled")
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
    .slice(0, 5);
  const pendingApps = applications.filter((a) => a.status === "pending").length;
  const signedIn = team.filter((t) => t.clocked_in).length;

  // Customers per day (overview chart): bookings plus walk-ins.
  const countChart = stats.days.slice(-7).map((d, i, arr) => ({
    key: d.key,
    total: d.count,
    tip: `${d.tip}: ${d.count} customers`,
    label: i === arr.length - 1 ? "Today" : d.weekday,
  }));

  // Financial tab figures for the chosen range.
  const finFrom = dayKey(-(finDays - 1));
  const finPrevFrom = dayKey(-(finDays * 2 - 1));
  const finRows = stats.live.filter((b) => b.date >= finFrom && b.date <= today);
  const finPrev = stats.live.filter((b) => b.date >= finPrevFrom && b.date < finFrom);
  const finTotal = sum(finRows);
  const finOnline = sum(finRows.filter((b) => !b.walkIn));
  const finWalk = sum(finRows.filter((b) => b.walkIn));
  const finWalkCount = finRows.filter((b) => b.walkIn).length;
  const finBarberShare = Math.round((finTotal * BARBER_PERCENT) / 100);
  const finShopShare = finTotal - finBarberShare;

  // Money per barber for the period (online bookings and walk-ins together).
  const barberEarnings = (() => {
    const map = new Map();
    finRows.forEach((b) => {
      const key = b.barberFull || "No barber assigned";
      const row = map.get(key) || { name: key, sales: 0, count: 0 };
      row.sales += b.amount;
      row.count += 1;
      map.set(key, row);
    });
    return [...map.values()]
      .map((r) => ({ ...r, barber: Math.round((r.sales * BARBER_PERCENT) / 100) }))
      .map((r) => ({ ...r, shop: r.sales - r.barber }))
      .sort((a, b) => b.sales - a.sales);
  })();
  const finDelta = sum(finPrev) ? Math.round(((finTotal - sum(finPrev)) / sum(finPrev)) * 100) : null;
  const finExpenses = showDemo ? Math.round(finTotal * 0.27) : null;

  const finChart = stats.days.slice(-finDays).map((d, i, arr) => ({
    key: d.key,
    total: d.total,
    tip: `${d.tip}: ${money(d.total)}`,
    label: finDays === 7 ? (i === arr.length - 1 ? "Today" : d.weekday) : i % 5 === 4 ? d.dayNum : "",
  }));

  const serviceMap = new Map();
  finRows.forEach((b) => serviceMap.set(b.service, (serviceMap.get(b.service) || 0) + b.amount));
  const finServices = [...serviceMap.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const finMethods = ["online", ...METHODS]
    .map((m) => ({
      name: METHOD_LABEL[m],
      value: sum(finRows.filter((b) => b.method === m)),
      color: METHOD_COLOR[m],
    }))
    .filter((r) => r.value > 0);

  /* ----------------------------- actions ----------------------------- */

  const notify = (text) => setToast(text);

  // Admin can only view bookings and contact the customer. Barbers confirm and complete them.
  const bookingActions = (b) =>
    b.phone ? (
      <div className="flex items-center gap-2">
        <a href={whatsapp(b.phone)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${b.name}`} className={iconBtn}>
          <MessageCircle className="h-4 w-4" aria-hidden />
        </a>
        <a href={`tel:${b.phone}`} aria-label={`Call ${b.name}`} className={iconBtn}>
          <Phone className="h-4 w-4" aria-hidden />
        </a>
      </div>
    ) : (
      <span className="text-xs text-white/40">No phone</span>
    );

  const changePassword = async () => {
    setPwError("");
    if (pwForm.next.length < 8) {
      setPwError("The new password must be at least 8 characters.");
      return;
    }
    if (pwForm.next !== pwForm.again) {
      setPwError("The two new passwords do not match.");
      return;
    }
    if (pwForm.next === pwForm.old) {
      setPwError("Choose a password that is different from the current one.");
      return;
    }
    setSavingPw(true);
    try {
      await api("/api/auth/change-password/", {
        method: "POST",
        auth: true,
        body: { old_password: pwForm.old, new_password: pwForm.next },
      });
      setPwForm({ old: "", next: "", again: "" });
      notify("Password changed. Use the new one next time you log in.");
    } catch (err) {
      setPwError(errorText(err));
    } finally {
      setSavingPw(false);
    }
  };

  const reviewGallery = async (id, status) => {
    try {
      const updated = await api(`/api/gallery/admin/${id}/`, {
        method: "PATCH",
        auth: true,
        body: { status },
      });
      setGallery((list) => list.map((g) => (g.id === id ? updated : g)));
      notify(status === "approved" ? "Picture is now live on the website." : "Picture not approved.");
    } catch (err) {
      notify(errorText(err));
    }
  };

  const askDeleteGallery = (g) =>
    setConfirm({
      title: `Delete "${g.title}"?`,
      body: "This removes the picture from the website and from this list. It cannot be undone.",
      label: "Delete picture",
      run: async () => {
        try {
          await api(`/api/gallery/admin/${g.id}/`, { method: "DELETE", auth: true });
          setGallery((list) => list.filter((x) => x.id !== g.id));
          notify("Picture deleted.");
        } catch (err) {
          notify(errorText(err));
        }
      },
    });

  const addGallery = async () => {
    if (!galleryDraft.file || !galleryDraft.title.trim()) return;
    setSavingGallery(true);
    try {
      const form = new FormData();
      form.append("title", galleryDraft.title.trim());
      form.append("image", galleryDraft.file);
      const created = await api("/api/gallery/admin/", { method: "POST", auth: true, body: form });
      setGallery((list) => [created, ...list]);
      setGalleryDraft({ title: "", file: null });
      setGalleryKey((k) => k + 1);
      notify("Picture added to the website.");
    } catch (err) {
      notify(errorText(err));
    } finally {
      setSavingGallery(false);
    }
  };

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    if (file) setDraft((d) => ({ ...d, image: URL.createObjectURL(file) }));
  };

  const addStyle = () => {
    if (!draft.title.trim() || !draft.image) return;
    setStyles((list) => [{ id: Date.now(), ...draft, title: draft.title.trim(), live: true }, ...list]);
    setDraft({ title: "", category: CATEGORIES[0], image: "" });
    notify("Style added.");
  };

  const toggleStyle = (id) =>
    setStyles((list) => list.map((s) => (s.id === id ? { ...s, live: !s.live } : s)));

  const askDeleteStyle = (s) =>
    setConfirm({
      title: `Delete "${s.title}"?`,
      body: "This removes the style from your list.",
      label: "Delete style",
      run: () => {
        setStyles((list) => list.filter((x) => x.id !== s.id));
        notify("Style deleted.");
      },
    });

  const editService = (id, field, value) => {
    setServices((list) =>
      list.map((s) => (s.id === id ? { ...s, [field]: Math.max(0, Number(value) || 0) } : s))
    );
    setServicesDirty(true);
  };

  const toggleService = (id) => {
    setServices((list) => list.map((s) => (s.id === id ? { ...s, active: !s.active } : s)));
    setServicesDirty(true);
  };

  const uploadServiceImage = async (id, file) => {
    if (!file) return;
    try {
      const form = new FormData();
      form.append("image", file);
      const updated = await api(`/api/services/admin/${id}/`, { method: "PATCH", auth: true, body: form });
      setServices((list) => list.map((s) => (s.id === id ? { ...s, image: updated.image || "" } : s)));
      notify("Picture saved.");
    } catch (err) {
      notify(errorText(err));
    }
  };

  const addBarber = async () => {
    const f = barberForm;
    if (!f.first_name.trim() || !f.email.trim() || f.password.length < 8) return;
    setSavingBarber(true);
    try {
      const created = await api("/api/barbers/admin/team/", {
        method: "POST",
        auth: true,
        body: {
          first_name: f.first_name.trim(),
          last_name: f.last_name.trim(),
          email: f.email.trim(),
          phone: f.phone.trim(),
          password: f.password,
        },
      });
      setTeam((list) => [...list, created]);
      setBarberForm({ first_name: "", last_name: "", email: "", phone: "", password: "" });
      setShowBarberForm(false);
      notify("Barber added. They can now log in.");
    } catch (err) {
      notify(errorText(err));
    } finally {
      setSavingBarber(false);
    }
  };

  const reviewApplication = async (id, status) => {
    const app = applications.find((a) => a.id === id) || openApp;
    setApproving(true);
    try {
      // Approving turns the applicant into a real barber: create their login first,
      // and only mark the application approved if that worked.
      let created = null;
      if (status === "approved") {
        const parts = (app.full_name || "").trim().split(/\s+/);
        created = await api("/api/barbers/admin/team/", {
          method: "POST",
          auth: true,
          body: {
            first_name: parts[0] || "",
            last_name: parts.slice(1).join(" "),
            email: approveForm.email.trim(),
            phone: app.phone || "",
            password: approveForm.password,
          },
        });
        setTeam((list) => [...list, created]);
      }

      const updated = await api(`/api/barbers/admin/applications/${id}/`, {
        method: "PATCH",
        auth: true,
        body: { status, admin_note: appNote.trim() },
      });
      setApplications((list) => list.map((a) => (a.id === id ? updated : a)));

      if (created) {
        setOpenApp(null);
        setTab("team");
        notify(`${app.full_name} is now a barber and can log in.`);
      } else {
        setOpenApp(updated);
        notify("Application updated.");
      }
    } catch (err) {
      notify(errorText(err));
    } finally {
      setApproving(false);
    }
  };

  const askDeleteApplication = (a) =>
    setConfirm({
      title: `Delete ${a.full_name}'s application?`,
      body: "This removes the application and all their photos and video for good. This cannot be undone.",
      label: "Delete application",
      run: async () => {
        try {
          await api(`/api/barbers/admin/applications/${a.id}/`, { method: "DELETE", auth: true });
          setApplications((list) => list.filter((x) => x.id !== a.id));
          setOpenApp((cur) => (cur && cur.id === a.id ? null : cur));
          notify("Application deleted.");
        } catch (err) {
          notify(errorText(err));
        }
      },
    });

  const reviewJob = async (id, status) => {
    try {
      const updated = await api(`/api/barbers/admin/jobs/${id}/`, {
        method: "PATCH",
        auth: true,
        body: { status },
      });
      setJobApps((list) => list.map((j) => (j.id === id ? updated : j)));
      notify("Application updated.");
    } catch (err) {
      notify(errorText(err));
    }
  };

  const askDeleteJob = (j) =>
    setConfirm({
      title: `Delete ${j.full_name}'s application?`,
      body: "This removes the application and their resume for good. This cannot be undone.",
      label: "Delete application",
      run: async () => {
        try {
          await api(`/api/barbers/admin/jobs/${j.id}/`, { method: "DELETE", auth: true });
          setJobApps((list) => list.filter((x) => x.id !== j.id));
          notify("Application deleted.");
        } catch (err) {
          notify(errorText(err));
        }
      },
    });

  const askDeleteBarber = (t) =>
    setConfirm({
      title: `Remove ${t.name}?`,
      body: "They will no longer be able to log in or take bookings. Their past bookings stay in your records.",
      label: "Remove barber",
      run: async () => {
        try {
          await api(`/api/barbers/admin/team/${t.id}/`, { method: "DELETE", auth: true });
          setTeam((list) => list.filter((x) => x.id !== t.id));
          notify(`${t.name} removed.`);
        } catch (err) {
          notify(errorText(err));
        }
      },
    });

  const addService = async () => {
    const name = newSvc.name.trim();
    if (!name || !Number(newSvc.price)) return;
    try {
      const form = new FormData();
      form.append("name", name);
      form.append("description", "");
      form.append("price", Number(newSvc.price));
      form.append("duration_minutes", Number(newSvc.duration) || 30);
      form.append("is_active", "true");
      if (newSvc.image) form.append("image", newSvc.image);

      const created = await api("/api/services/admin/", { method: "POST", auth: true, body: form });
      setServices((list) => [...list, mapService(created)]);
      setNewSvc({ name: "", price: "", duration: "30", image: null });
      notify("Service added.");
    } catch (err) {
      notify(errorText(err));
    }
  };

  const saveServices = async () => {
    try {
      await Promise.all(
        services.map((s) =>
          api(`/api/services/admin/${s.id}/`, {
            method: "PATCH",
            auth: true,
            body: { price: s.price, duration_minutes: s.duration, is_active: s.active },
          })
        )
      );
      setServicesDirty(false);
      notify("Services saved.");
    } catch (err) {
      notify(errorText(err));
    }
  };

  /* ----------------------------- walk-ins ----------------------------- */

  const svcOptions = services.filter((s) => s.active).length
    ? services.filter((s) => s.active).map((s) => ({ name: s.name, price: s.price }))
    : DEMO_SERVICES.map(([name, price]) => ({ name, price }));

  const walkServiceName = walkForm.service === "__other" ? walkForm.custom.trim() : walkForm.service;
  const canSaveWalk = Boolean(walkServiceName) && Number(walkForm.amount) > 0;

  const chooseWalkService = (value) => {
    const found = svcOptions.find((s) => s.name === value);
    setWalkForm((f) => ({ ...f, service: value, amount: found ? String(found.price) : f.amount }));
  };

  const addWalkIn = async () => {
    if (!canSaveWalk) return;
    setSavingWalk(true);
    const barber = team.find((t) => String(t.id) === walkForm.barber);
    const payload = {
      customer_name: walkForm.name.trim(),
      customer_phone: walkForm.phone.trim(),
      service_name: walkServiceName,
      amount: Number(walkForm.amount),
      payment_method: walkForm.method,
      barber: barber ? barber.id : null,
    };
    let saved;
    let onlyHere = false;
    try {
      saved = await api("/api/walk-ins/", { method: "POST", auth: true, body: payload });
    } catch (err) {
      if (err?.status === 401) {
        clearTokens();
        window.location.href = "/main-access?next=/internal";
        return;
      }
      // No walk-in endpoint yet: keep it on this device so nothing is lost.
      onlyHere = true;
      saved = { ...payload, id: Date.now(), barber_name: barber?.name || "", created_at: new Date().toISOString() };
    }
    setWalkIns((list) => [{ barber_name: barber?.name || "", ...saved }, ...list]);
    setWalkForm(emptyWalkIn);
    setSavingWalk(false);
    notify(onlyHere ? "Walk-in recorded on this device only. Backend is not connected yet." : "Walk-in recorded.");
  };

  const askDeleteWalkIn = (b) =>
    setConfirm({
      title: `Remove ${b.ref}?`,
      body: `${b.name} · ${b.service} · ${money(b.amount)}. This takes it out of your sales figures.`,
      label: "Remove walk-in",
      run: async () => {
        try {
          await api(`/api/walk-ins/${b.rawId}/`, { method: "DELETE", auth: true });
        } catch {
          /* local-only record, nothing to delete on the server */
        }
        setWalkIns((list) => list.filter((w) => w.id !== b.rawId));
        notify("Walk-in removed.");
      },
    });

  /* ----------------------------- filtered lists ----------------------------- */

  const q = query.trim().toLowerCase();
  const visibleBookings = bookedData
    .filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (range === "today" && b.date !== today) return false;
      if (range === "upcoming" && b.date < today) return false;
      if (range === "past" && b.date >= today) return false;
      if (q && !`${b.name} ${b.phone} ${b.ref} ${b.service}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => {
      const order = `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
      return range === "upcoming" || range === "today" ? order : -order;
    });

  const statusCount = (s) => bookedData.filter((b) => s === "all" || b.status === s).length;

  const wq = walkQuery.trim().toLowerCase();
  const visibleWalk = walkData
    .filter((b) => !wq || `${b.name} ${b.phone} ${b.ref} ${b.service}`.toLowerCase().includes(wq))
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  const payState = (b) => (b.status === "cancelled" ? "cancelled" : b.paid ? "paid" : "unpaid");
  const PAY_CLASS = {
    paid: "bg-emerald-400/15 text-emerald-300",
    unpaid: "bg-amber-400/15 text-amber-300",
    cancelled: "bg-white/10 text-white/50",
  };

  const pq = payQuery.trim().toLowerCase();
  const visiblePayments = data
    .filter((b) => {
      if (payFilter === "walk-in") return b.walkIn && (!pq || `${b.name} ${b.ref} ${b.service}`.toLowerCase().includes(pq));
      if (payFilter !== "all" && payState(b) !== payFilter) return false;
      if (pq && !`${b.name} ${b.ref} ${b.service}`.toLowerCase().includes(pq)) return false;
      return true;
    })
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  const visibleApps = applications.filter((a) => appFilter === "all" || a.status === appFilter);
  const visibleStyles = styles.filter((s) => styleFilter === "All" || s.category === styleFilter);

  const GALLERY_STATUS = {
    pending: { label: "Waiting for approval", cls: "bg-amber-400/15 text-amber-300" },
    approved: { label: "Live on the website", cls: "bg-emerald-400/15 text-emerald-300" },
    rejected: { label: "Not approved", cls: "bg-red-400/15 text-red-300" },
  };
  const GALLERY_FILTERS = [
    ["pending", "Waiting"],
    ["approved", "Live"],
    ["rejected", "Not approved"],
    ["all", "All"],
  ];
  const galleryCount = (f) => gallery.filter((g) => f === "all" || g.status === f).length;
  const visibleGallery = gallery.filter((g) => galleryFilter === "all" || g.status === galleryFilter);
  const pendingGallery = gallery.filter((g) => g.status === "pending").length;

  const exportBookings = () =>
    downloadCsv("comfort-zone-bookings.csv", [
      ["Reference", "Customer", "Phone", "Service", "Date", "Time", "Barber", "Amount", "Status"],
      ...visibleBookings.map((b) => [b.ref, b.name, b.phone, b.service, b.date, b.time, firstName(b.barberFull), b.amount, b.status]),
    ]);

  const exportPayments = () =>
    downloadCsv("comfort-zone-payments.csv", [
      ["Reference", "Customer", "Service", "Date", "Source", "Method", "Amount", "State"],
      ...visiblePayments.map((b) => [
        b.ref,
        b.name,
        b.service,
        b.date,
        b.walkIn ? "Walk-in" : "Booking",
        METHOD_LABEL[b.method],
        b.amount,
        payState(b),
      ]),
    ]);

  const exportWalkIns = () =>
    downloadCsv("comfort-zone-walk-ins.csv", [
      ["Reference", "Customer", "Phone", "Service", "Date", "Time", "Barber", "Method", "Amount"],
      ...visibleWalk.map((b) => [b.ref, b.name, b.phone, b.service, b.date, b.time, firstName(b.barberFull), METHOD_LABEL[b.method], b.amount]),
    ]);

  const exportButton = (onClick) => (
    <button type="button" onClick={onClick} className={`${ghostBtn} inline-flex items-center gap-2 px-4 py-2.5`}>
      <Download className="h-4 w-4" aria-hidden /> Export CSV
    </button>
  );

  const tableWrap = "hidden overflow-x-auto border border-white/10 bg-[#262629] md:block";
  const theadClass = "bg-[#131315] text-white/70";
  const tbodyClass = "divide-y divide-white/10";

  /* ================================================================== */
  /*  6. RENDER                                                          */
  /* ================================================================== */

  return (
    <main className="min-h-screen bg-[#1c1c1e] pt-20 text-white lg:flex">
      {/* ---------------------------- Sidebar ---------------------------- */}
      <aside className="flex flex-col bg-[#131315] text-white lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] lg:w-64 lg:shrink-0 lg:overflow-y-auto">
        <div className="border-b-4 border-[#fdb515] px-6 py-5">
          <p className="text-2xl font-bold italic text-[#fdb515]" style={serif}>
            Comfort Zone
          </p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">
            Owner dashboard · Ikorodu
          </p>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:gap-0" aria-label="Dashboard sections">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="flex gap-1 lg:mb-4 lg:flex-col">
              <p className="hidden px-4 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/30 lg:block">
                {group.heading}
              </p>
              {group.items.map(({ id, label, icon: Icon }) => {
                const count = id === "applications" ? pendingApps : id === "gallery" ? pendingGallery : 0;
                return (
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
                    {count > 0 && (
                      <span className="ml-auto bg-[#fdb515] px-2 text-xs font-extrabold text-black">{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <p className="mt-auto hidden border-t border-white/10 px-6 py-4 text-xs text-white/40 lg:block">
          {showDemo ? "Showing sample data." : "Showing live data."}
        </p>
      </aside>

      {/* ----------------------------- Content ----------------------------- */}
      <section className="min-w-0 flex-1 px-5 py-6 sm:px-8">
        {/* Top ribbon (visible on every tab) */}
        <div className="mb-8 grid gap-px border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["Bookings today", todays.length],
            ["Walk-ins today", walkToday.length],
            ["Barbers signed in", `${signedIn}/${team.length}`],
            ["Applications to review", pendingApps],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between bg-[#262629] px-4 py-3">
              <span className="flex items-center gap-2 text-xs text-white/60">
                <span className="h-1.5 w-1.5 bg-[#fdb515]" />
                {label}
              </span>
              <span className="text-sm font-extrabold text-white">{value}</span>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setShowDemo((v) => !v)}
            className={`flex items-center justify-between px-4 py-3 text-left text-xs font-extrabold uppercase tracking-wider transition ${
              showDemo ? "bg-[#fdb515] text-black" : "bg-[#262629] text-white/60 hover:text-white"
            }`}
          >
            Sample data
            <span>{showDemo ? "On" : "Off"}</span>
          </button>
        </div>

        {/* ============================ FINANCIAL ============================ */}
        {tab === "financial" && (
          <div>
            <Title
              sub={`${showDemo ? "Sample data" : "Live data"} · bookings confirmed by barbers and walk-ins, paid only`}
              action={
                <div className="flex gap-1">
                  {[7, 30, 90].map((n) => (
                    <Chip key={n} active={finDays === n} onClick={() => setFinDays(n)}>
                      {n} days
                    </Chip>
                  ))}
                </div>
              }
            >
              Financial statement
            </Title>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Tile label="Total sales" value={money(finTotal)} delta={finDelta} note="vs previous period" />
              <Tile label="Online payments" value={money(finOnline)} note="Paystack bookings" />
              <Tile
                label="Walk-in sales"
                value={money(finWalk)}
                note={`${finWalkCount} walk-in${finWalkCount === 1 ? "" : "s"}`}
              />
              <Tile
                label="Expenses"
                value={finExpenses == null ? "Not tracked" : money(finExpenses)}
                note={finExpenses == null ? "Expense tracking is not connected yet" : "Sample figure"}
              />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Tile
                label={`Shop share (${SHOP_PERCENT}%)`}
                value={money(finShopShare)}
                note="Stays with the shop"
              />
              <Tile
                label={`Barbers share (${BARBER_PERCENT}%)`}
                value={money(finBarberShare)}
                note="To be paid out to barbers"
              />
            </div>

            <div className="mt-6">
              <Panel
                title="What each barber earns"
                sub={`${BARBER_PERCENT}% of every payment, online and walk-in`}
                badge={`${finDays} days`}
              >
                {barberEarnings.length === 0 ? (
                  <p className="text-sm text-white/60">No paid sales in this period.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-white/50">
                          <th className="py-2 pr-4 font-extrabold">Barber</th>
                          <th className="py-2 pr-4 font-extrabold">Customers</th>
                          <th className="py-2 pr-4 font-extrabold">Sales</th>
                          <th className="py-2 pr-4 font-extrabold text-[#fdb515]">Barber {BARBER_PERCENT}%</th>
                          <th className="py-2 font-extrabold">Shop {SHOP_PERCENT}%</th>
                        </tr>
                      </thead>
                      <tbody>
                        {barberEarnings.map((r) => (
                          <tr key={r.name} className="border-b border-white/5">
                            <td className="py-3 pr-4 font-bold text-white">{r.name}</td>
                            <td className="py-3 pr-4 text-white/70">{r.count}</td>
                            <td className="py-3 pr-4 text-white/70">{money(r.sales)}</td>
                            <td className="py-3 pr-4 font-extrabold text-[#fdb515]">{money(r.barber)}</td>
                            <td className="py-3 font-bold text-white">{money(r.shop)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <Panel
                title="Sales trend"
                sub={`${money(finTotal)} in the last ${finDays} days`}
                badge={`${finDays} days`}
                className="xl:col-span-2"
              >
                <BarChart data={finChart} />
              </Panel>

              <Panel title="How customers paid" sub="By payment method" badge={`${finDays} days`}>
                {finMethods.length === 0 ? (
                  <p className="text-sm text-white/60">No paid sales in this period.</p>
                ) : (
                  <HBars rows={finMethods} format={shortMoney} />
                )}
              </Panel>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <Panel title="Top services" sub="By sales" badge={`${finDays} days`}>
                {finServices.length === 0 ? (
                  <p className="text-sm text-white/60">No paid sales in this period.</p>
                ) : (
                  <HBars rows={finServices} format={shortMoney} />
                )}
              </Panel>

              <div className="grid content-start gap-4 xl:col-span-2 sm:grid-cols-3">
                <Tile label="Sales, last 30 days" value={money(stats.revenue30)} delta={stats.delta} note="vs previous 30" />
                <Tile label="Sales, all time" value={money(stats.allTimeValue)} />
                <Tile
                  label="Average per customer"
                  value={money(finRows.length ? Math.round(finTotal / finRows.length) : 0)}
                  note={`${finRows.length} paid`}
                />
              </div>
            </div>
          </div>
        )}

        {/* ============================ OVERVIEW ============================ */}
        {tab === "overview" && (
          <div>
            <Title sub={`${dateLabel(today)} · ${showDemo ? "Sample data" : "Live data"}`}>
              {greeting()}, here is the shop
            </Title>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Tile label="Customers" value={stats.customers} note="All time" />
              <Tile
                label="Bookings today"
                value={todays.length}
                note={`${todays.filter((b) => b.status === "completed").length} completed`}
              />
              <Tile label="Walk-ins today" value={walkToday.length} note={money(sum(walkToday))} />
              <Tile label="Upcoming bookings" value={stats.upcomingCount} note="Confirmed, after today" />
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <Panel title="Customers, last 7 days" sub="Bookings and walk-ins per day" badge="7 days" className="xl:col-span-2">
                <BarChart data={countChart} format={(v) => String(Math.round(v))} floor={4} />
              </Panel>

              <Panel title="Needs your attention">
                {pendingApps === 0 ? (
                  <p className="text-sm text-white/60">Nothing waiting. Good work.</p>
                ) : (
                  <ul className="space-y-3">
                    <li className="flex items-center justify-between gap-3">
                      <span className="text-sm font-extrabold text-white">
                        {pendingApps} barber application{pendingApps > 1 ? "s" : ""}
                      </span>
                      <button type="button" className={smallBtn} onClick={() => setTab("applications")}>
                        Review
                      </button>
                    </li>
                  </ul>
                )}
              </Panel>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-3">
              <Panel title="Today's schedule" sub={`${todays.length} confirmed bookings`} badge="Live" className="xl:col-span-2">
                {todays.length === 0 ? (
                  <Empty>No confirmed bookings today. They appear here the moment a barber confirms.</Empty>
                ) : (
                  <ul className="divide-y divide-white/10">
                    {todays.map((b) => (
                      <li key={b.id} className="flex items-center gap-4 py-3">
                        <span className="w-20 shrink-0 text-sm font-extrabold text-[#fdb515]">{timeLabel(b.time)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-extrabold text-white">{b.name}</span>
                          <span className="block truncate text-xs text-white/50">
                            {b.service}
                            {b.barberFull && ` · ${firstName(b.barberFull)}`}
                          </span>
                        </span>
                        <Badge status={b.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Coming up" sub="Next confirmed bookings">
                {upcoming.length === 0 ? (
                  <p className="text-sm text-white/60">No upcoming bookings yet.</p>
                ) : (
                  <ul className="divide-y divide-white/10">
                    {upcoming.map((b) => (
                      <li key={b.id} className="py-3">
                        <p className="truncate text-sm font-extrabold text-white">{b.name}</p>
                        <p className="text-xs text-white/50">
                          {b.service} · {dateLabel(b.date)}, {timeLabel(b.time)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <Panel title="Barber performance" sub="Customers served and jobs completed" className="mt-6">
              {stats.barbers.length === 0 ? (
                <p className="text-sm text-white/60">
                  No barbers yet. Approve an application and the barber appears here.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <thead className={theadClass}>
                      <tr>
                        <th className={thClass}>Barber</th>
                        <th className={thClass}>Customers</th>
                        <th className={thClass}>Completed</th>
                      </tr>
                    </thead>
                    <tbody className={tbodyClass}>
                      {stats.barbers.map((b) => (
                        <tr key={b.name} className="hover:bg-white/5">
                          <td className="px-4 py-3 font-extrabold text-white">{b.name}</td>
                          <td className="px-4 py-3 text-white/70">{b.customers}</td>
                          <td className="px-4 py-3 text-white/70">{b.done}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )}

        {/* ============================ BOOKINGS ============================ */}
        {tab === "bookings" && (
          <div>
            <Title
              sub="Only bookings a barber has confirmed show here. Nothing for you to approve."
              action={exportButton(exportBookings)}
            >
              Bookings
            </Title>

            <div className="mb-4 flex flex-wrap gap-3">
              <SearchBox
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setLimit(PAGE_SIZE);
                }}
                placeholder="Search name, phone, reference or service"
              />
              <select
                aria-label="Date range"
                value={range}
                onChange={(e) => {
                  setRange(e.target.value);
                  setLimit(PAGE_SIZE);
                }}
                className={`${inputClass} w-auto font-bold`}
              >
                <option value="all">All dates</option>
                <option value="today">Today</option>
                <option value="upcoming">Today and upcoming</option>
                <option value="past">Past</option>
              </select>
            </div>

            <div className="mb-5 flex flex-wrap gap-2">
              {["all", ...STATUSES].map((f) => (
                <Chip
                  key={f}
                  active={statusFilter === f}
                  onClick={() => {
                    setStatusFilter(f);
                    setLimit(PAGE_SIZE);
                  }}
                >
                  {f} ({statusCount(f)})
                </Chip>
              ))}
            </div>

            {visibleBookings.length === 0 ? (
              <Empty>No bookings match these filters.</Empty>
            ) : (
              <>
                <div className={tableWrap}>
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className={theadClass}>
                      <tr>
                        <th className={thClass}>Customer</th>
                        <th className={thClass}>Service</th>
                        <th className={thClass}>When</th>
                        <th className={thClass}>Barber</th>
                        <th className={thClass}>Amount</th>
                        <th className={thClass}>Status</th>
                        <th className={thClass}>Contact</th>
                      </tr>
                    </thead>
                    <tbody className={tbodyClass}>
                      {visibleBookings.slice(0, limit).map((b) => (
                        <tr key={b.id} className="align-middle hover:bg-white/5">
                          <td className="px-4 py-3">
                            <p className="font-extrabold text-white">{b.name}</p>
                            <p className="text-xs text-white/50">
                              {b.ref} · {b.phone}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-white/70">{b.service}</td>
                          <td className="px-4 py-3 text-white/70">
                            {dateLabel(b.date)}
                            <span className="block text-xs text-white/50">{timeLabel(b.time)}</span>
                          </td>
                          <td className="px-4 py-3 text-white/70">{firstName(b.barberFull)}</td>
                          <td className="px-4 py-3 font-extrabold text-white">
                            {money(b.amount)}
                            {!b.paid && <span className="block text-xs font-bold text-amber-300">Unpaid</span>}
                          </td>
                          <td className="px-4 py-3">
                            <Badge status={b.status} />
                          </td>
                          <td className="px-4 py-3">{bookingActions(b)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="space-y-3 md:hidden">
                  {visibleBookings.slice(0, limit).map((b) => (
                    <li key={b.id} className="space-y-3 border border-white/10 bg-[#262629] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-extrabold text-white">{b.name}</p>
                          <p className="text-xs text-white/50">{b.ref}</p>
                        </div>
                        <Badge status={b.status} />
                      </div>
                      <p className="text-sm text-white/70">
                        {b.service} · {dateLabel(b.date)}, {timeLabel(b.time)}
                      </p>
                      <p className="text-sm font-extrabold text-white">
                        {money(b.amount)} <span className="font-normal text-white/50">· {firstName(b.barberFull)}</span>
                      </p>
                      {bookingActions(b)}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-center justify-between text-sm text-white/60">
                  <span>
                    Showing {Math.min(limit, visibleBookings.length)} of {visibleBookings.length}
                  </span>
                  {limit < visibleBookings.length && (
                    <button type="button" className={smallBtn} onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                      Show more
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ============================ WALK-INS ============================ */}
        {tab === "walkins" && (
          <div>
            <Title
              sub="Customers who walked in and paid without booking. They count in your sales."
              action={exportButton(exportWalkIns)}
            >
              Walk-ins
            </Title>

            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              <Tile label="Walk-ins today" value={walkToday.length} note={money(sum(walkToday))} />
              <Tile
                label="Cash today"
                value={money(sum(walkToday.filter((b) => b.method === "cash")))}
                note="Money in the drawer"
              />
              <Tile
                label="Transfer and POS today"
                value={money(sum(walkToday.filter((b) => b.method !== "cash")))}
                note="Should be in the account"
              />
            </div>

            <div className="grid gap-6 xl:grid-cols-5">
              <Panel title="Record a walk-in" sub="Fill this the moment they pay" className="xl:col-span-2">
                <div className="space-y-4">
                  <div>
                    <label htmlFor="walk-service" className={labelClass}>
                      Service
                    </label>
                    <select
                      id="walk-service"
                      value={walkForm.service}
                      onChange={(e) => chooseWalkService(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Choose a service</option>
                      {svcOptions.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name} · {money(s.price)}
                        </option>
                      ))}
                      <option value="__other">Other (type it in)</option>
                    </select>
                    {walkForm.service === "__other" && (
                      <input
                        value={walkForm.custom}
                        onChange={(e) => setWalkForm((f) => ({ ...f, custom: e.target.value }))}
                        placeholder="What did they do?"
                        aria-label="Custom service name"
                        className={`${inputClass} mt-2`}
                      />
                    )}
                  </div>

                  <div>
                    <label htmlFor="walk-amount" className={labelClass}>
                      Amount paid (₦)
                    </label>
                    <input
                      id="walk-amount"
                      type="number"
                      min="0"
                      value={walkForm.amount}
                      onChange={(e) => setWalkForm((f) => ({ ...f, amount: e.target.value }))}
                      placeholder="0"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <p className={labelClass}>How did they pay?</p>
                    <div className="grid grid-cols-3 gap-2">
                      {METHODS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setWalkForm((f) => ({ ...f, method: m }))}
                          className={`border px-3 py-3 text-xs font-extrabold uppercase tracking-wider transition ${
                            walkForm.method === m
                              ? "border-[#fdb515] bg-[#fdb515] text-black"
                              : "border-white/15 text-white/75 hover:border-white/50"
                          }`}
                        >
                          {METHOD_LABEL[m]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="walk-barber" className={labelClass}>
                      Barber (optional)
                    </label>
                    <select
                      id="walk-barber"
                      value={walkForm.barber}
                      onChange={(e) => setWalkForm((f) => ({ ...f, barber: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="">Not recorded</option>
                      {team.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="walk-name" className={labelClass}>
                        Name (optional)
                      </label>
                      <input
                        id="walk-name"
                        value={walkForm.name}
                        onChange={(e) => setWalkForm((f) => ({ ...f, name: e.target.value }))}
                        placeholder="Customer name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="walk-phone" className={labelClass}>
                        Phone (optional)
                      </label>
                      <input
                        id="walk-phone"
                        type="tel"
                        value={walkForm.phone}
                        onChange={(e) => setWalkForm((f) => ({ ...f, phone: e.target.value }))}
                        placeholder="080..."
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={addWalkIn}
                    disabled={!canSaveWalk || savingWalk}
                    style={slant}
                    className={`${btnClass} inline-flex items-center gap-2`}
                  >
                    <Banknote className="h-4 w-4" aria-hidden />
                    {savingWalk ? "Saving..." : "Record walk-in"}
                  </button>
                </div>
              </Panel>

              <div className="xl:col-span-3">
                <div className="mb-4">
                  <SearchBox value={walkQuery} onChange={setWalkQuery} placeholder="Search name, phone, reference or service" />
                </div>

                {visibleWalk.length === 0 ? (
                  <Empty>No walk-ins recorded yet. Record one on the left and it shows here and in your sales.</Empty>
                ) : (
                  <ul className="divide-y divide-white/10 border border-white/10 bg-[#262629]">
                    {visibleWalk.slice(0, 30).map((b) => (
                      <li key={b.id} className="flex items-center gap-4 px-4 py-3 hover:bg-white/5">
                        <span className="w-24 shrink-0">
                          <span className="block text-sm font-extrabold text-[#fdb515]">{timeLabel(b.time)}</span>
                          <span className="block text-[11px] text-white/50">{dateLabel(b.date)}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-extrabold text-white">{b.name}</span>
                          <span className="block truncate text-xs text-white/50">
                            {b.service}
                            {b.barberFull && ` · ${firstName(b.barberFull)}`}
                          </span>
                        </span>
                        <MethodBadge method={b.method} walkIn />
                        <span className="w-24 shrink-0 text-right text-sm font-extrabold text-white">{money(b.amount)}</span>
                        {!showDemo && b.rawId != null ? (
                          <button
                            type="button"
                            onClick={() => askDeleteWalkIn(b)}
                            aria-label={`Remove ${b.ref}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center border border-white/15 text-red-300 transition hover:bg-red-600 hover:text-white"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        ) : (
                          <span className="w-8 shrink-0" />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {visibleWalk.length > 30 && (
                  <p className="mt-3 text-xs text-white/50">
                    Showing the latest 30 of {visibleWalk.length}. Export the CSV for the full list.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ============================ PAYMENTS ============================ */}
        {tab === "payments" && (
          <div>
            <Title sub="Every Paystack payment and every walk-in payment." action={exportButton(exportPayments)}>
              Payments
            </Title>

            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              <Tile label="Received, last 30 days" value={money(stats.revenue30)} delta={stats.delta} note="vs previous 30" />
              <Tile label="Received, all time" value={money(stats.allTimeValue)} />
              <Tile
                label="Unpaid bookings"
                value={data.filter((b) => payState(b) === "unpaid").length}
                note="Confirmed but not paid yet"
              />
            </div>

            <div className="mb-4 flex flex-wrap gap-3">
              <SearchBox value={payQuery} onChange={setPayQuery} placeholder="Search name, reference or service" />
            </div>
            <div className="mb-5 flex flex-wrap gap-2">
              {["all", "paid", "unpaid", "cancelled", "walk-in"].map((f) => (
                <Chip key={f} active={payFilter === f} onClick={() => setPayFilter(f)}>
                  {f}
                </Chip>
              ))}
            </div>

            {visiblePayments.length === 0 ? (
              <Empty>No payments match these filters.</Empty>
            ) : (
              <div className="overflow-x-auto border border-white/10 bg-[#262629]">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className={theadClass}>
                    <tr>
                      <th className={thClass}>Reference</th>
                      <th className={thClass}>Customer</th>
                      <th className={thClass}>Service</th>
                      <th className={thClass}>Date</th>
                      <th className={thClass}>Method</th>
                      <th className={thClass}>Amount</th>
                      <th className={thClass}>State</th>
                    </tr>
                  </thead>
                  <tbody className={tbodyClass}>
                    {visiblePayments.slice(0, 25).map((b) => {
                      const state = payState(b);
                      return (
                        <tr key={b.id} className="hover:bg-white/5">
                          <td className="px-4 py-3 font-bold text-white">{b.ref}</td>
                          <td className="px-4 py-3 text-white/70">{b.name}</td>
                          <td className="px-4 py-3 text-white/70">{b.service}</td>
                          <td className="px-4 py-3 text-white/70">{dateLabel(b.date)}</td>
                          <td className="px-4 py-3">
                            <MethodBadge method={b.method} walkIn={b.walkIn} />
                          </td>
                          <td className="px-4 py-3 font-extrabold text-white">{money(b.amount)}</td>
                          <td className="px-4 py-3">
                            <span className={`px-3 py-1 text-xs font-extrabold capitalize ${PAY_CLASS[state]}`}>{state}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {visiblePayments.length > 25 && (
              <p className="mt-3 text-xs text-white/50">
                Showing the latest 25 of {visiblePayments.length}. Export the CSV for the full list.
              </p>
            )}
          </div>
        )}

        {/* ============================== TEAM ============================== */}
        {tab === "team" && (
          <div>
            <Title
              sub="Barbers who can log in to the shop page and accept bookings."
              action={
                <button
                  type="button"
                  onClick={() => setShowBarberForm((v) => !v)}
                  className={`${smallBtn} inline-flex items-center gap-2 px-4 py-2.5`}
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  {showBarberForm ? "Close" : "Add barber"}
                </button>
              }
            >
              Barbers
            </Title>

            {showBarberForm && (
              <Panel title="Add a barber" sub="They log in with this email and password on the normal login page." className="mb-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <input
                    value={barberForm.first_name}
                    onChange={(e) => setBarberForm((v) => ({ ...v, first_name: e.target.value }))}
                    placeholder="First name"
                    aria-label="First name"
                    className={inputClass}
                  />
                  <input
                    value={barberForm.last_name}
                    onChange={(e) => setBarberForm((v) => ({ ...v, last_name: e.target.value }))}
                    placeholder="Last name"
                    aria-label="Last name"
                    className={inputClass}
                  />
                  <input
                    type="email"
                    value={barberForm.email}
                    onChange={(e) => setBarberForm((v) => ({ ...v, email: e.target.value }))}
                    placeholder="Email"
                    aria-label="Email"
                    className={inputClass}
                  />
                  <input
                    type="tel"
                    value={barberForm.phone}
                    onChange={(e) => setBarberForm((v) => ({ ...v, phone: e.target.value }))}
                    placeholder="Phone (optional)"
                    aria-label="Phone"
                    className={inputClass}
                  />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={barberForm.password}
                    onChange={(e) => setBarberForm((v) => ({ ...v, password: e.target.value }))}
                    placeholder="Password (at least 8 characters)"
                    aria-label="Password"
                    className={`${inputClass} sm:col-span-2`}
                  />
                </div>
                <button
                  type="button"
                  onClick={addBarber}
                  disabled={
                    savingBarber ||
                    !barberForm.first_name.trim() ||
                    !barberForm.email.trim() ||
                    barberForm.password.length < 8
                  }
                  style={slant}
                  className={`${btnClass} mt-5`}
                >
                  {savingBarber ? "Please wait..." : "Create barber"}
                </button>
              </Panel>
            )}

            {team.length === 0 ? (
              <Empty>No barbers yet. Tap Add barber to create the first one.</Empty>
            ) : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {team.map((t) => (
                  <li key={t.id} className="border border-white/10 border-l-2 border-l-[#fdb515] bg-[#262629] p-6">
                    <div className="flex items-center gap-4">
                      <span className="flex h-14 w-14 items-center justify-center bg-[#fdb515] text-lg font-extrabold text-black">
                        {initials(t.name)}
                      </span>
                      <div>
                        <p className="text-lg font-extrabold text-white">{t.name}</p>
                        <p className="text-xs text-white/50">{t.email}</p>
                        <p className="mt-1 flex items-center gap-2 text-xs font-bold">
                          <span className={`h-2.5 w-2.5 rounded-full ${t.clocked_in ? "bg-emerald-400" : "bg-white/25"}`} />
                          <span className={t.clocked_in ? "text-emerald-300" : "text-white/50"}>
                            {t.clocked_in ? `Signed in today at ${timeLabel(t.since)}` : "Has not signed in today"}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => askDeleteBarber(t)}
                        aria-label={`Remove ${t.name}`}
                        className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 text-red-300 transition hover:bg-red-600 hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* =========================== APPLICATIONS =========================== */}
        {tab === "applications" && (
          <div>
            <Title sub="People who applied on the Careers page.">Applications</Title>

            <div className="mb-5 flex flex-wrap gap-2">
              {["all", ...Object.keys(APP_STATUS)].map((f) => (
                <Chip key={f} active={appFilter === f} onClick={() => setAppFilter(f)}>
                  {f === "all" ? "all" : APP_STATUS[f].label} (
                  {applications.filter((a) => f === "all" || a.status === f).length})
                </Chip>
              ))}
            </div>

            {visibleApps.length === 0 ? (
              <Empty>No applications here yet. They appear when someone applies on the Careers page.</Empty>
            ) : (
              <ul className="space-y-4">
                {visibleApps.map((a) => (
                  <li key={a.id} className="border border-white/10 border-l-4 border-l-[#fdb515] bg-[#262629] p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <span className="flex h-12 w-12 items-center justify-center bg-[#fdb515] text-sm font-extrabold text-black">
                          {initials(a.full_name)}
                        </span>
                        <div>
                          <p className="text-lg font-extrabold text-white">{a.full_name}</p>
                          <p className="text-xs text-white/50">Applied {appDate(a.created_at)}</p>
                        </div>
                      </div>
                      <span className={`inline-block px-3 py-1 text-xs font-extrabold ${APP_STATUS[a.status].cls}`}>
                        {APP_STATUS[a.status].label}
                      </span>
                    </div>

                    <dl className="mt-4 grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Field label="Experience">{a.years_of_experience}</Field>
                      <Field label="Specialty">
                        {a.specialties.map((s) => SPECIALTY_LABEL[s] || s).join(", ")}
                      </Field>
                      <Field label="Phone">{a.phone}</Field>
                      <Field label="Social">{a.social_media}</Field>
                    </dl>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {a.photos.slice(0, 4).map((p) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={p.id} src={p.image} alt="Work sample" className="h-12 w-12 border border-white/15 object-cover" />
                        ))}
                        {a.photos.length > 4 && (
                          <span className="text-xs font-bold text-white/50">+{a.photos.length - 4} more</span>
                        )}
                        {a.video && (
                          <span className="ml-2 border border-white/20 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white/60">
                            Video
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className={smallBtn}
                          onClick={() => {
                            setOpenApp(a);
                            setAppNote(a.admin_note || "");
                          }}
                        >
                          Review application
                        </button>
                        <button
                          type="button"
                          onClick={() => askDeleteApplication(a)}
                          className="border border-red-500/50 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-red-300 transition hover:bg-red-600 hover:text-white"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Job applications (Explore opportunities, with resume) */}
            <div className="mt-12">
              <Title sub="Other roles. People who applied through Explore opportunities and uploaded a resume.">
                Job applications
              </Title>
              {jobApps.length === 0 ? (
                <Empty>No job applications yet.</Empty>
              ) : (
                <ul className="space-y-4">
                  {jobApps.map((j) => (
                    <li key={j.id} className="border border-white/10 border-l-4 border-l-white/30 bg-[#262629] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-lg font-extrabold text-white">{j.full_name}</p>
                          <p className="text-xs text-white/50">Applied {appDate(j.created_at)}</p>
                        </div>
                        <span
                          className={`inline-block px-3 py-1 text-xs font-extrabold ${
                            (JOB_STATUS[j.status] || JOB_STATUS.pending).cls
                          }`}
                        >
                          {(JOB_STATUS[j.status] || JOB_STATUS.pending).label}
                        </span>
                      </div>

                      <dl className="mt-4 grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-3">
                        <Field label="Role">{j.role}</Field>
                        <Field label="Location">{j.location}</Field>
                        <Field label="Phone">{j.phone}</Field>
                      </dl>

                      {j.about && <p className="mt-4 whitespace-pre-line text-sm text-white/70">{j.about}</p>}

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {j.resume && (
                          <a
                            href={j.resume}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-[#fdb515] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white"
                          >
                            Open resume
                          </a>
                        )}
                        <a
                          href={whatsapp(j.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={ghostBtn}
                        >
                          WhatsApp
                        </a>
                        {j.status !== "shortlisted" && (
                          <button type="button" className={ghostBtn} onClick={() => reviewJob(j.id, "shortlisted")}>
                            Shortlist
                          </button>
                        )}
                        {j.status !== "rejected" && (
                          <button
                            type="button"
                            onClick={() => reviewJob(j.id, "rejected")}
                            className="border border-red-500/50 bg-red-500/10 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-red-300 transition hover:bg-red-600 hover:text-white"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => askDeleteJob(j)}
                          className="border border-red-500 bg-red-600 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* ============================ GALLERY ============================ */}
        {tab === "gallery" && (
          <div>
            <Title sub="Pictures your barbers upload wait here. Approve one and it appears on the website Gallery page.">
              Gallery
            </Title>

            <Panel title="Add a picture" sub="Pictures you add go live straight away." className="mb-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="gal-title" className={labelClass}>
                    Title
                  </label>
                  <input
                    id="gal-title"
                    value={galleryDraft.title}
                    maxLength={100}
                    onChange={(e) => setGalleryDraft((d) => ({ ...d, title: e.target.value }))}
                    placeholder="e.g. Low taper fade"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="gal-file" className={labelClass}>
                    Picture
                  </label>
                  <input
                    key={galleryKey}
                    id="gal-file"
                    type="file"
                    accept="image/*"
                    onChange={(e) => setGalleryDraft((d) => ({ ...d, file: e.target.files?.[0] || null }))}
                    className="block w-full text-sm text-white/70 file:mr-4 file:border-0 file:bg-[#fdb515] file:px-5 file:py-3 file:text-xs file:font-extrabold file:text-black"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={addGallery}
                disabled={!galleryDraft.file || !galleryDraft.title.trim() || savingGallery}
                style={slant}
                className={`${btnClass} mt-5`}
              >
                {savingGallery ? "Adding..." : "Add to website"}
              </button>
            </Panel>

            <div className="mb-5 flex flex-wrap gap-2">
              {GALLERY_FILTERS.map(([f, label]) => (
                <Chip key={f} active={galleryFilter === f} onClick={() => setGalleryFilter(f)}>
                  {label} ({galleryCount(f)})
                </Chip>
              ))}
            </div>

            {visibleGallery.length === 0 ? (
              <Empty>
                {galleryFilter === "pending"
                  ? "Nothing is waiting for approval."
                  : "No pictures here yet."}
              </Empty>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleGallery.map((g) => {
                  const st = GALLERY_STATUS[g.status] || GALLERY_STATUS.pending;
                  return (
                    <li key={g.id} className="border border-white/10 bg-[#262629]">
                      <div className="relative aspect-[4/3] bg-[#131315]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={g.image} alt={g.title} className="h-full w-full object-cover" />
                      </div>
                      <div className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block truncate font-extrabold text-white">{g.title}</span>
                            <span className="block truncate text-xs text-white/50">
                              {g.uploaded_by_name ? `By ${g.uploaded_by_name}` : "Added by the shop"}
                              {g.created_at && ` · ${appDate(g.created_at)}`}
                            </span>
                          </span>
                          <span className={`shrink-0 px-2 py-1 text-[11px] font-extrabold ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {g.status !== "approved" && (
                            <button type="button" className={smallBtn} onClick={() => reviewGallery(g.id, "approved")}>
                              Approve
                            </button>
                          )}
                          {g.status !== "rejected" && (
                            <button type="button" className={dangerBtn} onClick={() => reviewGallery(g.id, "rejected")}>
                              {g.status === "approved" ? "Take down" : "Reject"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => askDeleteGallery(g)}
                            aria-label={`Delete ${g.title}`}
                            className="ml-auto flex h-8 w-8 items-center justify-center border border-white/15 text-red-300 transition hover:bg-red-600 hover:text-white"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* ============================= STYLES (old sample list, switched off) ============================= */}
        {tab === "styles-old" && (
          <div>
            <Title sub="Sample list for now. It is not connected to the gallery yet.">Styles</Title>

            <div className="grid gap-5 border border-white/10 bg-[#262629] p-5 sm:grid-cols-2 sm:p-8">
              <div>
                <label htmlFor="style-title" className={labelClass}>
                  Style name
                </label>
                <input
                  id="style-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  placeholder="e.g. Skin fade with beard"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="style-category" className={labelClass}>
                  Category
                </label>
                <select
                  id="style-category"
                  value={draft.category}
                  onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                  className={inputClass}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="style-image" className={labelClass}>
                  Photo
                </label>
                <input
                  id="style-image"
                  type="file"
                  accept="image/*"
                  onChange={pickImage}
                  className="block w-full text-sm text-white/70 file:mr-4 file:border-0 file:bg-[#fdb515] file:px-5 file:py-3 file:text-xs file:font-extrabold file:text-black"
                />
                {draft.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={draft.image} alt="Preview" className="mt-4 h-40 w-40 object-cover" />
                )}
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={addStyle}
                  disabled={!draft.title.trim() || !draft.image}
                  style={slant}
                  className={btnClass}
                >
                  Add style
                </button>
              </div>
            </div>

            <div className="mb-5 mt-8 flex flex-wrap gap-2">
              {["All", ...CATEGORIES].map((c) => (
                <Chip key={c} active={styleFilter === c} onClick={() => setStyleFilter(c)}>
                  {c}
                </Chip>
              ))}
            </div>

            {visibleStyles.length === 0 ? (
              <Empty>No styles in this category yet.</Empty>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleStyles.map((s) => (
                  <li key={s.id} className="border border-white/10 bg-[#262629]">
                    <div className="relative aspect-[4/3] bg-[#131315]">
                      {s.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.image} alt={s.title} className="h-full w-full object-cover" />
                      ) : (
                        <span
                          className="flex h-full items-center justify-center px-4 text-center text-lg font-bold italic text-[#fdb515]"
                          style={serif}
                        >
                          {s.title}
                        </span>
                      )}
                      {!s.live && (
                        <span className="absolute left-3 top-3 bg-white px-3 py-1 text-xs font-extrabold text-black">
                          Hidden
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-3 p-4">
                      <span>
                        <span className="block font-extrabold text-white">{s.title}</span>
                        <span className="text-xs text-white/50">{s.category}</span>
                      </span>
                      <span className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => toggleStyle(s.id)}
                          aria-label={s.live ? "Hide from gallery" : "Show on gallery"}
                          className={`${iconBtn} h-10 w-10`}
                        >
                          {s.live ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
                        </button>
                        <button
                          type="button"
                          onClick={() => askDeleteStyle(s)}
                          aria-label={`Delete ${s.title}`}
                          className="flex h-10 w-10 items-center justify-center border border-white/15 text-red-300 transition hover:bg-red-600 hover:text-white"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* ============================ SERVICES ============================ */}
        {tab === "services" && (
          <div>
            <Title
              sub="Prices and durations. Changes show on the booking page straight away."
              action={
                <button type="button" onClick={saveServices} disabled={!servicesDirty} style={slant} className={btnClass}>
                  {servicesDirty ? "Save changes" : "Saved"}
                </button>
              }
            >
              Services
            </Title>

            <ul className="space-y-3">
              {services.map((s) => (
                <li
                  key={s.id}
                  className={`flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-[#262629] p-5 ${
                    s.active ? "" : "opacity-60"
                  }`}
                >
                  <div className="flex min-w-[180px] items-center gap-4">
                    {s.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.image} alt={s.name} className="h-16 w-16 shrink-0 object-cover" />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center bg-[#131315] text-[#fdb515]">
                        <Scissors className="h-6 w-6" aria-hidden />
                      </span>
                    )}
                    <div>
                      <p className="font-extrabold text-white">{s.name}</p>
                      <p className="text-xs text-white/50">{s.active ? "Customers can book this" : "Hidden from booking"}</p>
                      <label className="mt-1 inline-block cursor-pointer text-xs font-extrabold text-[#fdb515] hover:underline">
                        {s.image ? "Change picture" : "Add picture"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => uploadServiceImage(s.id, e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-end gap-4">
                    <label className="text-xs font-bold text-white/60">
                      Price (₦)
                      <input
                        type="number"
                        min="0"
                        value={s.price}
                        onChange={(e) => editService(s.id, "price", e.target.value)}
                        className={`${inputClass} mt-1 w-32`}
                      />
                    </label>
                    <label className="text-xs font-bold text-white/60">
                      Minutes
                      <input
                        type="number"
                        min="5"
                        step="5"
                        value={s.duration}
                        onChange={(e) => editService(s.id, "duration", e.target.value)}
                        className={`${inputClass} mt-1 w-24`}
                      />
                    </label>
                    <button type="button" onClick={() => toggleService(s.id)} className={`${s.active ? ghostBtn : dangerBtn} h-[46px]`}>
                      {s.active ? "Active" : "Off"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <Panel title="Add a service" className="mt-8">
              <input
                key={newSvc.image ? "has-image" : "no-image"}
                type="file"
                accept="image/*"
                onChange={(e) => setNewSvc((v) => ({ ...v, image: e.target.files?.[0] || null }))}
                className="mb-4 block w-full text-sm text-white/70 file:mr-4 file:border-0 file:bg-[#fdb515] file:px-5 file:py-3 file:text-xs file:font-extrabold file:text-black"
              />
              <div className="grid gap-4 sm:grid-cols-4">
                <input
                  value={newSvc.name}
                  onChange={(e) => setNewSvc((v) => ({ ...v, name: e.target.value }))}
                  placeholder="Service name"
                  aria-label="Service name"
                  className={`${inputClass} sm:col-span-2`}
                />
                <input
                  type="number"
                  min="0"
                  value={newSvc.price}
                  onChange={(e) => setNewSvc((v) => ({ ...v, price: e.target.value }))}
                  placeholder="Price (₦)"
                  aria-label="Price"
                  className={inputClass}
                />
                <input
                  type="number"
                  min="5"
                  step="5"
                  value={newSvc.duration}
                  onChange={(e) => setNewSvc((v) => ({ ...v, duration: e.target.value }))}
                  placeholder="Minutes"
                  aria-label="Duration in minutes"
                  className={inputClass}
                />
              </div>
              <button
                type="button"
                onClick={addService}
                disabled={!newSvc.name.trim() || !Number(newSvc.price)}
                className={`${smallBtn} mt-4 inline-flex items-center gap-2 px-4 py-2.5`}
              >
                <Plus className="h-4 w-4" aria-hidden /> Add service
              </button>
            </Panel>
          </div>
        )}

        {/* ============================ SETTINGS ============================ */}
        {tab === "settings" && (
          <div>
            <Title sub="Your login details. Only you should know your password.">Settings</Title>

            <Panel title="Your account" className="mb-6 max-w-xl">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label="Name">{[me?.first_name, me?.last_name].filter(Boolean).join(" ")}</Field>
                <Field label="Email">{me?.email}</Field>
              </dl>
            </Panel>

            <Panel
              title="Change password"
              sub="Use at least 8 characters, and something nobody else can guess."
              className="max-w-xl"
            >
              <div className="space-y-4">
                <div>
                  <label htmlFor="pw-old" className={labelClass}>
                    Current password
                  </label>
                  <input
                    id="pw-old"
                    type={pwShow ? "text" : "password"}
                    autoComplete="current-password"
                    value={pwForm.old}
                    onChange={(e) => {
                      setPwForm((f) => ({ ...f, old: e.target.value }));
                      setPwError("");
                    }}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="pw-new" className={labelClass}>
                    New password
                  </label>
                  <input
                    id="pw-new"
                    type={pwShow ? "text" : "password"}
                    autoComplete="new-password"
                    value={pwForm.next}
                    onChange={(e) => {
                      setPwForm((f) => ({ ...f, next: e.target.value }));
                      setPwError("");
                    }}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="pw-again" className={labelClass}>
                    Type the new password again
                  </label>
                  <input
                    id="pw-again"
                    type={pwShow ? "text" : "password"}
                    autoComplete="new-password"
                    value={pwForm.again}
                    onChange={(e) => {
                      setPwForm((f) => ({ ...f, again: e.target.value }));
                      setPwError("");
                    }}
                    className={inputClass}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setPwShow((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-bold text-white/60 hover:text-white"
                >
                  {pwShow ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  {pwShow ? "Hide passwords" : "Show passwords"}
                </button>

                {pwError && (
                  <p role="alert" className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-300">
                    {pwError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={changePassword}
                  disabled={savingPw || !pwForm.old || !pwForm.next || !pwForm.again}
                  style={slant}
                  className={btnClass}
                >
                  {savingPw ? "Saving..." : "Change password"}
                </button>
              </div>
            </Panel>
          </div>
        )}
      </section>

      {/* ------------------------ Application review ------------------------ */}
      {openApp && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Review ${openApp.full_name}`}
          onClick={() => setOpenApp(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col border border-white/15 border-t-4 border-t-[#fdb515] bg-[#222225] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-[#131315] px-6 py-5">
              <div className="flex items-center gap-5">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center bg-[#fdb515] text-xl font-extrabold text-black">
                  {initials(openApp.full_name)}
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#fdb515]">
                    Barber application
                  </p>
                  <h3 className="mt-0.5 text-3xl font-bold italic text-white" style={serif}>
                    {openApp.full_name}
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span className={`inline-block px-3 py-1 text-xs font-extrabold ${APP_STATUS[openApp.status].cls}`}>
                      {APP_STATUS[openApp.status].label}
                    </span>
                    <span className="text-xs text-white/50">Applied {appDate(openApp.created_at)}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenApp(null)}
                aria-label="Close"
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/20 text-white transition hover:bg-white hover:text-black"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            {/* Body */}
            <div className="grid flex-1 gap-0 overflow-y-auto lg:grid-cols-5">
              {/* Left: facts */}
              <div className="space-y-6 border-b border-white/10 p-6 lg:col-span-2 lg:border-b-0 lg:border-r">
                <div>
                  <SectionLabel>Details</SectionLabel>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
                    <Field label="Experience">{openApp.years_of_experience}</Field>
                    <Field label="Phone">{openApp.phone}</Field>
                    <div className="col-span-2">
                      <Field label="Social media">{openApp.social_media}</Field>
                    </div>
                  </dl>
                </div>

                <div>
                  <SectionLabel>Specialty</SectionLabel>
                  <div className="flex flex-wrap gap-2">
                    {openApp.specialties.map((s) => (
                      <span key={s} className="bg-[#fdb515] px-3 py-1.5 text-xs font-extrabold text-black">
                        {SPECIALTY_LABEL[s] || s}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <SectionLabel>Contact</SectionLabel>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={whatsapp(openApp.phone)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-[#25d366] px-4 py-3 text-xs font-extrabold text-black transition hover:opacity-90"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                    </a>
                    <a
                      href={`tel:${openApp.phone}`}
                      className="inline-flex items-center justify-center gap-2 border border-white/25 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-white hover:text-black"
                    >
                      <Phone className="h-4 w-4" aria-hidden /> Call
                    </a>
                  </div>
                </div>

                {openApp.status !== "approved" && (
                  <div>
                    <SectionLabel>Barber login (to approve)</SectionLabel>
                    <p className="mb-3 text-xs text-white/50">
                      Approving moves {openApp.full_name} to Barbers. Set the email and password they will log in with.
                    </p>
                    <div className="space-y-2">
                      <input
                        type="email"
                        value={approveForm.email}
                        onChange={(e) => setApproveForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="Email"
                        aria-label="Barber email"
                        className={inputClass}
                      />
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={approveForm.password}
                        onChange={(e) => setApproveForm((f) => ({ ...f, password: e.target.value }))}
                        placeholder="Password (at least 8 characters)"
                        aria-label="Barber password"
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="app-note" className="mb-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/60">
                    <span className="h-3 w-1 bg-[#fdb515]" />
                    Your private note
                  </label>
                  <textarea
                    id="app-note"
                    rows={4}
                    value={appNote}
                    onChange={(e) => setAppNote(e.target.value)}
                    placeholder="Only you can see this"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Right: the work */}
              <div className="space-y-6 p-6 lg:col-span-3">
                <div>
                  <SectionLabel>Previous work ({openApp.photos.length})</SectionLabel>
                  {openApp.photos.length === 0 ? (
                    <p className="border border-dashed border-white/20 p-4 text-sm text-white/50">No photos uploaded.</p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {openApp.photos.map((p) => (
                        <li key={p.id} className="group relative aspect-square overflow-hidden border border-white/10 bg-[#131315]">
                          <a href={p.image} target="_blank" rel="noreferrer" aria-label="Open photo full size">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.image}
                              alt="Work sample"
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                            <span className="absolute inset-x-0 bottom-0 bg-black/70 py-1 text-center text-[10px] font-extrabold uppercase tracking-wider text-[#fdb515] opacity-0 transition group-hover:opacity-100">
                              Open full size
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {openApp.video && (
                  <div>
                    <SectionLabel>Video</SectionLabel>
                    <video src={openApp.video} controls className="max-h-80 w-full border border-white/10 bg-black object-contain" />
                  </div>
                )}
              </div>
            </div>

            {/* Decision bar */}
            <div className="grid grid-cols-2 gap-2 border-t border-white/10 bg-[#131315] px-6 py-4 sm:grid-cols-4">
              <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => reviewApplication(openApp.id, "rejected")}
                  className="border border-red-500/50 bg-red-500/10 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-red-300 transition hover:bg-red-600 hover:text-white"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => askDeleteApplication(openApp)}
                  className="border border-red-500 bg-red-600 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
              <button
                type="button"
                onClick={() => reviewApplication(openApp.id, "more_info")}
                className="border border-white/25 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-white hover:text-black"
              >
                Request more info
              </button>
              <button
                type="button"
                onClick={() => reviewApplication(openApp.id, "approved")}
                disabled={
                  approving ||
                  openApp.status === "approved" ||
                  !approveForm.email.includes("@") ||
                  approveForm.password.length < 8
                }
                className="bg-[#fdb515] px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --------------------------- Confirm dialog --------------------------- */}
      {confirm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          onClick={() => setConfirm(null)}
        >
          <div
            className="w-full max-w-md border border-white/15 border-t-4 border-t-[#fdb515] bg-[#222225] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-title" className="text-2xl font-bold italic text-white" style={serif}>
              {confirm.title}
            </h3>
            <p className="mt-2 text-sm text-white/70">{confirm.body}</p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="border border-white/25 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-white hover:text-black"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={() => {
                  confirm.run();
                  setConfirm(null);
                }}
                className="bg-red-600 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-red-700"
              >
                {confirm.label}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* -------------------------------- Toast -------------------------------- */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[70] flex max-w-sm items-center gap-3 border border-white/15 border-l-4 border-l-[#fdb515] bg-[#131315] px-5 py-3 text-sm font-bold text-white shadow-lg"
        >
          <Check className="h-4 w-4 shrink-0 text-[#fdb515]" aria-hidden />
          {toast}
          <button type="button" onClick={() => setToast("")} aria-label="Dismiss" className="ml-2 text-white/60 hover:text-white">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </main>
  );
};

export default AdminPage;