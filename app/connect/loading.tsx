import { ConnectScreenSkeleton } from "@/components/connect-screen-skeleton";
import { ScreenPreview } from "@/components/screen-preview";

export default function Loading() {
  return <ScreenPreview><ConnectScreenSkeleton /></ScreenPreview>;
}
