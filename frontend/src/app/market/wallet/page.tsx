import type { Metadata } from "next";
import { Wallet } from "@/features/market/screens/wallet";

export const metadata: Metadata = { title: "Ví Nihongo" };

export default function Page() {
  return <Wallet />;
}
