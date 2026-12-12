"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Check, FileText, ImagePlus, X } from "lucide-react";
import { api, errorText } from "@/app/lib/api";

const HEADER_IMAGE = "/background.jpg";

const MIN_PHOTOS = 10;
const MAX_PHOTOS = 15;
const MAX_PHOTO_MB = 5;
const MAX_VIDEO_MB = 50;
const MAX_RESUME_MB = 5;
const MAX_SPECIALTIES = 10;
const RESUME_TYPES = [".pdf", ".doc", ".docx"];

const EXPERIENCE = [
  "Less than 1 year",
  "1-2 years",
  "3-5 years",
  "6-10 years",
  "10+ years",
];

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

// Other roles you are hiring for. Each one shows as a card above the form.
// Example: { title: "Receptionist", details: "Front desk, bookings and customer care." }
const OPPORTUNITIES = [];

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const inputClass =
  "w-full border border-black/20 bg-white px-4 py-3 text-sm text-black outline-none transition placeholder:text-black/40 focus:border-[#fdb515] focus:ring-2 focus:ring-[#fdb515]/40";

const labelClass =
  "mb-2 block text-xs font-extrabold uppercase tracking-wider text-black";

const submitClass =
  "bg-[#fdb515] px-10 py-3.5 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-black hover:text-[#fdb515] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#fdb515] disabled:hover:text-black";

// One specialty per line. Numbers or dashes the person typed are removed.
const parseSpecialties = (text) =>
  text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, MAX_SPECIALTIES);

const BackButton = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="mb-4 text-xs font-extrabold uppercase tracking-wider text-black/60 transition hover:text-black"
  >
    &larr; Back
  </button>
);

const YesNoSelect = ({ id, label, value, onChange }) => (
  <div>
    <label htmlFor={id} className={labelClass}>
      {label}
    </label>
    <select id={id} value={value} onChange={onChange} className={inputClass}>
      <option value="">Select</option>
      {YES_NO.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);

const ChooseRole = ({ onPick }) => (
  <div className="py-6 text-center">
    <h2 className="text-2xl font-bold italic text-black sm:text-3xl" style={serif}>
      Are you a stylist?
    </h2>
    <p className="mx-auto mt-3 max-w-md text-sm text-black/70">
      Barbers and hair stylists apply here. Looking for another role? Explore
      our opportunities.
    </p>
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => onPick("stylist")}
        style={slant}
        className="bg-[#fdb515] px-8 py-4 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-black hover:text-[#fdb515]"
      >
        Yes, I am a stylist
      </button>
      <button
        type="button"
        onClick={() => onPick("other")}
        className="border-2 border-black px-8 py-4 text-xs font-extrabold uppercase tracking-wider text-black transition hover:bg-black hover:text-[#fdb515]"
      >
        No, explore opportunities
      </button>
    </div>
  </div>
);

const Received = () => (
  <div className="py-10 text-center">
    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fdb515] text-black">
      <Check className="h-8 w-8" aria-hidden />
    </span>
    <h2 className="mt-6 text-3xl font-bold italic text-black" style={serif}>
      Application received
    </h2>
    <p className="mx-auto mt-3 max-w-md text-sm text-black/70">
      Thank you for applying to Comfort Zone. We will review your application
      and contact you on the phone number you gave us.
    </p>
  </div>
);

const Opportunities = ({ onBack, onDone }) => {
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    role: "",
    location: "",
    about: "",
  });
  const [resume, setResume] = useState(null);
  const [resumeError, setResumeError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const updateField = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const onResumeChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setResumeError("");
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!RESUME_TYPES.some((ext) => name.endsWith(ext))) {
      setResumeError("Upload your resume as a PDF or Word file.");
      return;
    }
    if (file.size > MAX_RESUME_MB * 1024 * 1024) {
      setResumeError(`Your resume must be under ${MAX_RESUME_MB}MB.`);
      return;
    }
    setResume(file);
  };

  const phoneOk = form.phone.replace(/\D/g, "").length >= 10;

  const missing = [];
  if (form.full_name.trim().length < 2) missing.push("your full name");
  if (!phoneOk) missing.push("a valid phone number");
  if (form.role.trim().length < 2) missing.push("the role you want");
  if (form.location.trim().length < 2) missing.push("where you live");
  if (!resume) missing.push("your resume");

  const formOk = missing.length === 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!formOk || submitting) return;

    setSubmitting(true);
    setError("");

    const data = new FormData();
    data.append("full_name", form.full_name.trim());
    data.append("phone", form.phone.trim());
    data.append("role", form.role.trim());
    data.append("location", form.location.trim());
    data.append("about", form.about.trim());
    data.append("resume", resume);

    try {
      await api("/api/barbers/jobs/", { method: "POST", body: data });
      onDone();
    } catch (err) {
      if (err.status === 429) {
        setError("Too many applications from this connection. Please try again later.");
      } else {
        setError(errorText(err));
      }
    }
    setSubmitting(false);
  };

  return (
    <div>
      <BackButton onClick={onBack} />
      <h2 className="text-2xl font-bold italic text-black sm:text-3xl" style={serif}>
        Explore opportunities
      </h2>
      <p className="mt-2 text-sm text-black/70">
        Tell us the role you want, a little about yourself, and add your
        resume.
      </p>

      {OPPORTUNITIES.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {OPPORTUNITIES.map((item) => (
            <li key={item.title} className="flex flex-col border border-black/10 p-5">
              <h3 className="text-lg font-bold text-black">{item.title}</h3>
              <p className="mt-1 flex-1 text-sm text-black/70">{item.details}</p>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, role: item.title }))}
                className="mt-3 self-start text-xs font-extrabold uppercase tracking-wider text-[#c98a00] hover:underline"
              >
                Apply for this role
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} noValidate className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="o_name" className={labelClass}>
              Full name
            </label>
            <input
              id="o_name"
              type="text"
              value={form.full_name}
              onChange={updateField("full_name")}
              placeholder="Your name"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="o_phone" className={labelClass}>
              Phone number
            </label>
            <input
              id="o_phone"
              type="tel"
              value={form.phone}
              onChange={updateField("phone")}
              placeholder="080..."
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="o_role" className={labelClass}>
            Role applying for
          </label>
          <input
            id="o_role"
            type="text"
            list="role-suggestions"
            value={form.role}
            onChange={updateField("role")}
            placeholder="e.g. Receptionist"
            className={inputClass}
          />
          <datalist id="role-suggestions">
            {OPPORTUNITIES.map((item) => (
              <option key={item.title} value={item.title} />
            ))}
          </datalist>
        </div>

        <div>
          <label htmlFor="o_location" className={labelClass}>
            Location where you reside
          </label>
          <input
            id="o_location"
            type="text"
            value={form.location}
            onChange={updateField("location")}
            placeholder="e.g. Ikorodu, Lagos"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="o_about" className={labelClass}>
            About you (optional)
          </label>
          <textarea
            id="o_about"
            rows={4}
            value={form.about}
            onChange={updateField("about")}
            placeholder="Your experience and why you want this role."
            className={inputClass}
          />
        </div>

        <div>
          <span className={labelClass}>Add your resume</span>
          {resume ? (
            <div className="flex items-center gap-3 border border-black/15 bg-[#faf6ec] px-4 py-3">
              <FileText className="h-5 w-5 shrink-0 text-[#c98a00]" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-black">
                {resume.name}
              </span>
              <button
                type="button"
                onClick={() => setResume(null)}
                className="text-xs font-extrabold uppercase tracking-wider text-red-600 hover:underline"
              >
                Remove
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 border-2 border-dashed border-black/30 px-4 py-6 text-sm font-bold text-black transition hover:border-[#fdb515] hover:bg-[#fdb515]/10">
              <FileText className="h-5 w-5 text-[#c98a00]" aria-hidden />
              Add resume
              <input
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={onResumeChange}
                className="sr-only"
              />
            </label>
          )}
          <p className="mt-1 text-[11px] text-black/50">
            Required. PDF or Word file, under {MAX_RESUME_MB}MB.
          </p>
          {resumeError && (
            <p className="mt-1 text-sm font-semibold text-red-600">{resumeError}</p>
          )}
        </div>

        {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

        <div className="flex flex-col items-end gap-2">
          <button type="submit" disabled={!formOk || submitting} style={slant} className={submitClass}>
            {submitting ? "Sending..." : "Submit application"}
          </button>
          {!formOk && (
            <p className="text-right text-[11px] text-black/50">
              Still needed: {missing.join(", ")}.
            </p>
          )}
        </div>
      </form>
    </div>
  );
};

const CareersPage = () => {
  const [path, setPath] = useState(null);
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    years_of_experience: "",
    social_media: "",
    location: "",
    currently_working: "",
    willing_to_relocate: "",
  });
  const [specialtyText, setSpecialtyText] = useState("");
  const [photos, setPhotos] = useState([]);
  const [video, setVideo] = useState(null);
  const [fileError, setFileError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const previews = useMemo(
    () => photos.map((file) => URL.createObjectURL(file)),
    [photos]
  );

  useEffect(() => {
    return () => previews.forEach((url) => URL.revokeObjectURL(url));
  }, [previews]);

  const updateField = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const specialtyList = parseSpecialties(specialtyText);

  const onPhotosChange = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    setFileError("");

    const valid = [];
    for (const file of picked) {
      if (!file.type.startsWith("image/")) {
        setFileError("Only image files are allowed for photos.");
        continue;
      }
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
        setFileError(`Each photo must be under ${MAX_PHOTO_MB}MB.`);
        continue;
      }
      valid.push(file);
    }

    setPhotos((current) => {
      const merged = [...current, ...valid];
      if (merged.length > MAX_PHOTOS) {
        setFileError(`You can upload at most ${MAX_PHOTOS} photos.`);
      }
      return merged.slice(0, MAX_PHOTOS);
    });
  };

  const removePhoto = (index) =>
    setPhotos((current) => current.filter((_, i) => i !== index));

  const onVideoChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setFileError("");
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setFileError("Please choose a video file.");
      return;
    }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      setFileError(`Video must be under ${MAX_VIDEO_MB}MB.`);
      return;
    }
    setVideo(file);
  };

  const phoneOk = form.phone.replace(/\D/g, "").length >= 10;
  const photosLeft = MIN_PHOTOS - photos.length;

  const missing = [];
  if (form.full_name.trim().length < 2) missing.push("your full name");
  if (!phoneOk) missing.push("a valid phone number");
  if (form.years_of_experience === "") missing.push("years of experience");
  if (specialtyList.length === 0) missing.push("your areas of specialty");
  if (form.location.trim().length < 2) missing.push("where you live");
  if (form.currently_working === "") missing.push("if you are presently working");
  if (form.willing_to_relocate === "") missing.push("if you can relocate within Lagos");
  if (photosLeft > 0) missing.push(`${photosLeft} more photo${photosLeft === 1 ? "" : "s"}`);
  if (!video) missing.push("a video");

  const formOk = missing.length === 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!formOk || submitting) return;

    setSubmitting(true);
    setError("");

    const data = new FormData();
    data.append("full_name", form.full_name.trim());
    data.append("phone", form.phone.trim());
    data.append("years_of_experience", form.years_of_experience);
    data.append("social_media", form.social_media.trim());
    data.append("location", form.location.trim());
    data.append("currently_working", form.currently_working);
    data.append("willing_to_relocate", form.willing_to_relocate);
    specialtyList.forEach((s) => data.append("specialties", s.slice(0, 100)));
    photos.forEach((file) => data.append("photos", file));
    data.append("video", video);

    try {
      await api("/api/barbers/applications/", { method: "POST", body: data });
      setDone(true);
    } catch (err) {
      if (err.status === 429) {
        setError("Too many applications from this connection. Please try again later.");
      } else {
        setError(errorText(err));
      }
    }
    setSubmitting(false);
  };

  return (
    <main>
      <section className="relative flex min-h-[50vh] items-center justify-center overflow-hidden border-b-4 border-[#fdb515] bg-black px-6 pb-16 pt-32 text-center text-white">
        <Image
          src={HEADER_IMAGE}
          alt=""
          fill
          priority
          sizes="100vw"
          quality={90}
          className="object-cover"
        />

        <div className="relative z-10">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-[#fdb515] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            Careers
          </p>
          <h1
            className="mt-3 text-5xl font-bold italic drop-shadow-[0_3px_10px_rgba(0,0,0,0.9)] sm:text-7xl"
            style={serif}
          >
            Join Our <span className="text-[#fdb515]">Team</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] sm:text-lg">
            Whether you are a barber, a stylist or looking for another role,
            tell us about yourself and show us your work.
          </p>
        </div>
      </section>

      <section className="bg-[#faf6ec] px-6 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl border border-black/10 bg-white p-6 sm:p-10">
          {done ? (
            <Received />
          ) : path === null ? (
            <ChooseRole onPick={setPath} />
          ) : path === "other" ? (
            <Opportunities onBack={() => setPath(null)} onDone={() => setDone(true)} />
          ) : (
            <form onSubmit={submit} noValidate>
              <BackButton onClick={() => setPath(null)} />
              <h2 className="text-2xl font-bold italic text-black sm:text-3xl" style={serif}>
                Stylist application
              </h2>

              <div className="mt-6 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="full_name" className={labelClass}>
                      Full name
                    </label>
                    <input
                      id="full_name"
                      type="text"
                      value={form.full_name}
                      onChange={updateField("full_name")}
                      placeholder="Your name"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="phone" className={labelClass}>
                      Phone number
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      value={form.phone}
                      onChange={updateField("phone")}
                      placeholder="080..."
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="location" className={labelClass}>
                    Location where you reside
                  </label>
                  <input
                    id="location"
                    type="text"
                    value={form.location}
                    onChange={updateField("location")}
                    placeholder="e.g. Ikorodu, Lagos"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="experience" className={labelClass}>
                    Years of experience
                  </label>
                  <select
                    id="experience"
                    value={form.years_of_experience}
                    onChange={updateField("years_of_experience")}
                    className={inputClass}
                  >
                    <option value="">Select years</option>
                    {EXPERIENCE.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <YesNoSelect
                    id="working"
                    label="Are you presently working?"
                    value={form.currently_working}
                    onChange={updateField("currently_working")}
                  />
                  <YesNoSelect
                    id="relocate"
                    label="Willing to relocate within Lagos?"
                    value={form.willing_to_relocate}
                    onChange={updateField("willing_to_relocate")}
                  />
                </div>

                <div>
                  <label htmlFor="specialties" className={labelClass}>
                    Your areas of specialty
                  </label>
                  <textarea
                    id="specialties"
                    rows={5}
                    value={specialtyText}
                    onChange={(e) => setSpecialtyText(e.target.value)}
                    placeholder={"1. \n2. \n3. \n4. "}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-black/50">
                    List them one per line, for example fades, beard shaping or
                    kids haircuts. Up to {MAX_SPECIALTIES}.
                  </p>
                </div>

                <div>
                  <span className={labelClass}>
                    Upload your work (minimum {MIN_PHOTOS} photos)
                  </span>

                  {previews.length > 0 && (
                    <ul className="mb-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
                      {previews.map((url, i) => (
                        <li key={url} className="relative aspect-square">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`Work ${i + 1}`}
                            className="h-full w-full border border-black/10 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removePhoto(i)}
                            aria-label={`Remove photo ${i + 1}`}
                            className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black text-white hover:bg-red-600"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {photos.length < MAX_PHOTOS && (
                    <label className="flex cursor-pointer items-center justify-center gap-2 border-2 border-dashed border-black/30 px-4 py-6 text-sm font-bold text-black transition hover:border-[#fdb515] hover:bg-[#fdb515]/10">
                      <ImagePlus className="h-5 w-5 text-[#c98a00]" aria-hidden />
                      Choose photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={onPhotosChange}
                        className="sr-only"
                      />
                    </label>
                  )}
                  <p className="mt-1 text-[11px] text-black/50">
                    {photos.length} added. Minimum {MIN_PHOTOS}, maximum{" "}
                    {MAX_PHOTOS}. Each photo under {MAX_PHOTO_MB}MB.
                  </p>
                </div>

                <div>
                  <label htmlFor="video" className={labelClass}>
                    Video of your work
                  </label>
                  <input
                    id="video"
                    type="file"
                    accept="video/*"
                    onChange={onVideoChange}
                    className={inputClass}
                  />
                  {video && (
                    <p className="mt-2 flex items-center gap-2 text-sm text-black/70">
                      {video.name}
                      <button
                        type="button"
                        onClick={() => setVideo(null)}
                        className="text-xs font-extrabold uppercase tracking-wider text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-black/50">
                    Required. Under {MAX_VIDEO_MB}MB.
                  </p>
                </div>

                <div>
                  <label htmlFor="social" className={labelClass}>
                    Social media (Instagram / TikTok)
                  </label>
                  <input
                    id="social"
                    type="text"
                    value={form.social_media}
                    onChange={updateField("social_media")}
                    placeholder="@yourhandle"
                    className={inputClass}
                  />
                </div>

                {fileError && (
                  <p className="text-sm font-semibold text-red-600">{fileError}</p>
                )}
                {error && (
                  <p className="text-sm font-semibold text-red-600">{error}</p>
                )}
              </div>

              <div className="mt-10 flex flex-col items-end gap-2">
                <button
                  type="submit"
                  disabled={!formOk || submitting}
                  style={slant}
                  className={submitClass}
                >
                  {submitting ? "Sending..." : "Submit application"}
                </button>
                {!formOk && (
                  <p className="text-right text-[11px] text-black/50">
                    Still needed: {missing.join(", ")}.
                  </p>
                )}
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
};

export default CareersPage;