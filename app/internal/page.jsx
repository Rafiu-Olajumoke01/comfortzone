import { Suspense } from "react";
import InternalClient from "./InternalClient";

const InternalPage = () => (
  <Suspense fallback={null}>
    <InternalClient />
  </Suspense>
);

export default InternalPage;