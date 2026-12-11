"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, clearTokens, errorText, getTokens } from "@/app/lib/api";
import {
  Camera,
  Check,
  Clock,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  MapPin,
  Trash2,
  Upload,
  User,
} from "lucide-react";

const ATTENDANCE_URL = "/api/auth/attendance/today/";
const CLOCK_URL = "/api/auth/attendance";
const GALLERY_URL = "/api/gallery/mine/";
const PROFILE_URL = "/api/barbers/me/";

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const inputClass =
  "w-full border border-white/15 bg-[#1c1c1e] px-4 py-3 text-sm text-white outline-none transition [color-scheme:dark] placeholder:text-white/35 focus:border-[#fdb515] focus:ring-1 focus:ring-[#fdb515]";
const labelClass = "mb-2 block text-[11px] font-extrabold uppercase tracking-[0.15em] text-white/60";
const btnClass =
  "bg-[#fdb515] px-8 py-3 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "gallery", label: "Gallery", icon: ImagePlus },
  { id: "profile", label: "Profile", icon: User },
];

const GALLERY_STATUS = {
  pending: { label: "Waiting for approval", cls: "bg-amber-400/15 text-amber-300" },
  approved: { label: "Live on the website", cls: "bg-emerald-400/15 text-emerald-300" },
  rejected: { label: "Not approved", cls: "bg-red-400/15 text-red-300" },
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

const getLocation = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 12000 }
    );
  });

const Title = ({ children, sub }) => (
  <div className="mb-6 border-b border-white/10 pb-5">
    <h2 className="text-3xl font-bold italic text-white" style={serif}>
      {children}
    </h2>
    {sub && <p className="mt-1 text-sm text-white/55">{sub}</p>}
  </div>
);

const Tile = ({ label, value, note }) => (
  <li className="border border-white/10 border-l-2 border-l-[#fdb515] bg-[#262629] p-4">
    <span className="block text-[11px] font-bold uppercase tracking-[0.15em] text-white/50">{label}</span>
    <span className="mt-2 block text-2xl font-extrabold text-white">{value}</span>
    {note && <span className="mt-1 block text-xs text-white/50">{note}</span>}
  </li>
);

/* ------------------------------------------------------------------ */
/* OVERVIEW: clock in and out                                          */
/* ------------------------------------------------------------------ */

const Overview = ({ name, today, fetchedAt, now, busy, error, onClock }) => {
  const signedIn = Boolean(today?.signed_in_at);
  const onShift = Boolean(today?.clocked_in);
  const liveMinutes =
    (today?.worked_minutes || 0) + (onShift ? Math.max(0, Math.floor((now - fetchedAt) / 60000)) : 0);

  const confirmOut = () => {
    if (window.confirm("Clock out now? Your time out will be saved for the owner.")) onClock("clock-out");
  };

  return (
    <div>
      <Title sub={now.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}>
        {greeting(now)}, <span className="text-[#fdb515]">{name}</span>
      </Title>

      <section
        className={`border-l-4 p-6 sm:p-10 ${
          onShift ? "border-emerald-400 bg-emerald-400/10" : "border-[#fdb515] bg-[#262629]"
        }`}
      >
        <p
          className={`flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.25em] ${
            onShift ? "text-emerald-300" : "text-[#fdb515]"
          }`}
        >
          {onShift ? <Check className="h-4 w-4" aria-hidden /> : <Clock className="h-4 w-4" aria-hidden />}
          {onShift ? "At work" : signedIn ? "Clocked out" : "Attendance"}
        </p>

        {!today ? (
          <p className="mt-4 text-sm text-white/60">Checking your attendance...</p>
        ) : onShift ? (
          <>
            <p className="mt-4 text-5xl font-extrabold leading-none sm:text-7xl">{durationLabel(liveMinutes)}</p>
            <p className="mt-3 text-base text-white/70">
              worked today. You clocked in at{" "}
              <span className="font-extrabold text-white">{clockLabel(today.signed_in_at)}</span>.
            </p>
            <button
              type="button"
              onClick={confirmOut}
              disabled={busy}
              style={slant}
              className="mt-8 w-full bg-white px-12 py-5 text-base font-extrabold uppercase tracking-wider text-black transition hover:bg-[#fdb515] disabled:opacity-50 sm:w-auto"
            >
              {busy ? "Please wait..." : "Clock out"}
            </button>
          </>
        ) : signedIn ? (
          <>
            <p className="mt-4 text-4xl font-extrabold leading-tight sm:text-6xl">{durationLabel(liveMinutes)} worked</p>
            <p className="mt-3 text-base text-white/70">
              You clocked out at{" "}
              <span className="font-extrabold text-white">
                {today.signed_out_at ? clockLabel(today.signed_out_at) : "-"}
              </span>
              . See you next time.
            </p>
            <button
              type="button"
              onClick={() => onClock("clock-in")}
              disabled={busy}
              className="mt-8 border border-white/25 px-8 py-3 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-white hover:text-black disabled:opacity-50"
            >
              {busy ? "Please wait..." : "Clock in again"}
            </button>
          </>
        ) : (
          <>
            <h3 className="mt-4 text-3xl font-extrabold leading-tight sm:text-5xl">You have not clocked in today.</h3>
            <p className="mt-3 max-w-md text-base text-white/70">
              Tap the button when you reach the shop. The owner sees your time in and your time out.
            </p>
            <button
              type="button"
              onClick={() => onClock("clock-in")}
              disabled={busy}
              style={slant}
              className="mt-8 w-full bg-[#fdb515] px-12 py-5 text-base font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:opacity-50 sm:w-auto"
            >
              {busy ? "Please wait..." : "Clock in"}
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

      <ul className="mt-4 grid grid-cols-3 gap-3">
        <Tile label="Clocked in" value={today?.signed_in_at ? clockLabel(today.signed_in_at) : "Not yet"} />
        <Tile
          label="Clocked out"
          value={onShift ? "Still in" : today?.signed_out_at ? clockLabel(today.signed_out_at) : "-"}
        />
        <Tile label="Time worked" value={today ? durationLabel(liveMinutes) : "-"} />
      </ul>

      <p className="mt-6 text-xs text-white/40">
        Bookings are accepted on the shop tablet, so they do not show here.
      </p>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* GALLERY: upload pictures for the owner to approve                   */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* PROFILE: photo and bio                                              */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* THE PAGE                                                            */
/* ------------------------------------------------------------------ */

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
  const [toast, setToast] = useState("");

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

        <button
          type="button"
          onClick={logout}
          className="mt-auto hidden items-center gap-3 border-t border-white/10 px-6 py-4 text-left text-sm font-bold text-white/60 transition hover:text-white lg:flex"
        >
          <LogOut className="h-4 w-4" aria-hidden /> Log out
        </button>
      </aside>

      <section className="min-w-0 flex-1 px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl">
          {tab === "overview" && (
            <Overview
              name={name}
              today={today}
              fetchedAt={fetchedAt || now}
              now={now}
              busy={busy}
              error={error}
              onClock={clock}
            />
          )}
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