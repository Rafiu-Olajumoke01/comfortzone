"use client";

import { usePathname } from "next/navigation";

const HIDDEN = [];

const ChromeGate = ({ children }) => {
  const pathname = usePathname();
  if (HIDDEN.includes(pathname)) return null;
  return children;
};

export default ChromeGate;