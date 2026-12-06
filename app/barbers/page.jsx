"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "../lib/api";
import { Camera, Check } from "lucide-react";

// The route for MyBarberProfileView in your barbers urls.py. Change it if yours differs.
const PROFILE_URL = "/api/barbers/me/";

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const inputClass =
  "w-full border border-white/15 bg-[#1c1c1e] px-4 py-3 text-sm text-white outline-none transition [color-scheme:dark] placeholder:text-white/35 focus:border-[#fdb515] focus:ring-1 focus:ring-[#fdb515]";
const labelClass = "mb-2 block text-[11px] font-extrabold uppercase tracking-[0.15em] text-white/60";

const initials = (name) =>
  (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const Fact = ({ label, children }) => (
  <div>
    <dt className="text-[10px] font-extrabold uppercase tracking-[0.15em] text-white/45">{label}</dt>
    <dd className="mt-1 text-sm font-bold text-white">{children || "-"}</dd>
  </div>
);

// A barber's own profile: they can change their photo and bio.
// Name, email and phone are set by the shop owner, so they are read only here.
const BarberProfile = () => {
  const [profile, setProfile] = useState(null);
  const [bio, setBio] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ text: "", error: false });

  useEffect(() => {
    api(PROFILE_URL, { auth: true })
      .then((p) => {
        setProfile(p);
        setBio(p.bio || "");
      })
      .catch((err) => setMessage({ text: errorText(err), error: true }));
  }, []);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const pickPhoto = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setMessage({ text: "", error: false });
  };

  const dirty = profile && (bio !== (profile.bio || "") || file);

  const save = async () => {
    setSaving(true);
    setMessage({ text: "", error: false });
    try {
      const form = new FormData();
      form.append("bio", bio.trim());
      if (file) form.append("photo", file);
      const updated = await api(PROFILE_URL, { method: "PATCH", auth: true, body: form });
      setProfile(updated);
      setBio(updated.bio || "");
      setFile(null);
      setPreview("");
      setMessage({ text: "Profile saved. Customers see it on the booking page.", error: false });
    } catch (err) {
      setMessage({ text: errorText(err), error: true });
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div className="animate-pulse space-y-3 border border-white/10 bg-[#262629] p-6">
        <div className="h-24 w-24 bg-white/10" />
        <div className="h-4 w-1/3 bg-white/10" />
        {message.text && <p className="text-sm text-red-300">{message.text}</p>}
      </div>
    );
  }

  const name = `${profile.first_name} ${profile.last_name}`.trim();
  const photo = preview || profile.photo;

  return (
    <section className="border border-white/10 border-t-2 border-t-[#fdb515] bg-[#262629] p-6 text-white">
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
          <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-[#fdb515]">My profile</p>
          <h2 className="mt-0.5 text-3xl font-bold italic" style={serif}>
            {name}
          </h2>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 border border-white/25 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-white hover:text-black">
            <Camera className="h-4 w-4" aria-hidden />
            {photo ? "Change photo" : "Add photo"}
            <input type="file" accept="image/*" onChange={pickPhoto} className="sr-only" />
          </label>
        </div>
      </div>

      <dl className="mt-6 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2">
        <Fact label="Email">{profile.email}</Fact>
        <Fact label="Phone">{profile.phone}</Fact>
      </dl>

      <div className="mt-6">
        <label htmlFor="barber-bio" className={labelClass}>
          About me
        </label>
        <textarea
          id="barber-bio"
          rows={5}
          maxLength={500}
          value={bio}
          onChange={(e) => {
            setBio(e.target.value);
            setMessage({ text: "", error: false });
          }}
          placeholder="Tell customers about your style and experience"
          className={inputClass}
        />
        <p className="mt-1 text-right text-xs text-white/40">{bio.length}/500</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving}
          className="bg-[#fdb515] px-8 py-3 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? "Saving..." : "Save profile"}
        </button>
        {message.text && (
          <p className={`inline-flex items-center gap-2 text-sm font-bold ${message.error ? "text-red-300" : "text-emerald-300"}`}>
            {!message.error && <Check className="h-4 w-4" aria-hidden />}
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
};

export default BarberProfile;