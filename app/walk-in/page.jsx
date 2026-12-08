"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, getTokens, clearTokens, guestSignIn, errorText } from "@/app/lib/api";
import { Clock, ShieldCheck } from "lucide-react";

const NOTICE = 5;

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };

const inputClass =
  "w-full border border-black/20 bg-white px-4 py-3 text-sm text-black outline-none transition placeholder:text-black/40 focus:border-[#fdb515] focus:ring-2 focus:ring-[#fdb515]/40";
const labelClass =
  "mb-2 block text-xs font-extrabold uppercase tracking-wider text-black";

const pad = (n) => String(n).padStart(2, "0");
const money = (n) => `₦${n.toLocaleString("en-US")}`;

const nowSlot = () => {
  const now = new Date();
  const minutes =
    Math.ceil((now.getHours() * 60 + now.getMinutes() + NOTICE) / 5) * 5;
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    minutes,
    time: `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`,
  };
};

const WalkInPage = () => {
  const [services, setServices] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [service, setService] = useState(null);
  const [details, setDetails] = useState({ name: "", phone: "", email: "" });
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [needLogin, setNeedLogin] = useState(false);

  useEffect(() => {
    api("/api/services/")
      .then((list) =>
        setServices(
          list
            .filter((s) => !/home/i.test(s.name))
            .map((s) => ({
              id: s.id,
              name: s.name,
              price: Number(s.price),
              duration: s.duration_minutes,
            }))
        )
      )
      .catch(() => setServices([]))
      .finally(() => setLoaded(true));
    try {
      const user = JSON.parse(localStorage.getItem("user") || "null");
      if (user) {
        setDetails({
          name: `${user.first_name} ${user.last_name}`.trim(),
          phone: user.phone || "",
          email: user.email || "",
        });
      }
    } catch (e) {
      return;
    }
  }, []);

  const updateDetail = (field) => (e) =>
    setDetails((d) => ({ ...d, [field]: e.target.value }));

  const phoneOk = details.phone.replace(/\D/g, "").length >= 10;
  const emailOk = /^\S+@\S+\.\S+$/.test(details.email.trim());
  const detailsOk = details.name.trim().length > 1 && phoneOk && emailOk;
  const canPay = Boolean(service && detailsOk);

  const pay = async () => {
    const slot = nowSlot();
    setPaying(true);
    setError("");
    setNeedLogin(false);
    let booking = null;
    try {
      if (!getTokens()) {
        await guestSignIn({
          name: details.name.trim(),
          phone: details.phone.trim(),
          email: details.email.trim(),
        });
      }
      booking = await api("/api/bookings/", {
        method: "POST",
        auth: true,
        body: {
          service: service.id,
          date: slot.date,
          start_time: `${slot.time}:00`,
          notes: "Walk-in customer",
        },
      });
      const init = await api("/api/payments/initialize/", {
        method: "POST",
        auth: true,
        body: { booking: booking.id },
      });
      window.location.href = init.authorization_url;
    } catch (err) {
      if (booking) {
        await api(`/api/bookings/${booking.id}/cancel/`, {
          method: "POST",
          auth: true,
        }).catch(() => null);
      }
      if (err.status === 409) setNeedLogin(true);
      if (err.status === 401) {
        clearTokens();
        setError("Your session expired. Please tap Pay again.");
      } else {
        setError(errorText(err));
      }
      setPaying(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#faf6ec] px-6 pb-16 pt-32">
      <div className="mx-auto max-w-xl border border-black/10 bg-white p-6 sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-[#c98a00]">
          Walk-in
        </p>
        <h1 className="mt-2 text-3xl font-bold italic text-black sm:text-4xl" style={serif}>
          Choose your service
        </h1>

        {!loaded && <p className="mt-6 text-sm text-black/60">Loading services...</p>}

        {loaded && services.length === 0 && (
          <p className="mt-6 text-sm font-semibold text-red-600">
            We could not load our services. Please refresh and try again.
          </p>
        )}

        <ul className="mt-6 space-y-3">
          {services.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setService(s)}
                className={`flex w-full items-center justify-between gap-4 border-2 p-5 text-left transition ${
                  service?.id === s.id
                    ? "border-[#fdb515] bg-[#fdb515]/10"
                    : "border-black/10 hover:border-black/40"
                }`}
              >
                <span>
                  <span className="block text-base font-extrabold uppercase tracking-wide text-black">
                    {s.name}
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-sm text-black/60">
                    <Clock className="h-4 w-4 text-[#c98a00]" aria-hidden />
                    {s.duration} min
                  </span>
                </span>
                <span className="shrink-0 bg-[#fdb515] px-3 py-1 text-sm font-extrabold text-black">
                  {money(s.price)}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <h2 className="mt-10 text-2xl font-bold italic text-black" style={serif}>
          Your details
        </h2>

        <div className="mt-5 space-y-5">
          <div>
            <label htmlFor="name" className={labelClass}>
              Full name
            </label>
            <input
              id="name"
              type="text"
              value={details.name}
              onChange={updateDetail("name")}
              placeholder="Your name"
              className={inputClass}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="phone" className={labelClass}>
                Phone number
              </label>
              <input
                id="phone"
                type="tel"
                value={details.phone}
                onChange={updateDetail("phone")}
                placeholder="080..."
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>
                Email
              </label>
              <input
                id="email"
                type="email"
                value={details.email}
                onChange={updateDetail("email")}
                placeholder="you@email.com"
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-black/50">Your receipt is sent here.</p>
            </div>
          </div>
        </div>

        {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

        {needLogin && (
          <Link
            href="/main-access?next=/walk-in"
            className="mt-2 inline-block text-xs font-extrabold uppercase tracking-wider text-[#c98a00] underline underline-offset-4 hover:text-black"
          >
            Log in
          </Link>
        )}

        <button
          type="button"
          disabled={!canPay || paying}
          onClick={pay}
          className="mt-8 w-full bg-[#fdb515] px-10 py-4 text-sm font-extrabold uppercase tracking-wider text-black transition hover:bg-black hover:text-[#fdb515] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#fdb515] disabled:hover:text-black"
        >
          {paying ? "Please wait..." : service ? `Pay ${money(service.price)}` : "Choose a service"}
        </button>

        <p className="mt-4 flex items-start gap-2 text-xs text-black/60">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#c98a00]" aria-hidden />
          Secure payment by Paystack. Pay by QR code, bank transfer, card or USSD.
          We hold your time for 10 minutes after you tap Pay.
        </p>
      </div>
    </main>
  );
};

export default WalkInPage;