"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CreditCard, ScanLine, Scissors, ShieldCheck } from "lucide-react";

const PAY_URL = "https://comfortzonesalon.net/walk-in";

const serif = { fontFamily: "'Playfair Display', Georgia, serif" };
const slant = { clipPath: "polygon(4% 0, 100% 0, 96% 100%, 0 100%)" };

const STEPS = [
  { icon: ScanLine, label: "Scan" },
  { icon: Scissors, label: "Choose your style" },
  { icon: CreditCard, label: "Pay" },
];

const StyledQr = ({ value, size }) => {
  const box = useRef(null);

  useEffect(() => {
    let cancelled = false;
    import("qr-code-styling").then(({ default: QRCodeStyling }) => {
      if (cancelled || !box.current) return;
      const qr = new QRCodeStyling({
        width: size,
        height: size,
        type: "svg",
        data: value,
        margin: 0,
        qrOptions: { errorCorrectionLevel: "H" },
        dotsOptions: { type: "rounded", color: "#111111" },
        cornersSquareOptions: { type: "extra-rounded", color: "#111111" },
        cornersDotOptions: { type: "dot", color: "#111111" },
        backgroundOptions: { color: "#ffffff" },
      });
      box.current.innerHTML = "";
      qr.append(box.current);
    });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  return (
    <div
      ref={box}
      className="mx-auto flex justify-center"
      style={{ width: size, height: size }}
    />
  );
};

const PayQr = () => (
  <section className="bg-black px-6 py-16 text-white sm:py-24">
    <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
      <div className="text-center md:text-left">
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-[#fdb515]">
          Walk-in customers
        </p>
        <h2 className="mt-3 text-4xl font-bold italic sm:text-5xl" style={serif}>
          Scan to <span className="text-[#fdb515]">book &amp; pay</span>
        </h2>
        <p className="mx-auto mt-4 max-w-md text-base text-white/70 md:mx-0">
          Point your phone camera at the code, choose your style and pay securely
          by card, bank transfer or USSD. No account needed.
        </p>

        <ul className="mt-8 flex flex-wrap justify-center gap-6 md:justify-start">
          {STEPS.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#fdb515]/60 text-[#fdb515]">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="text-xs font-extrabold uppercase tracking-wider">
                {label}
              </span>
            </li>
          ))}
        </ul>

        <Link
          href="/walk-in"
          style={slant}
          className="mt-10 inline-block bg-[#fdb515] px-10 py-4 text-sm font-extrabold uppercase tracking-wider text-black transition hover:bg-white"
        >
          Pay now
        </Link>

        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-white/50 md:justify-start">
          <ShieldCheck className="h-4 w-4 text-[#fdb515]" aria-hidden />
          Secure payment by Paystack
        </p>
      </div>

      <div className="mx-auto w-full max-w-sm rounded-3xl border-4 border-[#fdb515] bg-white p-6 text-center shadow-[0_0_60px_rgba(253,181,21,0.25)]">
        <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-black/60">
          Comfort Zone
        </p>
        <div className="mt-4 p-2">
          <StyledQr value={PAY_URL} size={220} />
        </div>
        <p className="mt-4 text-lg font-extrabold uppercase tracking-wider text-black">
          Scan to pay
        </p>
        <p className="mt-1 text-xs text-black/50">On this phone? Tap Pay now.</p>
      </div>
    </div>
  </section>
);

export default PayQr;