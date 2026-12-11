"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, clearTokens, errorText, getTokens } from "@/app/lib/api";
import { Check, Clock, LogOut, MapPin, User } from "lucide-react";

// The route that records today's attendance. Change it if your backend uses another one.
const ATTENDANCE_URL = "/api/auth/attendance/today/";

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const clockLabel = (iso) =>
  new Date(iso).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" });

const greeting = (date) => {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const shiftLabel = (iso, now) => {
  const mins = Math.max(0, Math.floor((now - new Date(iso)) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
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

const Fact = ({ label, value }) => (
  <li className="border border-white/10 bg-[#262629] px-4 py-4">
    <span className="block text-[11px] font-bold uppercase tracking-[0.15em] text-white/50">{label}</span>
    <span className="mt-2 block text-xl font-extrabold text-white">{value}</span>
  </li>
);

const BarberDashboard = () => {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [signedInAt, setSignedInAt] = useState(null);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(null);

  const logout = () => {
    clearTokens();
    try {
      localStorage.removeItem("user");
    } catch {}
    router.replace("/main-access");
  };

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

    api(ATTENDANCE_URL, { auth: true })
      .then((a) => setSignedInAt(a?.signed_in_at || null))
      .catch((err) => {
        if (err?.status === 401) logout();
        else setSignedInAt(null);
      })
      .finally(() => setLoading(false));

    const tick = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(tick);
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

  if (!user || !now) return null;

  const name = user.first_name || user.username || "Barber";
  const on = Boolean(signedInAt);

  return (
    <main className="min-h-screen bg-[#1c1c1e] pb-16 pt-28 text-white">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-white/50">
              {now.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="mt-1 text-3xl font-bold italic sm:text-5xl" style={serif}>
              {greeting(now)}, <span className="text-[#fdb515]">{name}</span>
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

        {/* Attendance hero */}
        <section
          className={`mt-8 border-l-4 p-6 sm:p-10 ${
            on ? "border-emerald-400 bg-emerald-400/10" : "border-[#fdb515] bg-[#262629]"
          }`}
        >
          <p
            className={`flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.25em] ${
              on ? "text-emerald-300" : "text-[#fdb515]"
            }`}
          >
            {on ? <Check className="h-4 w-4" aria-hidden /> : <Clock className="h-4 w-4" aria-hidden />}
            {on ? "On shift" : "Attendance"}
          </p>

          {loading ? (
            <p className="mt-4 text-sm text-white/60">Checking your attendance...</p>
          ) : on ? (
            <>
              <p className="mt-4 text-5xl font-extrabold leading-none sm:text-7xl">{shiftLabel(signedInAt, now)}</p>
              <p className="mt-3 text-base text-white/70">
                You signed in at <span className="font-extrabold text-white">{clockLabel(signedInAt)}</span>. Have a
                great shift.
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-5xl">You have not signed in today.</h2>
              <p className="mt-3 max-w-md text-base text-white/70">
                Tap the button when you reach the shop. Your sign-in time and place are saved for the owner.
              </p>
              <button
                type="button"
                onClick={signIn}
                disabled={signing}
                style={slant}
                className="mt-8 w-full bg-[#fdb515] px-12 py-5 text-base font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:opacity-50 sm:w-auto"
              >
                {signing ? "Please wait..." : "Sign in for today"}
              </button>
              <p className="mt-4 flex items-center gap-2 text-xs text-white/50">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Turn on your phone location so we can confirm you are at the shop.
              </p>
            </>
          )}
        </section>

        {error && (
          <p role="alert" className="mt-4 border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-bold text-red-300">
            {error}
          </p>
        )}

        {/* Facts */}
        <ul className="mt-4 grid grid-cols-3 gap-3">
          <Fact label="Today" value={now.toLocaleDateString("en-NG", { weekday: "short", day: "numeric" })} />
          <Fact label="Signed in" value={on ? clockLabel(signedInAt) : "Not yet"} />
          <Fact label="Shift" value={on ? shiftLabel(signedInAt, now) : "0m"} />
        </ul>

        {/* Profile */}
        <Link
          href="/barbers"
          className="mt-4 flex items-center justify-between gap-4 border border-white/10 bg-[#262629] px-5 py-4 transition hover:border-[#fdb515]"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center bg-white/10 text-[#fdb515]">
              <User className="h-5 w-5" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-extrabold">My profile</span>
              <span className="block text-xs text-white/50">Change your photo and bio</span>
            </span>
          </span>
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#fdb515]">Open</span>
        </Link>

        <p className="mt-6 text-center text-xs text-white/40">
          Bookings are accepted on the shop tablet, so they do not show here.
        </p>
      </div>
    </main>
  );
};

export default BarberDashboard;